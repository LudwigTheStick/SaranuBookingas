from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.booking import SlotOut
from app.services.availability_engine import get_available_slots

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
