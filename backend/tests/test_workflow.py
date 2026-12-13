import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from decimal import Decimal
from threading import Barrier
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from db import Base, config, database
from main import app
from models import Approval, Customer, Inventory, Movement, Order, Outbox, Product, User
from security import passwords

@pytest.fixture
def setup(tmp_path, monkeypatch):
    mysql_url = os.getenv("STOCKFLOW_TEST_MYSQL_URL")
    engine = create_engine(mysql_url or f"sqlite:///{tmp_path / 'test.db'}",
                           **({"isolation_level": "READ COMMITTED"} if mysql_url else {}))
    if mysql_url:
        from sqlalchemy import inspect
        assert engine.url.database and engine.url.database.endswith("_test")
        assert not inspect(engine).get_table_names(), "Use an empty dedicated test database"
    Base.metadata.create_all(engine)
    sessions = sessionmaker(engine)
    monkeypatch.setattr(config, "jwt_secret", "test-only-key-with-at-least-32-characters")
    monkeypatch.setattr(config, "email_mode", "disabled")
    with sessions.begin() as db:
        for role, name in [("sales executive", "sales"), ("sales executive", "other"), ("manager", "manager"), ("admin", "admin")]:
            db.add(User(name=name, email=f"{name}@stockflow.example.com", role=role,
                        password_hash=passwords.hash("workflow-test-password")))
        db.add(Customer(name="Customer", email="buyer@example.com", phone="1234567890", company="", address=""))
        db.add(Product(name="Product", sku="SKU-1", category="Office", description="", price=Decimal("25000")))
        db.flush()
        db.add(Inventory(product_id=1, quantity=6, minimum=1))

    def override():
        with sessions() as session:
            yield session

    app.dependency_overrides[database] = override
    with TestClient(app, raise_server_exceptions=False) as client:
        def headers(name):
            result = client.post("/api/auth/login", json={"email": f"{name}@stockflow.example.com", "password": "workflow-test-password"})
            assert result.status_code == 200, result.text
            return {"Authorization": "Bearer " + result.json()["access_token"]}

        yield client, sessions, headers
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()

def submit(client, headers, quantity, key=None):
    return client.post("/api/orders", headers={**headers, **({"Idempotency-Key": key} if key else {})},
                       json={"customer_id": 1, "items": [{"product_id": 1, "quantity": quantity}]})

def balance(sessions):
    with sessions() as db:
        return db.scalar(select(Inventory.quantity))

def test_login_and_authorization(setup):
    client, _, headers = setup
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": "sales@stockflow.example.com", "password": "incorrect"}).status_code == 401
    token = headers("sales")
    assert client.get("/api/auth/me", headers=token).json()["role"] == "sales executive"
    assert client.get("/api/approvals", headers=token).status_code == 403
    order = submit(client, token, 1).json()
    assert client.get(f"/api/orders/{order['id']}", headers=headers("other")).status_code == 404
    assert client.post("/api/auth/logout", headers=token).status_code == 204
    assert client.get("/api/auth/me", headers=token).status_code == 401

def test_quantity_stock_threshold_and_retry(setup):
    client, sessions, headers = setup
    sales = headers("sales")
    assert submit(client, sales, 0).status_code == 422
    assert submit(client, sales, 7).status_code == 409
    first = submit(client, sales, 2, "retry-key")
    assert first.status_code == 201, first.text
    assert first.json()["status"] == "completed"
    assert submit(client, sales, 2, "retry-key").json()["id"] == first.json()["id"]
    assert balance(sessions) == 4

@pytest.mark.parametrize("action, status, quantity", [("approve", "completed", 3), ("reject", "rejected", 6)])
def test_review_and_duplicate_decision(setup, action, status, quantity):
    client, sessions, headers = setup
    order = submit(client, headers("sales"), 3).json()
    assert order["status"] == "pending"
    assert balance(sessions) == 6
    path = f"/api/approvals/{order['id']}"
    reviewer = headers("manager")
    payload = {"action": action, "remarks": "Reviewed with operations"}
    result = client.post(path, headers=reviewer, json=payload)
    assert result.status_code == 200, result.text
    assert result.json()["status"] == status
    assert client.post(path, headers=reviewer, json=payload).status_code == 409
    assert balance(sessions) == quantity
    with sessions() as db:
        assert db.scalar(select(func.count(Outbox.id))) == 2
        assert set(db.scalars(select(Outbox.status))) == {"pending"}

def test_approval_revalidates_stock(setup):
    client, sessions, headers = setup
    order = submit(client, headers("sales"), 3).json()
    assert client.post("/api/inventory/1/adjust", headers=headers("admin"),
                       json={"kind": "out", "quantity": 4, "reason": "Damaged stock"}).status_code == 200
    result = client.post(f"/api/approvals/{order['id']}", headers=headers("manager"),
                         json={"action": "approve", "remarks": "Review"})
    assert result.status_code == 409
    with sessions() as db:
        assert db.scalar(select(Approval.status)) == "pending"
        assert db.scalar(select(Order.status)) == "pending"
        assert db.scalar(select(func.count(Movement.id))) == 1
        assert db.scalar(select(func.count(Outbox.id))) == 1

