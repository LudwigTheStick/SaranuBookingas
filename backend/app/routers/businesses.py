import os
import uuid
from datetime import time as time_type
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_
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
    ServiceCreate,
    ServiceOut,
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
    category: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Business)
    if category:
        pattern = f"%{category.strip()}%"
        query = query.filter(
            or_(
                Business.category.ilike(pattern),
                Business.description.ilike(pattern),
                Business.name.ilike(pattern),
            )
        )
    if q:
        q_pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Business.name.ilike(q_pattern),
                Business.category.ilike(q_pattern),
                Business.address.ilike(q_pattern),
                Business.description.ilike(q_pattern),
            )
        )
    return query.all()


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
    db.query(Booking).filter(Booking.business_id == business_id).delete()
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
    db.query(Booking).filter(Booking.service_id == service_id).delete()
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
        days = max(1, (b.end_time.date() - b.start_time.date()).days) if b.end_time > b.start_time else 1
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
    caption: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_business_owner),
):
    _ensure_owns_business(db, business_id, owner)

    extension = PORTFOLIO_IMAGE_EXTENSIONS.get(file.content_type)
    if extension is None:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WEBP images are allowed")

    contents = file.file.read()
    if len(contents) > MAX_PORTFOLIO_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="Image must be under 5MB")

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
        caption=caption,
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
