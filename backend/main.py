from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError
from catalog import router as catalog_router
from dashboard import router as dashboard_router
from db import config, database
from mail import deliver
from models import AuthSession, Outbox, Setting, User
from orders import THRESHOLD, router as order_router, threshold
from schemas import Login, Threshold
from security import admin, bearer, claims_for, current, dummy_hash, issue, passwords
from views import page, record

app = FastAPI(title="StockFlow API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=[config.frontend_url], allow_methods=["*"], allow_headers=["*"])

@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, error: StarletteHTTPException):
    return JSONResponse({"error": {"message": error.detail}}, status_code=error.status_code, headers=error.headers)

@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    fields = [{"field": ".".join(map(str, issue["loc"])), "message": issue["msg"]} for issue in error.errors()]
    return JSONResponse({"error": {"message": fields[0]["message"], "fields": fields}}, status_code=422)

@app.exception_handler(IntegrityError)
async def integrity_error(request: Request, error: IntegrityError):
    return JSONResponse({"error": {"message": "The record conflicts with existing data"}}, status_code=409)

@app.exception_handler(OperationalError)
async def operational_error(request: Request, error: OperationalError):
    return JSONResponse({"error": {"message": "The database could not complete the request. Please retry."}}, status_code=503)

@app.post("/api/auth/login")
def login(data: Login, db=Depends(database)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    valid = passwords.verify(data.password, user.password_hash if user else dummy_hash)
    if not valid or not user or not user.active:
        raise HTTPException(401, "Email or password is incorrect")
    return {"access_token": issue(db, user), "token_type": "bearer", "user": record(user)}

@app.get("/api/auth/me")
def me(user=Depends(current)):
    return record(user)

@app.post("/api/auth/logout", status_code=204)
def logout(user=Depends(current), credentials=Depends(bearer), db=Depends(database)):
    identity = db.get(AuthSession, claims_for(credentials)['jti'])
    if identity is not None:
        db.delete(identity)
        db.commit()

@app.get("/api/settings")
def settings(db=Depends(database), user=Depends(admin)):
    return {"amount": str(threshold(db)), "email_mode": config.email_mode}

@app.put("/api/settings")
def set_threshold(data: Threshold, db=Depends(database), user=Depends(admin)):
    setting = db.scalar(select(Setting).where(Setting.key == THRESHOLD).with_for_update())
    if setting is None:
        setting = Setting(key=THRESHOLD)
        db.add(setting)
    setting.amount = data.amount
    db.commit()
    return {"amount": str(data.amount), "email_mode": config.email_mode}

@app.get("/api/settings/outbox")
def outbox(db=Depends(database), user=Depends(admin)):
    return page(db, select(Outbox).order_by(Outbox.id.desc()), 1, 20)

@app.post("/api/settings/outbox/retry", status_code=204)
def retry_outbox(user=Depends(admin)):
    if config.email_mode == "disabled":
        raise HTTPException(409, "Email delivery is disabled")
    deliver()

for router in (catalog_router, order_router, dashboard_router):
    app.include_router(router, prefix="/api")