def test_transaction_rolls_back_after_stock_flush(setup, monkeypatch):
    from orders import complete
    client, sessions, headers = setup

    def fail(db, *args):
        complete(db, *args)
        db.flush()
        raise RuntimeError("Forced transaction failure")

    monkeypatch.setattr("orders.complete", fail)
    assert submit(client, headers("sales"), 1).status_code == 500
    assert balance(sessions) == 6
    with sessions() as db:
        assert db.scalar(select(func.count(Order.id))) == 0
        assert db.scalar(select(func.count(Movement.id))) == 0

@pytest.mark.skipif(not os.getenv("STOCKFLOW_TEST_MYSQL_URL"), reason="Requires an empty dedicated MySQL test database")
def test_concurrent_orders_cannot_oversell(setup):
    client, sessions, headers = setup
    with sessions.begin() as db:
        db.get(Inventory, 1).quantity = 3
        db.add(Customer(name="Other customer", email="other@example.com", phone="1234567890", company="", address=""))
    accounts = [headers("sales"), headers("other")]
    barrier = Barrier(2)

    def purchase(index):
        with TestClient(app) as worker:
            barrier.wait(timeout=10)
            return worker.post("/api/orders", headers=accounts[index],
                               json={"customer_id": index + 1, "items": [{"product_id": 1, "quantity": 2}]}).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(purchase, range(2))) == [201, 409]
    assert balance(sessions) == 1


def test_dashboard_totals_filters_and_role_scope(setup):
    client, _, headers = setup
    first = headers("sales")
    other = headers("other")
    manager = headers("manager")
    assert submit(client, first, 2).status_code == 201
    assert submit(client, other, 3).status_code == 201
    response = client.get("/api/dashboard?category=Office&customer_id=1", headers=manager)
    assert response.status_code == 200, response.text
    report = response.json()
    assert Decimal(report["metrics"]["revenue"]) == Decimal("50000")
    assert report["metrics"]["orders"] == 2
    assert report["metrics"]["completed"] == 1
    assert report["metrics"]["pending"] == 1
    assert report["metrics"]["units"] == 4
    assert report["top"][0]["value"] == 2
    personal = client.get("/api/dashboard", headers=other).json()["metrics"]
    assert personal["orders"] == 1
    assert personal["units"] is None
    assert Decimal(personal["revenue"]) == 0
    assert client.get("/api/dashboard?category=Unknown", headers=manager).json()["metrics"]["orders"] == 0
    assert client.get("/api/dashboard?start=2000-01-01&end=2000-01-02", headers=manager).json()["metrics"]["orders"] == 0

def test_local_email_outbox_retries_without_stock_changes(setup, monkeypatch):
    client, sessions, headers = setup
    monkeypatch.setattr("mail.Session", sessions)
    assert submit(client, headers("sales"), 3).status_code == 201
    monkeypatch.setattr(config, "email_mode", "local")
    admin = headers("admin")
    for _ in range(2):
        assert client.post("/api/settings/outbox/retry", headers=admin).status_code == 204
    assert balance(sessions) == 6
    outbox = client.get("/api/settings/outbox", headers=admin).json()["items"]
    assert len(outbox) == 1
    assert outbox[0]["status"] == "simulated"
    assert outbox[0]["attempts"] == 1

def test_period_comparison(setup):
    client, sessions, headers = setup
    sales = headers("sales")
    other = headers("other")
    manager = headers("manager")
    for user, quantity, day in [(sales, 2, 1), (sales, 1, 3), (other, 3, 4)]:
        response = submit(client, user, quantity)
        assert response.status_code == 201
        with sessions.begin() as db:
            db.get(Order, response.json()["id"]).created_at = datetime(2025, 1, day, 23, 59, 59)
    url = "/api/dashboard?start=2025-01-03&end=2025-01-04&customer_id=1"
    data = client.get(url + "&category=Office", headers=manager).json()
    assert data["metrics"]["average_order_value"] == "25000.00"
    previous = data["comparison"]
    assert (previous["start"], previous["end"]) == ("2025-01-01", "2025-01-02")
    assert Decimal(previous["revenue"]) == 50000
    assert previous["orders"] == 1
    assert previous["orders_growth"] == 100
    assert previous["revenue_growth"] == -50
    personal = client.get(url, headers=other).json()
    assert personal["comparison"]["orders_growth"] is None
    assert personal["comparison"]["revenue_growth"] == 0
    assert personal["metrics"]["average_order_value"] == "0.00"
    assert client.get(url + "&category=Unknown", headers=manager).json()["comparison"]["orders"] == 0
    assert client.get("/api/dashboard?all_time=true", headers=manager).json()["metrics"]["orders"] == 3

