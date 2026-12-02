import uuid

from sqlalchemy import Column, String, Float, Integer, Time, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


class Business(Base):
    __tablename__ = "businesses"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    category = Column(String, nullable=True)
    description = Column(String, nullable=True)
    address = Column(String, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    timezone = Column(String, nullable=False, default="Europe/Vilnius")

    services = relationship("Service", back_populates="business", cascade="all, delete-orphan")
    working_hours = relationship("WorkingHours", back_populates="business", cascade="all, delete-orphan")
    portfolio_images = relationship(
        "PortfolioImage",
        back_populates="business",
        cascade="all, delete-orphan",
        order_by="PortfolioImage.sort_order",
    )


class WorkingHours(Base):
    __tablename__ = "working_hours"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    business_id = Column(String(36), ForeignKey("businesses.id"), nullable=False)
    day_of_week = Column(Integer, nullable=False)  # 0 = Monday ... 6 = Sunday
    open_time = Column(Time, nullable=False)
    close_time = Column(Time, nullable=False)

    business = relationship("Business", back_populates="working_hours")
