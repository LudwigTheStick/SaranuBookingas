from datetime import date as date_type, datetime, time as time_type, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models.business import Business, WorkingHours
from app.models.service import Service
from app.models.booking import Booking


def get_available_slots(db: Session, business_id: str, service_id: str, target_date: date_type) -> list[dict]:
    """
    Returns a list of {"start": datetime, "end": datetime} slots (tz-aware, UTC)
    for the given business/service/date, accounting for working hours and
    existing bookings.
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


def check_range_availability(
    db: Session,
    business_id: str,
    start_date: date_type,
    end_date: date_type,
    pickup_time: time_type = time_type(10, 0),
) -> dict | None:
    """
    Checks multi-day VW Sharan availability between start_date and end_date.
    Same-day selection (start_date == end_date) counts as 1 day ending at
    working close time (or 20:00). Multi-day returns at pickup_time on end_date.
    """
    business = db.query(Business).get(business_id)
    if business is None:
        return None

    tz = ZoneInfo(business.timezone)
    days = max(1, (end_date - start_date).days)

    hours_rows = db.query(WorkingHours).filter(WorkingHours.business_id == business_id).all()
    hours_by_day = {h.day_of_week: h for h in hours_rows}

    closed_days: list[int] = []
    if hours_by_day:
        if start_date.weekday() not in hours_by_day:
            closed_days.append(start_date.weekday())
        if end_date != start_date and end_date.weekday() not in hours_by_day and end_date.weekday() not in closed_days:
            closed_days.append(end_date.weekday())

    start_dt = datetime.combine(start_date, pickup_time, tzinfo=tz)
    if end_date <= start_date:
        day_hours = hours_by_day.get(start_date.weekday())
        close_t = day_hours.close_time if day_hours else time_type(20, 0)
        if close_t <= pickup_time:
            end_dt = start_dt + timedelta(hours=4)
        else:
            end_dt = datetime.combine(start_date, close_t, tzinfo=tz)
    else:
        end_dt = datetime.combine(end_date, pickup_time, tzinfo=tz)

    conflicts = (
        db.query(Booking)
        .filter(
            Booking.business_id == business_id,
            Booking.status.in_(["pending", "confirmed"]),
            Booking.start_time < end_dt,
            Booking.end_time > start_dt,
        )
        .order_by(Booking.start_time)
        .all()
    )

    now = datetime.now(tz)
    is_past = start_dt < now - timedelta(minutes=5)
    available = (not is_past) and len(conflicts) == 0 and len(closed_days) == 0

    return {
        "available": available,
        "days": days,
        "start_time": start_dt,
        "end_time": end_dt,
        "conflicts": [{"start": c.start_time, "end": c.end_time} for c in conflicts],
        "closed_days": closed_days,
    }


def get_booked_ranges(db: Session, business_id: str) -> list[dict]:
    """Returns upcoming active booking intervals for a vehicle."""
    now = datetime.now(timezone.utc)
    rows = (
        db.query(Booking)
        .filter(
            Booking.business_id == business_id,
            Booking.status.in_(["pending", "confirmed"]),
            Booking.end_time >= now,
        )
        .order_by(Booking.start_time)
        .all()
    )
    return [{"start": r.start_time, "end": r.end_time} for r in rows]
