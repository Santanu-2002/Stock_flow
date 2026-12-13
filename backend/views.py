from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import func, or_, select

def record(row):
    if row is None:
        return None
    values = {column.key: getattr(row, column.key) for column in row.__table__.columns if column.key != "password_hash"}
    return {key: str(value) if isinstance(value, Decimal) else value for key, value in values.items()}

def fetch(row, label):
    if row is None:
        raise HTTPException(404, f"{label} not found")
    return row

def search_by(q, *columns):
    return or_(*(column.icontains(q.strip(), autoescape=True) for column in columns))

def page(db, statement, number, size, serialize=record, tuples=False):
    count = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery()))
    rows = db.execute(statement.offset((number - 1) * size).limit(size))
    return {"items": [serialize(row) for row in (rows if tuples else rows.scalars())],
            "total": count, "page": number, "size": size}
