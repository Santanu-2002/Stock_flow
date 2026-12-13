from decimal import Decimal
from hashlib import sha256
from uuid import uuid4
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query
from sqlalchemy import select
from db import config, database, now
from models import Approval, Customer, Inventory, Item, Movement, Order, Outbox, Product, Setting, User
from schemas import Decision, OrderInput
from security import current, manager, sales
from mail import deliver
from views import fetch, page, record, search_by

router = APIRouter()
THRESHOLD = "approval_threshold"
DEFAULT_THRESHOLD = Decimal("50000.00")

def threshold(db):
    amount = db.scalar(select(Setting.amount).where(Setting.key == THRESHOLD))
    return DEFAULT_THRESHOLD if amount is None else amount

def locked_stock(db, ids):
    stock = {}
    for product_id in sorted(ids):
        row = db.scalar(select(Inventory).where(Inventory.product_id == product_id).with_for_update().execution_options(populate_existing=True))
        if row is None:
            raise HTTPException(409, "Inventory is unavailable for a selected product")
        stock[product_id] = row
    return stock

def validate_stock(stock, lines):
    for item in lines:
        if stock[item.product_id].quantity < item.quantity:
            raise HTTPException(409, f"Insufficient stock for {item.name}")

def complete(db, order, lines, stock, actor):
    validate_stock(stock, lines)
    for item in lines:
        row = stock[item.product_id]
        row.quantity -= item.quantity
        db.add(Movement(product_id=item.product_id, actor_id=actor.id, order_id=order.id,
                        change=-item.quantity, balance=row.quantity, reason=f"Sale {order.number}"))
    order.status = "completed"
    order.completed_at = now()

def notify(db, order, recipient, event, subject, body):
    db.add(Outbox(event_key=f"{order.id}:{event}:{recipient.id}", recipient=recipient.email,
                  subject=subject, body=body))

def scoped(statement, user):
    if user.role == "sales executive":
        return statement.where(Order.creator_id == user.id)
    return statement

def order_query():
    return select(Order, Customer.name).join(Customer, Customer.id == Order.customer_id)

def brief(row):
    order, customer = row
    return {**record(order), "customer": customer}

def details(db, order):
    return {**record(order), "customer": db.get(Customer, order.customer_id).name,
            "items": [record(item) for item in db.scalars(select(Item).where(Item.order_id == order.id).order_by(Item.id))],
            "approval": record(db.scalar(select(Approval).where(Approval.order_id == order.id)))}

@router.get("/orders")
def list_orders(q: str = "", status: str = "", page_number: int = Query(1, alias="page", ge=1),
                size: int = Query(15, ge=1, le=100), db=Depends(database), user=Depends(current)):
    statement = scoped(order_query(), user).where(search_by(q, Order.number, Customer.name))
    if status:
        statement = statement.where(Order.status == status)
    return page(db, statement.order_by(Order.id.desc()), page_number, size, brief, tuples=True)

@router.get("/orders/{order_id}")
def get_order(order_id: int, db=Depends(database), user=Depends(current)):
    return details(db, fetch(db.scalar(scoped(select(Order), user).where(Order.id == order_id)), "Order"))

@router.post("/orders", status_code=201)
def create_order(data: OrderInput, tasks: BackgroundTasks, db=Depends(database), user=Depends(sales),
                 idempotency_key: str | None = Header(None, max_length=100)):
    db.scalar(select(User.id).where(User.id == user.id).with_for_update())
    number = "SF-" + (sha256(f"{user.id}:{idempotency_key}".encode()).hexdigest() if idempotency_key else uuid4().hex)[:24].upper()
    quantities = {line.product_id: line.quantity for line in data.items}
    if len(quantities) != len(data.items):
        raise HTTPException(422, "Each product can appear only once")
    existing = db.scalar(select(Order).where(Order.number == number, Order.creator_id == user.id))
    if existing:
        result = details(db, existing)
        if existing.customer_id != data.customer_id or quantities != {row["product_id"]: row["quantity"] for row in result["items"]}:
            raise HTTPException(409, "This order submission key is already in use")
        return result
    customer = fetch(db.scalar(select(Customer).where(Customer.id == data.customer_id, Customer.active.is_(True)).with_for_update()), "Active customer")
    stock = locked_stock(db, quantities)
    lines = []
    for product_id, quantity in quantities.items():
        product = fetch(db.scalar(select(Product).where(Product.id == product_id, Product.active.is_(True)).with_for_update()), "Active product")
        lines.append(Item(product_id=product.id, name=product.name, category=product.category,
                          quantity=quantity, unit_price=product.price, subtotal=product.price * quantity))
    total = sum((line.subtotal for line in lines), Decimal("0.00"))
    if total >= Decimal("10000000000000000"):
        raise HTTPException(422, "Order total exceeds the supported limit")
    validate_stock(stock, lines)
    order = Order(number=number, creator_id=user.id, customer_id=customer.id, total=total, status="pending")
    db.add(order)
    db.flush()
    for line in lines:
        line.order_id = order.id
        db.add(line)
    if total > threshold(db):
        db.add(Approval(order_id=order.id, status="pending"))
        link = f"{config.frontend_url.rstrip('/')}/orders/{order.id}"
        for recipient in db.scalars(select(User).where(User.role == "manager", User.active.is_(True))):
            notify(db, order, recipient, "pending", f"Approval required for {number}",
                   f"Order {number}\nCustomer: {customer.name}\nAmount: INR {total:,.2f}\nReview: {link}")
    else:
        complete(db, order, lines, stock, user)
    db.commit()
    if order.status == "pending":
        tasks.add_task(deliver)
    return details(db, order)

@router.get("/approvals")
def approvals(status: str = "pending", page_number: int = Query(1, alias="page", ge=1),
              size: int = Query(15, ge=1, le=100), db=Depends(database), user=Depends(manager)):
    statement = order_query().join(Approval, Approval.order_id == Order.id)
    if status:
        statement = statement.where(Approval.status == status)
    return page(db, statement.order_by(Order.id.desc()), page_number, size, brief, tuples=True)

@router.post("/approvals/{order_id}")
def decide(order_id: int, data: Decision, tasks: BackgroundTasks, db=Depends(database), user=Depends(manager)):
    order = fetch(db.scalar(select(Order).where(Order.id == order_id).with_for_update()), "Order")
    if order.creator_id == user.id:
        raise HTTPException(403, "You cannot review your own order")
    approval = db.scalar(select(Approval).where(Approval.order_id == order.id).with_for_update())
    if order.status != "pending" or approval is None or approval.status != "pending":
        raise HTTPException(409, "This order is no longer awaiting approval")
    if data.action == "approve":
        lines = list(db.scalars(select(Item).where(Item.order_id == order.id)))
        stock = locked_stock(db, [line.product_id for line in lines])
        complete(db, order, lines, stock, user)
        approval.status = "approved"
    else:
        order.status = "rejected"
        approval.status = "rejected"
    approval.remarks = data.remarks
    approval.reviewer_id = user.id
    recipient = db.get(User, order.creator_id)
    notify(db, order, recipient, approval.status, f"Order {order.number} {approval.status}",
           f"Order {order.number} was {approval.status}.\nRemarks: {data.remarks}")
    db.commit()
    tasks.add_task(deliver)
    return details(db, order)
