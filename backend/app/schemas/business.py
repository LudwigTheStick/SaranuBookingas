from datetime import time
from typing import Optional
from pydantic import BaseModel, ConfigDict


class BusinessCreate(BaseModel):
    name: str
    category: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: str = "Europe/Vilnius"


class BusinessUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    timezone: Optional[str] = None


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    owner_id: str
    name: str
    category: Optional[str]
    description: Optional[str]
    address: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    timezone: str


class ServiceCreate(BaseModel):
    name: str
    description: Optional[str] = None
    duration_minutes: int
    buffer_minutes: int = 0
    price_cents: int


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    name: str
    description: Optional[str]
    duration_minutes: int
    buffer_minutes: int
    price_cents: int


class WorkingHoursCreate(BaseModel):
    day_of_week: int  # 0=Monday .. 6=Sunday
    open_time: time
    close_time: time


class WorkingHoursOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    day_of_week: int
    open_time: time
    close_time: time


class PortfolioImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    image_path: str
    caption: Optional[str]
    sort_order: int
