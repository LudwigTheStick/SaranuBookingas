import os
import uuid
from datetime import date as date_type, datetime, time as time_type, timezone
from typing import Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.booking import Booking
from app.models.business import Business, WorkingHours
from app.models.portfolio import PortfolioImage
from app.models.service import Service
from app.models.user import User
from app.schemas.booking import BookingOut
from app.schemas.business import (
    BusinessCreate,
    BusinessOut,
    BusinessUpdate,
    PortfolioImageOut,
    ReportBookingOut,
    ReportSummaryOut,
    ReportVehicleOut,
    ServiceCreate,
    ServiceOut,
    ServiceUpdate,
    WorkingHoursCreate,
    WorkingHoursOut,
)
from app.services.auth_service import get_current_business_owner

router = APIRouter(prefix="/businesses", tags=["businesses"])

UPLOAD_DIR = "uploads"
MAX_PORTFOLIO_IMAGE_SIZE = 5 * 1024 * 1024  # 5MB
PORTFOLIO_IMAGE_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def _has_valid_image_signature(contents: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return contents.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return contents.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(contents) >= 12 and contents[:4] == b"RIFF" and contents[8:12] == b"WEBP"
    return False


def _create_default_working_hours(db: Session, business_id: str) -> None:
    """Every newly listed VW Sharan is available Mon-Sun 08:00-20:00 by default."""
    for day in range(7):
        db.add(
            WorkingHours(
                business_id=business_id,
                day_of_week=day,
                open_time=time_type(8, 0),
                close_time=time_type(20, 0),
            )
        )


ACTIVE_BOOKING_STATUSES = ("pending", "confirmed")


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _ensure_no_active_bookings(db: Session, *criteria) -> None:
    """
    Referential integrity rule: a vehicle or rental package cannot be deleted while
    customers still hold active (pending/confirmed) bookings that have not ended yet.
    Historical and cancelled bookings are deleted together with their parent (CASCADE).
    """
    now = datetime.now(timezone.utc)
    active = db.query(Booking).filter(*criteria, Booking.status.in_(ACTIVE_BOOKING_STATUSES)).all()
    upcoming = [b for b in active if _as_utc(b.end_time) > now]
    if upcoming:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete: {len(upcoming)} active booking(s) still exist. Cancel or wait for them to end first.",
        )


def _booking_days(start_time: datetime, end_time: datetime) -> int:
    if end_time <= start_time:
        return 1
    return max(1, (end_time.date() - start_time.date()).days)


