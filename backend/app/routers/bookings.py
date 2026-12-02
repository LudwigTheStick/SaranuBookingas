from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.booking import Booking
from app.models.business import Business
from app.models.service import Service
from app.models.user import User
from app.schemas.booking import BookingCreate, BookingOut
from app.services.auth_service import get_current_user
from app.services.booking_service import create_booking

router = APIRouter(prefix="/bookings", tags=["bookings"])


def _serialize_booking(db: Session, b: Booking) -> BookingOut:
    business = db.query(Business).get(b.business_id)
    service = db.query(Service).get(b.service_id)
    days = max(1, (b.end_time.date() - b.start_time.date()).days) if b.end_time > b.start_time else 1
    total_price = service.price_cents * days if service else None
    return BookingOut(
        id=b.id,
        business_id=b.business_id,
        service_id=b.service_id,
        customer_id=b.customer_id,
        start_time=b.start_time,
        end_time=b.end_time,
        status=b.status,
        business_name=business.name if business else None,
        service_name=service.name if service else None,
        total_price_cents=total_price,
    )


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def book(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    booking = create_booking(
        db,
        business_id=payload.business_id,
        service_id=payload.service_id,
        customer_id=user.id,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    return _serialize_booking(db, booking)


@router.get("/me", response_model=list[BookingOut])
def my_bookings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(Booking).filter(Booking.customer_id == user.id).order_by(Booking.start_time).all()
    return [_serialize_booking(db, b) for b in rows]


@router.patch("/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    booking = db.query(Booking).get(booking_id)
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    if booking.customer_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your booking")
    if booking.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Booking is already cancelled")
    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return _serialize_booking(db, booking)
