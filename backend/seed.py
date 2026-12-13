from decimal import Decimal
from sqlalchemy import select
from db import Session, config
from models import Customer, Inventory, Product, User
from security import passwords

def seed():
    accounts = [
        ("StockFlow Admin", "admin@stockflow.example.com", "admin", config.seed_admin_password),
        ("StockFlow Manager", "manager@stockflow.example.com", "manager", config.seed_manager_password),
        ("StockFlow Sales", "sales@stockflow.example.com", "sales executive", config.seed_sales_password),
    ]
    if any(len(password) < 12 for _, _, _, password in accounts):
        raise SystemExit("Set all three SEED_*_PASSWORD variables to at least 12 characters")
    with Session.begin() as db:
        for name, email, role, password in accounts:
            if not db.scalar(select(User).where(User.email == email)):
                db.add(User(name=name, email=email, role=role, password_hash=passwords.hash(password)))
        for sku, name, category, price, quantity, minimum in [
            ("EL-100", "Wireless Keyboard", "Electronics", "2299.00", 65, 10),
            ("EL-200", "USB-C Dock", "Electronics", "8999.00", 34, 8),
            ("OF-100", "Task Chair", "Office", "12500.00", 18, 5),
            ("OF-200", "Desk Organizer", "Office", "699.00", 5, 10),
        ]:
            product = db.scalar(select(Product).where(Product.sku == sku))
            if not product:
                product = Product(sku=sku, name=name, category=category, price=Decimal(price), description="")
                db.add(product)
                db.flush()
                db.add(Inventory(product_id=product.id, quantity=quantity, minimum=minimum))
        for name, email, company in [
            ("Ananya Rao", "ananya@example.com", "Meridian Works"),
            ("Kabir Shah", "kabir@example.com", "Northline Retail"),
        ]:
            if not db.scalar(select(Customer).where(Customer.email == email)):
                db.add(Customer(name=name, email=email, phone="+91 0000000000", company=company, address=""))

if __name__ == "__main__":
    seed()
