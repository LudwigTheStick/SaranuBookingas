from datetime import datetime, timedelta
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.service import Service


def create_booking(
    db: Session,
    business_id: str,
    service_id: str,
    customer_id: str,
    start_time: datetime,
    end_time: Optional[datetime] = None,
) -> Booking:
    service = db.query(Service).get(service_id)
    if service is None or service.business_id != business_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rental package not found for this vehicle")

    if end_time is not None:
        if end_time <= start_time:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Return date/time must be after pickup date/time",
            )
        computed_end = end_time
    else:
        computed_end = start_time + timedelta(minutes=service.duration_minutes + service.buffer_minutes)

    conflict = (
        db.query(Booking)
        .filter(
            Booking.business_id == business_id,
            Booking.status.in_(["pending", "confirmed"]),
            Booking.start_time < computed_end,
            Booking.end_time > start_time,
        )
        .with_for_update()
        .first()
    )
    if conflict is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Vehicle is already booked for the selected dates",
        )

    booking = Booking(
        business_id=business_id,
        service_id=service_id,
        customer_id=customer_id,
        start_time=start_time,
        end_time=computed_end,
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking
