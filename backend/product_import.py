import csv
from collections import defaultdict
from hashlib import sha256
from io import StringIO
from fastapi import HTTPException, Request
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from models import Inventory, Product
from schemas import ProductInput

REQUIRED = {"sku", "name", "category", "price"}
ALLOWED = REQUIRED | {"description", "active"}

async def csv_upload(request: Request, filename: str):
    if not filename.lower().endswith(".csv") or request.headers.get("content-type", "").split(";")[0].lower() != "text/csv":
        raise HTTPException(415, "Choose a CSV file.")
    content = bytearray()
    async for chunk in request.stream():
        if len(content) + len(chunk) > 1048576:
            raise HTTPException(413, "CSV files cannot exceed 1 MiB.")
        content.extend(chunk)
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(422, "Save the CSV as UTF-8 and try again.")
    if not text.strip() or "\x00" in text:
        raise HTTPException(422, "Choose a non-empty UTF-8 CSV file.")
    return text

def read_rows(text):
    reader = csv.reader(StringIO(text, newline=""), strict=True)
    try:
        headers = [field.strip().lower() for field in next(reader)]
        if len(headers) != len(set(headers)) or not REQUIRED <= set(headers) <= ALLOWED:
            raise HTTPException(422, "Use unique headers: sku, name, category, price and optionally description and active.")
        rows = []
        while True:
            line = reader.line_num + 1
            values = next(reader, None)
            if values is None:
                break
            if not values:
                continue
            if len(rows) >= 500:
                raise HTTPException(422, "Import at most 500 products at a time.")
            errors = [] if len(values) == len(headers) else ["Column count does not match the header."]
            fields = {key: value.strip() for key, value in zip(headers, values)}
            if not fields.get("active"):
                fields["active"] = "true"
            if len(fields.get("price", "")) > 32:
                errors.append("Price is too long.")
            else:
                try:
                    fields = ProductInput.model_validate(fields).model_dump(mode="json")
                except ValidationError as exc:
                    errors.extend(f"{issue['loc'][0]}: {issue['msg']}" for issue in exc.errors())
            rows.append({"line": line, "fields": fields, "errors": errors})
    except csv.Error:
        raise HTTPException(422, f"Malformed CSV near line {reader.line_num}. Check quotes and field lengths.")
    if not rows:
        raise HTTPException(422, "Add at least one product below the header.")
    return rows

def import_products(db, text, preview):
    digest = sha256(text.encode()).hexdigest()
    if preview is not None and preview != digest:
        raise HTTPException(409, "File changed. Preview it again before importing.")
    rows = read_rows(text)
    groups = defaultdict(list)
    for row in rows:
        sku = row["fields"].get("sku", "")
        if 0 < len(sku) <= 64:
            groups[sku.lower()].append(row)
    existing = set(db.scalars(select(func.lower(Product.sku)).where(func.lower(Product.sku).in_(list(groups)))))
    for sku, matches in groups.items():
        for row in matches:
            if len(matches) > 1:
                row["errors"].append("Duplicate SKU in this file.")
            if sku in existing:
                row["errors"].append("SKU already exists in the catalog.")
    invalid = sum(bool(row["errors"]) for row in rows)
    if preview is None or invalid:
        return {"rows": rows, "invalid": invalid, "preview": None if invalid else digest}
    products = [Product(**ProductInput.model_validate(row["fields"]).model_dump()) for row in rows]
    try:
        db.add_all(products)
        db.flush()
        db.add_all(Inventory(product_id=product.id) for product in products)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Catalog conflict. No products were imported. Check SKUs and preview again.")
    return {"imported": len(products)}
