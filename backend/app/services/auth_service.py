import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.session import UserSession
from app.models.user import User

SESSION_COOKIE_NAME = "sharanrent_session"
CSRF_COOKIE_NAME = "sharanrent_csrf"
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(subject: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": subject, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def create_user_session(
    db: Session,
    user: User,
    response: Response,
    old_session_id: Optional[str] = None,
) -> UserSession:
    """
    Creates a brand-new server-side session (regenerating the session ID on
    login/registration) and sets an HttpOnly session cookie plus a paired
    CSRF token cookie.
    """
    if old_session_id:
        db.query(UserSession).filter(UserSession.id == old_session_id).delete()

    now = datetime.now(timezone.utc)
    db.query(UserSession).filter(UserSession.expires_at <= now).delete()

    session = UserSession(
        id=secrets.token_urlsafe(32),
        user_id=user.id,
        csrf_token=secrets.token_urlsafe(32),
        expires_at=now + timedelta(minutes=settings.session_expire_minutes),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    max_age = settings.session_expire_minutes * 60
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session.id,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
        max_age=max_age,
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=session.csrf_token,
        httponly=False,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
        max_age=max_age,
    )
    return session


def revoke_user_session(db: Session, session_id: Optional[str], response: Response) -> None:
    if session_id:
        db.query(UserSession).filter(UserSession.id == session_id).delete()
        db.commit()
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    response.delete_cookie(key=CSRF_COOKIE_NAME, path="/")


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def get_current_user(
    request: Request,
    bearer_token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required",
    )

    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if session_id:
        session = db.query(UserSession).filter(UserSession.id == session_id).first()
        if session is None or _as_utc(session.expires_at) <= datetime.now(timezone.utc):
            if session is not None:
                db.delete(session)
                db.commit()
            raise credentials_exception

        if request.method in UNSAFE_METHODS:
            header_csrf = request.headers.get("X-CSRF-Token", "")
            if not header_csrf or not hmac.compare_digest(header_csrf, session.csrf_token):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Invalid or missing CSRF token",
                )

        user = db.query(User).get(session.user_id)
        if user is None:
            raise credentials_exception
        return user

    if bearer_token:
        try:
            payload = jwt.decode(bearer_token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
            user_id: Optional[str] = payload.get("sub")
            if user_id is None:
                raise credentials_exception
        except JWTError:
            raise credentials_exception

        user = db.query(User).get(user_id)
        if user is None:
            raise credentials_exception
        return user

    raise credentials_exception


def get_current_business_owner(user: User = Depends(get_current_user)) -> User:
    if user.role != "business_owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Fleet owner access required")
    return user
