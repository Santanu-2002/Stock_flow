from datetime import timedelta
from uuid import uuid4
from sqlalchemy import delete
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from db import config, database, now
from models import AuthSession, User

passwords = PasswordHash.recommended()
dummy_hash = passwords.hash("stockflow timing placeholder")
bearer = HTTPBearer(auto_error=False)

def secret():
    if len(config.jwt_secret) < 32:
        raise HTTPException(503, "Configure a JWT secret of at least 32 characters")
    return config.jwt_secret

def issue(db, user):
    expires = now() + timedelta(hours=8)
    identity = str(uuid4())
    token = jwt.encode({"sub": str(user.id), "jti": identity, "exp": expires}, secret(), algorithm="HS256")
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.expires_at <= now()))
    db.add(AuthSession(id=identity, user_id=user.id, expires_at=expires))
    db.commit()
    return token

def claims_for(credentials):
    if credentials is None:
        raise ValueError()
    return jwt.decode(credentials.credentials, secret(), algorithms=["HS256"], options={"require": ["exp", "sub", "jti"]})

def current(credentials: HTTPAuthorizationCredentials = Depends(bearer), db=Depends(database)):
    try:
        claims = claims_for(credentials)
        identity = db.get(AuthSession, claims["jti"])
        user = db.get(User, int(claims["sub"])) if identity and identity.user_id == int(claims["sub"]) else None
    except (jwt.InvalidTokenError, ValueError):
        user = None
    if not user or not user.active:
        raise HTTPException(401, "Sign in to continue", headers={"WWW-Authenticate": "Bearer"})
    return user

def roles(*allowed):
    def check(user=Depends(current)):
        if user.role not in allowed:
            raise HTTPException(403, "You do not have permission for this action")
        return user
    return check

admin = roles("admin")
manager = roles("manager")
sales = roles("sales executive")
catalog = roles("admin", "sales executive")
