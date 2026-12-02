from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class SlotOut(BaseModel):
    start: datetime
    end: datetime


class BookedRangeOut(BaseModel):
    start: datetime
    end: datetime


class RangeAvailabilityOut(BaseModel):
    available: bool
    days: int
    start_time: datetime
    end_time: datetime
    conflicts: list[BookedRangeOut]
    closed_days: list[int]


class BookingCreate(BaseModel):
    business_id: str
    service_id: str
    start_time: datetime
    end_time: Optional[datetime] = None


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    service_id: str
    customer_id: str
    start_time: datetime
    end_time: datetime
    status: str
    business_name: Optional[str] = None
    service_name: Optional[str] = None
    total_price_cents: Optional[int] = None