@router.post("", response_model=BusinessOut, status_code=status.HTTP_201_CREATED)
def create_business(
    payload: BusinessCreate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    business = Business(owner_id=owner.id, **payload.model_dump())
    db.add(business)
    db.flush()
    _create_default_working_hours(db, business.id)
    db.commit()
    db.refresh(business)
    return business


@router.get("", response_model=list[BusinessOut])
def list_businesses(
    category: Optional[str] = Query(None, max_length=120),
    q: Optional[str] = Query(None, max_length=120),
    max_price_eur: Optional[float] = Query(None, ge=0, le=10000),
    start_date: Optional[date_type] = Query(None),
    end_date: Optional[date_type] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Combined multi-table vehicle search across `businesses`, `services` (daily rate),
    and `bookings` (availability for selected dates).
    """
    query = db.query(Business)

    if category and category.strip():
        pattern = f"%{category.strip()}%"
        query = query.filter(
            or_(
                Business.category.ilike(pattern),
                Business.description.ilike(pattern),
                Business.name.ilike(pattern),
            )
        )

    if q and q.strip():
        q_pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Business.name.ilike(q_pattern),
                Business.category.ilike(q_pattern),
                Business.address.ilike(q_pattern),
                Business.description.ilike(q_pattern),
            )
        )

    if max_price_eur is not None:
        max_cents = int(round(max_price_eur * 100))
        query = query.filter(Business.services.any(Service.price_cents <= max_cents))

    if start_date is not None:
        effective_end = end_date if (end_date is not None and end_date >= start_date) else start_date
        tz = ZoneInfo("Europe/Vilnius")
        start_dt = datetime.combine(start_date, time_type(10, 0), tzinfo=tz)
        if effective_end == start_date:
            end_dt = datetime.combine(start_date, time_type(20, 0), tzinfo=tz)
        else:
            end_dt = datetime.combine(effective_end, time_type(10, 0), tzinfo=tz)

        query = query.filter(
            ~Business.bookings.any(
                and_(
                    Booking.status.in_(["pending", "confirmed"]),
                    Booking.start_time < end_dt,
                    Booking.end_time > start_dt,
                )
            )
        )

    return query.all()


@router.get("/report/summary", response_model=ReportSummaryOut)
def fleet_report_summary(
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    """
    Aggregated fleet report computed from `businesses`, `services`, `portfolio_images`,
    `bookings`, and `users` for printable summary views.
    """
    vehicles = db.query(Business).filter(Business.owner_id == owner.id).all()
    vehicle_ids = [v.id for v in vehicles]

    all_services = (
        db.query(Service).filter(Service.business_id.in_(vehicle_ids)).all() if vehicle_ids else []
    )
    all_photos = (
        db.query(PortfolioImage).filter(PortfolioImage.business_id.in_(vehicle_ids)).all()
        if vehicle_ids
        else []
    )
    all_bookings = (
        db.query(Booking)
        .filter(Booking.business_id.in_(vehicle_ids))
        .order_by(Booking.start_time.desc())
        .all()
        if vehicle_ids
        else []
    )
    customer_ids = list({b.customer_id for b in all_bookings})
    customers = (
        {u.id: u for u in db.query(User).filter(User.id.in_(customer_ids)).all()}
        if customer_ids
        else {}
    )
    services_by_id = {s.id: s for s in all_services}

    vehicle_reports: list[ReportVehicleOut] = []
    booking_reports: list[ReportBookingOut] = []
    total_confirmed = 0
    total_cancelled = 0
    total_booked_days = 0
    total_revenue_cents = 0

    for v in vehicles:
        v_services = [s for s in all_services if s.business_id == v.id]
        v_photos = [p for p in all_photos if p.business_id == v.id]
        v_bookings = [b for b in all_bookings if b.business_id == v.id]
        v_confirmed = 0
        v_days = 0
        v_revenue = 0

        for b in v_bookings:
            svc = services_by_id.get(b.service_id)
            days = _booking_days(b.start_time, b.end_time)
            price = svc.price_cents * days if svc else 0

            if b.status in ("confirmed", "completed"):
                v_confirmed += 1
                v_days += days
                v_revenue += price
                total_confirmed += 1
                total_booked_days += days
                total_revenue_cents += price
            elif b.status == "cancelled":
                total_cancelled += 1

            cust = customers.get(b.customer_id)
            booking_reports.append(
                ReportBookingOut(
                    id=b.id,
                    vehicle_name=v.name,
                    package_name=svc.name if svc else "—",
                    customer_name=cust.full_name if cust else "—",
                    start_time=b.start_time,
                    end_time=b.end_time,
                    days=days,
                    status=b.status,
                    total_price_cents=price,
                )
            )

        min_rate = min((s.price_cents for s in v_services), default=None)
        vehicle_reports.append(
            ReportVehicleOut(
                id=v.id,
                name=v.name,
                category=v.category,
                address=v.address,
                packages_count=len(v_services),
                photos_count=len(v_photos),
                min_daily_rate_cents=min_rate,
                bookings_count=len(v_bookings),
                confirmed_bookings_count=v_confirmed,
                booked_days=v_days,
                revenue_cents=v_revenue,
            )
        )

    booking_reports.sort(key=lambda r: r.start_time, reverse=True)
    avg_rate = (
        int(round(sum(s.price_cents for s in all_services) / len(all_services)))
        if all_services
        else 0
    )

    return ReportSummaryOut(
        generated_at=datetime.now(timezone.utc),
        total_vehicles=len(vehicles),
        total_bookings=len(all_bookings),
        confirmed_bookings=total_confirmed,
        cancelled_bookings=total_cancelled,
        total_booked_days=total_booked_days,
        total_revenue_cents=total_revenue_cents,
        avg_daily_rate_cents=avg_rate,
        vehicles=vehicle_reports,
        bookings=booking_reports,
    )


@router.get("/{business_id}", response_model=BusinessOut)
def get_business(business_id: str, db: Session = Depends(get_db)):
    business = db.query(Business).get(business_id)
    if business is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    return business


def _ensure_owns_business(db: Session, business_id: str, owner: User) -> Business:
    business = db.query(Business).get(business_id)
    if business is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    if business.owner_id != owner.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your vehicle listing")
    return business


@router.put("/{business_id}", response_model=BusinessOut)
def update_business(
    business_id: str,
    payload: BusinessUpdate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    business = _ensure_owns_business(db, business_id, owner)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(business, field, value)
    db.commit()
    db.refresh(business)
    return business


@router.delete("/{business_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business(
    business_id: str,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    business = _ensure_owns_business(db, business_id, owner)
    _ensure_no_active_bookings(db, Booking.business_id == business_id)
    db.delete(business)
    db.commit()


@router.post("/{business_id}/services", response_model=ServiceOut, status_code=status.HTTP_201_CREATED)
def add_service(
    business_id: str,
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)
    service = Service(business_id=business_id, **payload.model_dump())
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.get("/{business_id}/services", response_model=list[ServiceOut])
def list_services(business_id: str, db: Session = Depends(get_db)):
    return db.query(Service).filter(Service.business_id == business_id).all()


@router.put("/{business_id}/services/{service_id}", response_model=ServiceOut)
def update_service(
    business_id: str,
    service_id: str,
    payload: ServiceUpdate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)
    service = db.query(Service).filter(Service.id == service_id, Service.business_id == business_id).first()
    if service is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rental package not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    return service


@router.delete("/{business_id}/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_service(
    business_id: str,
    service_id: str,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)
    service = db.query(Service).filter(Service.id == service_id, Service.business_id == business_id).first()
    if service is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rental package not found")
    _ensure_no_active_bookings(db, Booking.service_id == service_id)
    db.delete(service)
    db.commit()


@router.post("/{business_id}/working-hours", response_model=WorkingHoursOut, status_code=status.HTTP_201_CREATED)
def add_working_hours(
    business_id: str,
    payload: WorkingHoursCreate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)
    existing = (
        db.query(WorkingHours)
        .filter(
            WorkingHours.business_id == business_id,
            WorkingHours.day_of_week == payload.day_of_week,
        )
        .first()
    )
    if existing is not None:
        existing.open_time = payload.open_time
        existing.close_time = payload.close_time
        db.commit()
        db.refresh(existing)
        return existing

    hours = WorkingHours(business_id=business_id, **payload.model_dump())
    db.add(hours)
    db.commit()
    db.refresh(hours)
    return hours


@router.get("/{business_id}/working-hours", response_model=list[WorkingHoursOut])
def list_working_hours(business_id: str, db: Session = Depends(get_db)):
    return db.query(WorkingHours).filter(WorkingHours.business_id == business_id).all()


@router.get("/{business_id}/bookings", response_model=list[BookingOut])
def list_vehicle_bookings(
    business_id: str,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    business = _ensure_owns_business(db, business_id, owner)
    rows = (
        db.query(Booking)
        .filter(Booking.business_id == business_id)
        .order_by(Booking.start_time.desc())
        .all()
    )
    services = {s.id: s for s in db.query(Service).filter(Service.business_id == business_id).all()}
    result: list[BookingOut] = []
    for b in rows:
        svc = services.get(b.service_id)
        days = _booking_days(b.start_time, b.end_time)
        total_price = svc.price_cents * days if svc else None
        result.append(
            BookingOut(
                id=b.id,
                business_id=b.business_id,
                service_id=b.service_id,
                customer_id=b.customer_id,
                start_time=b.start_time,
                end_time=b.end_time,
                status=b.status,
                business_name=business.name,
                service_name=svc.name if svc else None,
                total_price_cents=total_price,
            )
        )
    return result


@router.post("/{business_id}/portfolio", response_model=PortfolioImageOut, status_code=status.HTTP_201_CREATED)
def upload_portfolio_image(
    business_id: str,
    file: UploadFile = File(...),
    caption: Optional[str] = Form(None, max_length=200),
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)

    extension = PORTFOLIO_IMAGE_EXTENSIONS.get(file.content_type or "")
    if extension is None:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WEBP images are allowed")

    contents = file.file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty")
    if len(contents) > MAX_PORTFOLIO_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="Image must be under 5MB")
    if not _has_valid_image_signature(contents, file.content_type or ""):
        raise HTTPException(status_code=400, detail="File contents do not match declared image format")

    business_dir = os.path.join(UPLOAD_DIR, business_id)
    os.makedirs(business_dir, exist_ok=True)
    filename = f"{uuid.uuid4()}{extension}"
    with open(os.path.join(business_dir, filename), "wb") as f:
        f.write(contents)

    next_order = (
        db.query(func.max(PortfolioImage.sort_order))
        .filter(PortfolioImage.business_id == business_id)
        .scalar()
        or 0
    ) + 1
    image = PortfolioImage(
        business_id=business_id,
        image_path=f"/uploads/{business_id}/{filename}",
        caption=caption.strip() if caption else None,
        sort_order=next_order,
    )
    db.add(image)
    db.commit()
    db.refresh(image)
    return image


@router.get("/{business_id}/portfolio", response_model=list[PortfolioImageOut])
def list_portfolio_images(business_id: str, db: Session = Depends(get_db)):
    return (
        db.query(PortfolioImage)
        .filter(PortfolioImage.business_id == business_id)
        .order_by(PortfolioImage.sort_order)
        .all()
    )


@router.delete("/{business_id}/portfolio/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_portfolio_image(
    business_id: str,
    image_id: str,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)
    image = (
        db.query(PortfolioImage)
        .filter(PortfolioImage.id == image_id, PortfolioImage.business_id == business_id)
        .first()
    )
    if image is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")

    file_path = image.image_path.lstrip("/")
    if os.path.exists(file_path) and not file_path.startswith("uploads/demo/"):
        os.remove(file_path)

    db.delete(image)
    db.commit()
