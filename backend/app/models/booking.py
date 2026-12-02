import uuid

from sqlalchemy import Column, String, DateTime, ForeignKey, Enum, func
from sqlalchemy.orm import relationship

from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    business_id = Column(String(36), ForeignKey("businesses.id"), nullable=False)
    service_id = Column(String(36), ForeignKey("services.id"), nullable=False)
    customer_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=False)
    status = Column(
        Enum("pending", "confirmed", "cancelled", "completed", "no_show", name="booking_status"),
        nullable=False,
        default="confirmed",
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    business = relationship("Business")
    service = relationship("Service")
    customer = relationship("User")
