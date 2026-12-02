from datetime import date as date_type, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models.business import Business, WorkingHours
from app.models.service import Service
from app.models.booking import Booking


def get_available_slots(db: Session, business_id: str, service_id: str, target_date: date_type) -> list[dict]:
    """
    Returns a list of {"start": datetime, "end": datetime} slots (tz-aware, UTC)
    for the given business/service/date, accounting for working hours and
    existing bookings. Assumes single-resource scheduling (no per-staff split).
    """
    business = db.query(Business).get(business_id)
    service = db.query(Service).get(service_id)
    if business is None or service is None:
        return []

    tz = ZoneInfo(business.timezone)

    day_of_week = target_date.weekday()  # 0 = Monday
    hours = (
        db.query(WorkingHours)
        .filter(WorkingHours.business_id == business_id, WorkingHours.day_of_week == day_of_week)
        .first()
    )
    if hours is None:
        return []  # closed that day

    day_start = datetime.combine(target_date, hours.open_time, tzinfo=tz)
    day_end = datetime.combine(target_date, hours.close_time, tzinfo=tz)
    duration = timedelta(minutes=service.duration_minutes)
    # Slots are spaced out by duration + buffer (travel/setup/pack-up time
    # between shoots), but the slot shown to the customer is just the shoot
    # itself — the buffer is blocked time, not billed time.
    step = duration + timedelta(minutes=service.buffer_minutes)

    existing = (
        db.query(Booking)
        .filter(
            Booking.business_id == business_id,
            Booking.status.in_(["pending", "confirmed"]),
            Booking.start_time < day_end,
            Booking.end_time > day_start,
        )
        .order_by(Booking.start_time)
        .all()
    )

    slots = []
    cursor = day_start
    for booking in existing:
        while cursor + duration <= booking.start_time:
            slots.append({"start": cursor, "end": cursor + duration})
            cursor += step
        cursor = max(cursor, booking.end_time)

    while cursor + duration <= day_end:
        slots.append({"start": cursor, "end": cursor + duration})
        cursor += step

    now = datetime.now(tz)
    return [s for s in slots if s["start"] > now]
