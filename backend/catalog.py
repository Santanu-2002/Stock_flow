from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from db import database
from models import Customer, Inventory, Movement, Product, User
from schemas import Adjustment, CustomerInput, ProductInput, UserInput
from security import admin, catalog, current, passwords
from views import fetch, page, record, search_by

router = APIRouter()

def listing(db, model, q, number, size, fields, active):
    statement = select(model).where(search_by(q, *fields))
    if active is not None:
        statement = statement.where(model.active == active)
    return page(db, statement.order_by(model.id.desc()), number, size)

def save(db, model, data, identity=None):
    entry = model() if identity is None else fetch(db.get(model, identity), model.__name__)
    for key, value in data.items():
        setattr(entry, key, value)
    db.add(entry)
    db.flush()
    return entry

def remove(db, model, identity):
    save(db, model, {"active": False}, identity)
    db.commit()

@router.get("/products")
def products(q: str = "", category: str = "", active: bool | None = None,
             number: int = Query(1, alias="page", ge=1), size: int = Query(15, ge=1, le=100),
             db=Depends(database), user=Depends(current)):
    statement = select(Product, Inventory.quantity).join(Inventory).where(search_by(q, Product.name, Product.sku, Product.category))
    if category:
        statement = statement.where(Product.category == category)
    if active is not None:
        statement = statement.where(Product.active == active)
    return page(db, statement.order_by(Product.id.desc()), number, size,
                lambda row: {**record(row[0]), "quantity": row[1]}, tuples=True)

@router.post("/products", status_code=201)
def new_product(data: ProductInput, db=Depends(database), user=Depends(admin)):
    product = save(db, Product, data.model_dump())
    db.add(Inventory(product_id=product.id))
    db.commit()
    return record(product)

@router.put("/products/{identity}")
def edit_product(identity: int, data: ProductInput, db=Depends(database), user=Depends(admin)):
    product = save(db, Product, data.model_dump(), identity)
    db.commit()
    return record(product)

@router.delete("/products/{identity}", status_code=204)
def delete_product(identity: int, db=Depends(database), user=Depends(admin)):
    remove(db, Product, identity)

@router.get("/customers")
def customers(q: str = "", active: bool | None = None, number: int = Query(1, alias="page", ge=1),
              size: int = Query(15, ge=1, le=100), db=Depends(database), user=Depends(current)):
    return listing(db, Customer, q, number, size, [Customer.name, Customer.email, Customer.company, Customer.phone], active)

@router.post("/customers", status_code=201)
def new_customer(data: CustomerInput, db=Depends(database), user=Depends(catalog)):
    customer = save(db, Customer, data.model_dump())
    db.commit()
    return record(customer)

@router.put("/customers/{identity}")
def edit_customer(identity: int, data: CustomerInput, db=Depends(database), user=Depends(catalog)):
    customer = save(db, Customer, data.model_dump(), identity)
    db.commit()
    return record(customer)

@router.delete("/customers/{identity}", status_code=204)
def delete_customer(identity: int, db=Depends(database), user=Depends(catalog)):
    remove(db, Customer, identity)

@router.get("/users")
def users(q: str = "", active: bool | None = None, number: int = Query(1, alias="page", ge=1),
          size: int = Query(15, ge=1, le=100), db=Depends(database), user=Depends(admin)):
    return listing(db, User, q, number, size, [User.name, User.email, User.role], active)

def save_user(db, actor, data, identity=None):
    values = data.model_dump(exclude={"password"})
    values["email"] = data.email.lower()
    if identity is None and not data.password:
        raise HTTPException(422, "A password is required")
    if identity == actor.id and (data.role != "admin" or not data.active):
        raise HTTPException(409, "You cannot deactivate or demote your own account")
    if data.password:
        values["password_hash"] = passwords.hash(data.password)
    entry = save(db, User, values, identity)
    db.commit()
    return record(entry)

@router.post("/users", status_code=201)
def new_user(data: UserInput, db=Depends(database), user=Depends(admin)):
    return save_user(db, user, data)

@router.put("/users/{identity}")
def edit_user(identity: int, data: UserInput, db=Depends(database), user=Depends(admin)):
    return save_user(db, user, data, identity)

@router.get("/inventory")
def inventory(q: str = "", low: bool = False, number: int = Query(1, alias="page", ge=1),
              size: int = Query(15, ge=1, le=100), db=Depends(database), user=Depends(admin)):
    statement = select(Inventory, Product.name, Product.sku).join(Product).where(search_by(q, Product.name, Product.sku))
    if low:
        statement = statement.where(Inventory.quantity <= Inventory.minimum, Product.active.is_(True))
    return page(db, statement.order_by(Product.name, Inventory.id), number, size,
                lambda row: {**record(row[0]), "name": row[1], "sku": row[2]}, tuples=True)

@router.post("/inventory/{product_id}/adjust")
def adjust(product_id: int, data: Adjustment, db=Depends(database), user=Depends(admin)):
    entry = fetch(db.scalar(select(Inventory).where(Inventory.product_id == product_id).with_for_update()), "Inventory")
    change = {"in": data.quantity, "out": -data.quantity, "set": data.quantity - entry.quantity}[data.kind]
    if not 0 <= entry.quantity + change <= 2147483647:
        raise HTTPException(409, "Adjustment would put stock outside the supported range")
    if not change and data.minimum is None:
        raise HTTPException(422, "Enter a stock change or minimum")
    entry.quantity += change
    if data.minimum is not None:
        entry.minimum = data.minimum
    db.add(Movement(product_id=product_id, actor_id=user.id, change=change, balance=entry.quantity, reason=data.reason))
    db.commit()
    return record(entry)

@router.get("/inventory/history")
def history(number: int = Query(1, alias="page", ge=1), size: int = Query(15, ge=1, le=100),
            db=Depends(database), user=Depends(admin)):
    return page(db, select(Movement, Product.name).join(Product).order_by(Movement.id.desc()), number, size,
                lambda row: {**record(row[0]), "name": row[1]}, tuples=True)
