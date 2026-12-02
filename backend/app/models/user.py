import uuid

from sqlalchemy import Column, String, Enum, DateTime, func

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(Enum("customer", "business_owner", name="user_role"), nullable=False, default="customer")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
