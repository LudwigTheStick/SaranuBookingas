from datetime import datetime, time
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class BusinessCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    category: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=2000)
    address: Optional[str] = Field(None, max_length=200)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    timezone: str = Field("Europe/Vilnius", min_length=2, max_length=64)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Vehicle name must be at least 2 characters")
        return cleaned


class BusinessUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    category: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=2000)
    address: Optional[str] = Field(None, max_length=200)
    timezone: Optional[str] = Field(None, min_length=2, max_length=64)

    @field_validator("name")
    @classmethod
    def clean_optional_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Vehicle name must be at least 2 characters")
        return cleaned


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
    name: str = Field(..., min_length=2, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    duration_minutes: int = Field(..., gt=0, le=43200)
    buffer_minutes: int = Field(0, ge=0, le=1440)
    price_cents: int = Field(..., ge=0, le=10000000)

    @field_validator("name")
    @classmethod
    def clean_service_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Package name must be at least 2 characters")
        return cleaned


class ServiceUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    duration_minutes: Optional[int] = Field(None, gt=0, le=43200)
    buffer_minutes: Optional[int] = Field(None, ge=0, le=1440)
    price_cents: Optional[int] = Field(None, ge=0, le=10000000)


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
    day_of_week: int = Field(..., ge=0, le=6)  # 0=Monday .. 6=Sunday
    open_time: time
    close_time: time

    @model_validator(mode="after")
    def validate_times(self):
        if self.close_time <= self.open_time:
            raise ValueError("Closing time must be after opening time")
        return self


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


class ReportVehicleOut(BaseModel):
    id: str
    name: str
    category: Optional[str]
    address: Optional[str]
    packages_count: int
    photos_count: int
    min_daily_rate_cents: Optional[int]
    bookings_count: int
    confirmed_bookings_count: int
    booked_days: int
    revenue_cents: int


class ReportBookingOut(BaseModel):
    id: str
    vehicle_name: str
    package_name: str
    customer_name: str
    start_time: datetime
    end_time: datetime
    days: int
    status: str
    total_price_cents: int


class ReportSummaryOut(BaseModel):
    generated_at: datetime
    total_vehicles: int
    total_bookings: int
    confirmed_bookings: int
    cancelled_bookings: int
    total_booked_days: int
    total_revenue_cents: int
    avg_daily_rate_cents: int
    vehicles: list[ReportVehicleOut]
    bookings: list[ReportBookingOut]
