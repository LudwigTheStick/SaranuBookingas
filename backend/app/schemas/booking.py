from datetime import datetime
from pydantic import BaseModel, ConfigDict


class SlotOut(BaseModel):
    start: datetime
    end: datetime


class BookingCreate(BaseModel):
    business_id: str
    service_id: str
    start_time: datetime


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    service_id: str
    customer_id: str
    start_time: datetime
    end_time: datetime
    status: str
