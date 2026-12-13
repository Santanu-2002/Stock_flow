from datetime import datetime, timezone
from fastapi import HTTPException
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = ""
    jwt_secret: str = ""
    frontend_url: str = "http://localhost:5173"
    email_mode: str = "disabled"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_tls: bool = True
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    seed_admin_password: str = ""
    seed_manager_password: str = ""
    seed_sales_password: str = ""

config = Config()
engine_options = {"isolation_level": "READ COMMITTED"} if config.database_url.startswith("mysql") else {}
engine = create_engine(config.database_url, pool_pre_ping=True, **engine_options) if config.database_url else None
Session = sessionmaker(bind=engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

def database():
    if engine is None:
        raise HTTPException(503, 'Configure DATABASE_URL to connect StockFlow to MySQL')
    with Session() as session:
        yield session
