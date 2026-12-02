import uuid

from sqlalchemy import CheckConstraint, Column, Float, ForeignKey, Integer, String, Time, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base


class Business(Base):
    __tablename__ = "businesses"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    category = Column(String(120), nullable=True)
    description = Column(String(2000), nullable=True)
    address = Column(String(200), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    timezone = Column(String(64), nullable=False, default="Europe/Vilnius")

    services = relationship("Service", back_populates="business", cascade="all, delete-orphan")
    working_hours = relationship("WorkingHours", back_populates="business", cascade="all, delete-orphan")
    portfolio_images = relationship(
        "PortfolioImage",
        back_populates="business",
        cascade="all, delete-orphan",
        order_by="PortfolioImage.sort_order",
    )
    bookings = relationship("Booking", back_populates="business", cascade="all, delete-orphan")


class WorkingHours(Base):
    __tablename__ = "working_hours"
    __table_args__ = (
        CheckConstraint("day_of_week >= 0 AND day_of_week <= 6", name="ck_working_hours_day"),
        UniqueConstraint("business_id", "day_of_week", name="uq_business_day"),
    )

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    business_id = Column(String(36), ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    day_of_week = Column(Integer, nullable=False)  # 0 = Monday ... 6 = Sunday
    open_time = Column(Time, nullable=False)
    close_time = Column(Time, nullable=False)

    business = relationship("Business", back_populates="working_hours")
