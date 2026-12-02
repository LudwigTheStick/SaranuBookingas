from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.service import Service


def create_booking(db: Session, business_id: str, service_id: str, customer_id: str, start_time: datetime) -> Booking:
    service = db.query(Service).get(service_id)
    if service is None or service.business_id != business_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found for this business")

    # end_time marks when the business is free again, so it includes the
    # service's buffer (travel/setup/pack-up time) as blocked time even
    # though that buffer isn't part of the shoot itself.
    end_time = start_time + timedelta(minutes=service.duration_minutes + service.buffer_minutes)

    # Lock any overlapping bookings for this business for the duration of this
    # transaction. Any concurrent request for an overlapping slot will block
    # here until this transaction commits or rolls back, then re-check and fail
    # cleanly instead of double-booking.
    conflict = (
        db.query(Booking)
        .filter(
            Booking.business_id == business_id,
            Booking.status.in_(["pending", "confirmed"]),
            Booking.start_time < end_time,
            Booking.end_time > start_time,
        )
        .with_for_update()
        .first()
    )
    if conflict is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That slot is no longer available")

    booking = Booking(
        business_id=business_id,
        service_id=service_id,
        customer_id=customer_id,
        start_time=start_time,
        end_time=end_time,
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking
