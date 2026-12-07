from datetime import datetime, timedelta, timezone
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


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


MAX_RENTAL_DAYS = 60
PAST_TOLERANCE = timedelta(minutes=5)


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


class BookingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: str = Field(..., min_length=1, max_length=36)
    service_id: str = Field(..., min_length=1, max_length=36)
    start_time: datetime
    end_time: Optional[datetime] = None

    @model_validator(mode="after")
    def validate_period(self):
        start = _as_utc(self.start_time)
        if start < datetime.now(timezone.utc) - PAST_TOLERANCE:
            raise ValueError("Pickup date/time cannot be in the past")
        if self.end_time is not None:
            end = _as_utc(self.end_time)
            if end <= start:
                raise ValueError("Return date/time must be after pickup date/time")
            if end - start > timedelta(days=MAX_RENTAL_DAYS):
                raise ValueError(f"Rental period cannot exceed {MAX_RENTAL_DAYS} days")
        return self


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
