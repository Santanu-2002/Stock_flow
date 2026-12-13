# StockFlow

StockFlow is a full-stack sales and inventory application. Sales executives create orders, managers review high-value sales, and administrators manage the catalog and stock. The dashboard connects sales figures to the orders and products behind them.

[Local setup](#local-setup) · [Demo accounts](#demo-accounts) · [Sample data](#how-i-created-the-sample-data) · [Testing](#testing)

## Features

- **Sales analytics** — Compare revenue and order counts with the previous period. Filter by date, category or customer. Open a KPI card to inspect revenue trends, average order value, units sold or the matching records.
- **Order management** — Create multi-item orders, check stock availability and track approval decisions.
- **Inventory** — Monitor low-stock products, adjust quantities and review stock movements by date, product, category and movement type.
- **CSV tools** — Export filtered orders and inventory across all pages. Administrators can preview product imports and review row-level errors before saving.
- **Responsive interface** — Use the collapsible sidebar, mobile navigation, keyboard shortcuts and accessible dialogs.

## How StockFlow works

The React frontend sends authenticated requests to FastAPI through Axios. FastAPI checks the user's permissions and uses SQLAlchemy to query MySQL. Alembic manages database migrations. The dashboard reads API responses, so changes to orders and inventory appear when the data is refreshed.

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, React Router, Redux Toolkit, Axios |
| Interface | Recharts, Lucide React, global CSS |
| Backend | Python, FastAPI, Pydantic, JWT authentication |
| Database | MySQL, SQLAlchemy, PyMySQL, Alembic |
| Testing | pytest, Vitest, React Testing Library, ESLint |
| Local sample data | Python Faker and Jupyter Notebook |

### Order approval and stock deductions

1. A sales executive selects a customer, products and quantities.
2. The backend checks available stock and calculates the total using catalog prices.
3. Orders at or below the configured threshold complete immediately. The default threshold is **₹50,000**.
4. Orders above the threshold remain pending until a manager reviews them. Pending orders do not reserve stock.
5. Approval triggers another availability check. A completed sale deducts inventory and records stock movements. Rejection leaves stock unchanged.

Revenue includes completed sales only. Average order value divides that revenue by the number of completed orders. The dashboard starts with the last 30 days. Clear both dates and select **Apply filters** to view all available history.

## Local setup

These instructions use Windows PowerShell. Open the repository root in your terminal. Use Python 3.12, Node.js 22.12 or newer, npm and a running MySQL server.

### 1. Prepare MySQL

Run this statement in MySQL Workbench or the MySQL command-line client.

```sql
CREATE DATABASE IF NOT EXISTS stockflow CHARACTER SET utf8mb4;
```

Use a local MySQL account with permission to create tables and indexes and read and write data in this database.

### 2. Install the backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

The last command prints a random JWT signing secret. Keep it private.

### 3. Configure the backend

Create `backend/.env` if it does not exist. Replace the database credentials and JWT placeholder below. If you already have a working configuration, keep your existing values.

```dotenv
DATABASE_URL=mysql+pymysql://YOUR_USER:YOUR_PASSWORD@127.0.0.1:3306/stockflow
JWT_SECRET=PASTE_YOUR_GENERATED_SECRET_HERE
FRONTEND_URL=http://localhost:5173
EMAIL_MODE=disabled
SEED_ADMIN_PASSWORD=DemoOnly-Admin-01
SEED_MANAGER_PASSWORD=DemoOnly-Manager-02
SEED_SALES_PASSWORD=DemoOnly-Sales-03
```

Encode special characters in the database URL. For example, use `%40` for an `@` inside the password. The JWT secret must contain at least 32 characters. Each seed password must contain at least 12 characters.

Keep both `.env` files private. The published demo passwords below are for isolated local development only. Use unique private passwords for any shared or deployed instance.

### 4. Apply migrations and create demo accounts

From `backend`, run the following commands for a fresh local installation.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

Leave this terminal running. Open the [interactive API documentation](http://localhost:8000/docs) to check the backend.

The seed script adds missing demo accounts, four products with opening inventory and two customers. It does not reset existing passwords or populate sales history. If your database is already populated, skip the seed step unless you want those starter records.

### 5. Start the frontend

Open a second PowerShell terminal at the repository root.

```powershell
cd frontend
npm ci
npm run dev
```

Open [StockFlow](http://localhost:5173). The frontend defaults to `http://localhost:8000/api`. To change it, create `frontend/.env` with the required API address and restart Vite.

```dotenv
VITE_API_URL=http://localhost:8000/api
```

If the frontend runs on a different port, update `FRONTEND_URL` in `backend/.env` to match and restart FastAPI.

## Demo accounts

These example logins work on a fresh database seeded with the values above. The email addresses are defined in [backend/seed.py](backend/seed.py). The passwords come from your local environment.

| Role | Example email | Dummy password | What to try |
| --- | --- | --- | --- |
| Administrator | `admin@stockflow.example.com` | `DemoOnly-Admin-01` | Manage products, users, inventory and approval settings |
| Manager | `manager@stockflow.example.com` | `DemoOnly-Manager-02` | Review pending approvals and inspect sales reports |
| Sales executive | `sales@stockflow.example.com` | `DemoOnly-Sales-03` | Create orders, manage customers and view personal sales |

### Try the approval workflow

On a fresh seeded database with the default threshold, sign in as the sales executive and create an order for **five Task Chairs**. At ₹12,500 each, the order totals ₹62,500 and requires review. Sign out, sign in as the manager and open **Approvals**. After approval, sign in as the administrator and check **Stock history** for the five-unit deduction.

## How I created the sample data

I used **Python Faker in a Jupyter Notebook** to generate interconnected records and insert them into my local MySQL `stockflow` database. The larger dataset let me test reporting, pagination, filters and stock balances against a year of activity.

The table below describes the verified local database snapshot, including starter records.

| Table | Rows | How the records connect |
| --- | ---: | --- |
| `customers` | 302 | Customer profiles referenced by sales orders |
| `products` | 204 | Catalog entries with SKUs, categories and selling prices |
| `inventory` | 204 | One stock balance and minimum level per product |
| `sales_orders` | 800 | Orders linked to customers and user accounts |
| `order_items` | 2,000 | Order lines linked to products, with quantities, prices and subtotals |
| `stock_movements` | 1,500 | Product quantity changes and resulting balances, including sale deductions |
| **Total** | **5,010** | |

I checked that completed order totals matched their item subtotals, sale deductions matched the corresponding order items and the latest movement balances matched inventory.

The snapshot contained 520 completed, 200 pending and 80 cancelled orders. Completed sales generated **₹1,33,92,793** in revenue across **3,918 units**. These figures describe that snapshot only. StockFlow calculates its live metrics from MySQL.

**Dataset availability:** The notebook and database dump are not included in this repository. Running `seed.py` creates the starter dataset only. The imported pending orders had no linked approval records, so they appear in Sales Orders but do not enter the manager's approval queue. Use the application workflow above to create a reviewable order.

## Importing products

Sign in as an administrator and open **Products → Import CSV → Download sample CSV**. Use a UTF-8 file with up to 500 products and a maximum size of 1 MiB.

```csv
sku,name,category,price,description,active
DESK-001,Desk Lamp,Office,899.00,"LED lamp, adjustable",true
```

The required columns are `sku`, `name`, `category` and `price`. Description and active status are optional. Preview the file and correct any highlighted rows. Duplicate SKUs and validation failures block the entire batch. A successful import creates products with zero stock.

## Testing

Run backend tests from `backend`.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Tests use temporary SQLite databases by default. The MySQL concurrency test requires `STOCKFLOW_TEST_MYSQL_URL` pointing to an empty, dedicated database whose name ends in `_test`. The test suite drops its test tables during cleanup. Never point this setting at your application database.

Run the following checks from `frontend`.

```powershell
npm run lint
npm test
npm run build
```

Vite writes the production build to `frontend/dist/`.

## Project guide

| Path | Purpose |
| --- | --- |
| [backend/main.py](backend/main.py) | FastAPI entry point, authentication and settings |
| [backend/models.py](backend/models.py) | Database models and relationships |
| [backend/migrations](backend/migrations) | Database schema migrations |
| [backend/orders.py](backend/orders.py) | Order processing, approvals and inventory deductions |
| [backend/dashboard.py](backend/dashboard.py) | Analytics and period comparisons |
| [backend/catalog.py](backend/catalog.py) | Catalog, customers, users and stock history |
| [frontend/src/pages](frontend/src/pages) | Application screens |
| [frontend/src/components](frontend/src/components) | Reusable tables, dialogs, charts and forms |
| [frontend/src/api](frontend/src/api) | API client and authentication requests |
| [frontend/src/styles/global.css](frontend/src/styles/global.css) | Shared theme and responsive layouts |
