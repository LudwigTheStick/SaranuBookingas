from datetime import date, time

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.booking import BookedRangeOut, RangeAvailabilityOut, SlotOut
from app.services.availability_engine import (
    check_range_availability,
    get_available_slots,
    get_booked_ranges,
)

router = APIRouter(prefix="/businesses", tags=["availability"])


@router.get("/{business_id}/availability", response_model=list[SlotOut])
def availability(
    business_id: str,
    service_id: str = Query(...),
    target_date: date = Query(..., alias="date"),
    db: Session = Depends(get_db),
):
    slots = get_available_slots(db, business_id, service_id, target_date)
    return [SlotOut(start=s["start"], end=s["end"]) for s in slots]


@router.get("/{business_id}/availability/range", response_model=RangeAvailabilityOut)
def availability_range(
    business_id: str,
    start_date: date = Query(...),
    end_date: date = Query(...),
    pickup_time: time = Query(time(10, 0)),
    db: Session = Depends(get_db),
):
    if end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Return date cannot be earlier than pickup date",
        )
    result = check_range_availability(db, business_id, start_date, end_date, pickup_time)
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    return RangeAvailabilityOut(
        available=result["available"],
        days=result["days"],
        start_time=result["start_time"],
        end_time=result["end_time"],
        conflicts=[BookedRangeOut(start=c["start"], end=c["end"]) for c in result["conflicts"]],
        closed_days=result["closed_days"],
    )


@router.get("/{business_id}/booked-ranges", response_model=list[BookedRangeOut])
def booked_ranges(business_id: str, db: Session = Depends(get_db)):
    return [BookedRangeOut(start=r["start"], end=r["end"]) for r in get_booked_ranges(db, business_id)]
