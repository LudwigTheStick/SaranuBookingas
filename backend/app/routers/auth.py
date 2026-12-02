from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, Token, UserCreate, UserOut
from app.services.auth_service import (
    SESSION_COOKIE_NAME,
    create_access_token,
    create_user_session,
    get_current_user,
    hash_password,
    revoke_user_session,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserCreate,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    create_user_session(db, user, response, old_session_id=request.cookies.get(SESSION_COOKIE_NAME))
    return user


@router.post("/login", response_model=Token)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")

    session = create_user_session(
        db,
        user,
        response,
        old_session_id=request.cookies.get(SESSION_COOKIE_NAME),
    )
    token = create_access_token(subject=user.id)
    return Token(access_token=token, csrf_token=session.csrf_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    revoke_user_session(db, request.cookies.get(SESSION_COOKIE_NAME), response)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
