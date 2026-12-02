import uuid

from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class Service(Base):
    __tablename__ = "services"
    __table_args__ = (
        CheckConstraint("price_cents >= 0", name="ck_service_price_nonneg"),
        CheckConstraint("duration_minutes > 0", name="ck_service_duration_pos"),
        CheckConstraint("buffer_minutes >= 0", name="ck_service_buffer_nonneg"),
    )

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    business_id = Column(String(36), ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(500), nullable=True)
    duration_minutes = Column(Integer, nullable=False)
    buffer_minutes = Column(Integer, nullable=False, default=0)
    price_cents = Column(Integer, nullable=False)

    business = relationship("Business", back_populates="services")
    bookings = relationship("Booking", back_populates="service", cascade="all, delete-orphan")