def test_stock_history_filters_and_paging(setup):
    client, sessions, headers = setup
    admin = headers("admin")
    sales = headers("sales")
    path = "/api/inventory/history"
    assert client.get(path, headers=sales).status_code == 403
    assert client.get(path + "/products", headers=sales).status_code == 403
    for kind, quantity in [("in", 3), ("out", 1), ("set", 8)]:
        response = client.post("/api/inventory/1/adjust", headers=admin, json={
            "kind": kind, "quantity": quantity, "minimum": 2, "reason": "Stock check",
        })
        assert response.status_code == 200, response.text
    assert submit(client, sales, 1).status_code == 201
    with sessions.begin() as db:
        for movement, day in zip(db.scalars(select(Movement).order_by(Movement.id)), [1, 2, 2, 3]):
            movement.created_at = datetime(2025, 2, day, 23, 59, 59)
        db.get(Product, 1).active = False
    assert client.get(path + "/products", headers=admin).json()[0]["sku"] == "SKU-1"
    def report(**params):
        response = client.get(path, params=params, headers=admin)
        assert response.status_code == 200, response.text
        return response.json()
    assert [row["movement_type"] for row in report()["items"]] == ["sale", "unchanged", "out", "in"]
    filters = dict(start="2025-02-02", end="2025-02-02", product_id=1, category="Office", size=1)
    first = report(**filters)
    assert first["total"] == 2
    assert first["items"][0]["movement_type"] == "unchanged"
    assert report(**filters, page=2)["items"][0]["movement_type"] == "out"
    assert report(**filters, movement_type="out")["total"] == 1
    assert report(movement_type="out")["total"] == 1
    assert report(category="Other")["total"] == 0
    assert report(product_id=2)["total"] == 0
    assert report(start="2025-02-03")["total"] == 1
    assert report(end="2025-02-01")["total"] == 1
    assert client.get(path + "?start=2025-02-02&end=2025-02-01", headers=admin).status_code == 422

def test_csv_import_validation_and_access(setup):
    client, sessions, headers = setup
    admin = headers("admin")
    path = "/api/products/import?filename=products.csv"
    def upload(content, auth=admin, url=path):
        return client.post(url, content=content, headers={**auth, "Content-Type": "text/csv"})
    for role in ("sales", "manager"):
        assert upload("test", headers(role)).status_code == 403
    assert upload("abc", url=path + ".exe").status_code == 415
    assert upload(b"x" * 1048577).status_code == 413
    header = "sku,name,category,price\n"
    for invalid in [b"\xff", "", header, "sku,name,name,price", header + '"unclosed', header + "a,b,c,2\n" * 501]:
        assert upload(invalid).status_code == 422
    data = upload(header + "good,Chair,Office,2\nsku-1,X,Y,2\nA,X,Y,-3\na,X,Y,1\nmissing,X\n").json()
    assert data["invalid"] == 4 and data["preview"] is None
    assert data["rows"][1]["line"] == 3
    assert "already exists" in data["rows"][1]["errors"][0]
    assert len(data["rows"][2]["errors"]) == 2
    assert "Duplicate" in data["rows"][3]["errors"][0]
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(Product)) == 1

def test_csv_confirmation_and_rollback(setup, monkeypatch):
    client, sessions, headers = setup
    auth = {**headers("admin"), "Content-Type": "text/csv"}
    path = "/api/products/import?filename=catalog.csv"
    text = '\ufeffsku,name,category,price,description,active\r\nA,Desk,Office,15.25,"Wood, oak",true\r\nB,Pen,Office,3,,false'
    def send(preview=None, content=text):
        return client.post(path + ("&preview=" + preview if preview else ""), content=content.encode(), headers=auth)
    result = send().json()
    token = result["preview"]
    assert token and result["rows"][0]["fields"]["description"] == "Wood, oak"
    assert send(token, text.replace("Desk", "Lamp")).status_code == 409
    with monkeypatch.context() as patch:
        patch.setattr("product_import.Inventory", lambda product_id: Inventory(product_id=product_id, quantity=-1))
        assert send(token).status_code == 409
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(Product)) == 1
        assert db.scalar(select(func.count()).select_from(Inventory)) == 1
    assert send(token).json() == {"imported": 2}
    assert send(token).json()["invalid"] == 2
    with sessions() as db:
        rows = db.execute(select(Product.sku, Product.active, Inventory.quantity).join(Inventory).where(Product.sku.in_(["A", "B"])).order_by(Product.sku)).all()
        assert rows == [("A", True, 0), ("B", False, 0)]
