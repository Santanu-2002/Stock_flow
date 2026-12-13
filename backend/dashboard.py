from datetime import date, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from db import database
from models import Customer, Inventory, Item, Order, Product
from orders import brief, order_query, scoped
from security import current

router = APIRouter()

def grouped(db, statement, keys):
    return [dict(zip(keys, (str(value) if isinstance(value, Decimal) else value for value in row))) for row in db.execute(statement)]

@router.get("/dashboard")
def dashboard(start: date | None = None, end: date | None = None, category: str = "",
              customer_id: int | None = None, db=Depends(database), user=Depends(current)):
    if start and end and start > end:
        raise HTTPException(422, "Start date must precede end date")
    orders = scoped(select(Order.id), user)
    if start:
        orders = orders.where(Order.created_at >= start)
    if end and end < date.max:
        orders = orders.where(Order.created_at < end + timedelta(days=1))
    if category:
        orders = orders.where(Order.id.in_(select(Item.order_id).where(Item.category == category)))
    if customer_id:
        orders = orders.where(Order.customer_id == customer_id)
    statuses = grouped(db, select(Order.status, func.count()).where(Order.id.in_(orders)).group_by(Order.status), ["name", "value"])
    counts = {row["name"]: row["value"] for row in statuses}
    sales = select(Item).join(Order, Order.id == Item.order_id).where(Order.id.in_(orders), Order.status == "completed")
    if category:
        sales = sales.where(Item.category == category)
    revenue = db.scalar(sales.with_only_columns(func.sum(Item.subtotal))) or 0
    day = func.date(Order.completed_at)
    timeline = grouped(db, sales.with_only_columns(day, func.sum(Item.subtotal)).group_by(day).order_by(day), ["name", "value"])
    categories = grouped(db, sales.with_only_columns(Item.category, func.sum(Item.subtotal)).group_by(Item.category).order_by(func.sum(Item.subtotal).desc()), ["name", "value"])
    top = grouped(db, sales.with_only_columns(Item.name, func.sum(Item.quantity)).group_by(Item.product_id, Item.name).order_by(func.sum(Item.quantity).desc()).limit(8), ["name", "value"])
    products = select(Product.id).where(Product.active.is_(True))
    if category:
        products = products.where(Product.category == category)
    inventory = select(Inventory, Product.name).join(Product).where(Product.id.in_(products))
    low = inventory.where(Inventory.quantity <= Inventory.minimum)
    catalog_visible = user.role != "sales executive"
    customers = select(Customer.id).where(Customer.active.is_(True))
    if customer_id:
        customers = customers.where(Customer.id == customer_id)
    if user.role == "sales executive":
        customers = customers.where(Customer.id.in_(select(Order.customer_id).where(Order.id.in_(orders))))
    visible_orders = order_query().where(Order.id.in_(orders)).order_by(Order.id.desc())
    return {
        "metrics": {"revenue": str(revenue), "orders": sum(counts.values()), "completed": counts.get("completed", 0),
                    "pending": counts.get("pending", 0), "rejected": counts.get("rejected", 0),
                    "customers": db.scalar(select(func.count()).select_from(customers.subquery())),
                    "products": db.scalar(select(func.count()).select_from(products.subquery())),
                    "units": (db.scalar(inventory.with_only_columns(func.sum(Inventory.quantity))) or 0) if catalog_visible else None,
                    "low_stock": db.scalar(select(func.count()).select_from(low.subquery())) if catalog_visible else None},
        "timeline": timeline, "statuses": statuses, "categories": categories, "top": top,
        "recent": [brief(row) for row in db.execute(visible_orders.limit(6))],
        "approvals": [brief(row) for row in db.execute(visible_orders.where(Order.status == "pending").limit(6))],
        "low": grouped(db, low.with_only_columns(Product.name, Inventory.quantity, Inventory.minimum).order_by(Inventory.quantity).limit(6), ["name", "quantity", "minimum"]) if catalog_visible else [],
        "category_options": list(db.scalars(select(Product.category).distinct().order_by(Product.category))),
    }
