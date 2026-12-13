from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from db import database, now
from models import Customer, Inventory, Item, Order, Product
from orders import brief, order_query, scoped
from security import current

router = APIRouter()

def grouped(db, statement, keys):
    return [dict(zip(keys, (str(value) if isinstance(value, Decimal) else value for value in row))) for row in db.execute(statement)]

def growth(value, previous):
    if not previous:
        return None if value else 0
    return float((Decimal(value - previous) * 100 / previous).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

def period_orders(base, start, end):
    if start:
        base = base.where(Order.created_at >= start)
    if end and end < date.max:
        base = base.where(Order.created_at < end + timedelta(days=1))
    return base

def completed_sales(orders, category):
    sales = select(Item).join(Order, Order.id == Item.order_id).where(Order.id.in_(orders), Order.status == "completed")
    return sales.where(Item.category == category) if category else sales

def sales_total(db, sales):
    return db.scalar(sales.with_only_columns(func.sum(Item.subtotal))) or Decimal(0)

@router.get("/dashboard")
def dashboard(start: date | None = None, end: date | None = None, category: str = "",
              customer_id: int | None = None, all_time: bool = False, db=Depends(database), user=Depends(current)):
    if not all_time and not start and not end:
        end = now().date()
        start = end - timedelta(days=29)
    if start and end and start > end:
        raise HTTPException(422, "Start date must precede end date")
    base = scoped(select(Order.id), user)
    if category:
        base = base.where(Order.id.in_(select(Item.order_id).where(Item.category == category)))
    if customer_id:
        base = base.where(Order.customer_id == customer_id)
    orders = period_orders(base, start, end)
    statuses = grouped(db, select(Order.status, func.count()).where(Order.id.in_(orders)).group_by(Order.status), ["name", "value"])
    counts = {row["name"]: row["value"] for row in statuses}
    sales = completed_sales(orders, category)
    revenue = sales_total(db, sales)
    completed = counts.get("completed", 0)
    average = (revenue / completed if completed else Decimal(0)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    comparison = None
    if start and end:
        duration = end - start + timedelta(days=1)
        if start - date.min >= duration:
            previous_start = start - duration
            previous_end = start - timedelta(days=1)
            previous = period_orders(base, previous_start, previous_end)
            previous_count = db.scalar(select(func.count()).select_from(previous.subquery()))
            previous_revenue = sales_total(db, completed_sales(previous, category))
            comparison = {
                "start": previous_start, "end": previous_end,
                "revenue": str(previous_revenue), "orders": previous_count,
                "revenue_growth": growth(revenue, previous_revenue),
                "orders_growth": growth(sum(counts.values()), previous_count),
            }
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
        "period": {"start": start, "end": end}, "comparison": comparison,
        "metrics": {"average_order_value": str(average), "revenue": str(revenue), "orders": sum(counts.values()), "completed": completed,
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
