# SharanRent backend (MVP)

FastAPI + SQLAlchemy backend for VW Sharan car rental booking:
fleet owner signup → vehicles, daily rental packages & working hours →
multi-day availability lookup → booking with double-booking protection.

Tested end-to-end (register → login → create business → add service → add
working hours → check availability → book → confirm a second booking on the
same slot is rejected with 409).

## Run it

```bash
cd backend
pip install -r requirements.txt --break-system-packages   # drop the flag if not needed on your machine
cp .env.example .env      # already done for you; edit if needed
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs for interactive Swagger UI — the fastest way
to poke at every endpoint without writing a frontend first.

By default it uses a local SQLite file (`treatwell_clone.db`), created
automatically on first run. Zero setup needed.

## Switching to Postgres

SQLite is fine for local development, but **does not enforce the row-locking**
used in `booking_service.py` (`with_for_update()` is a no-op on SQLite). For
anything beyond solo local testing — and definitely before you have real
concurrent users — switch to Postgres:

1. Run a local Postgres (e.g. `docker run -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16`)
2. In `.env`, uncomment the Postgres `DATABASE_URL` line and comment out the SQLite one
3. Reinstall: `pip install -r requirements.txt --break-system-packages`

## Project layout

```
app/
  main.py              FastAPI app, mounts routers, creates tables on startup
  config.py            Settings loaded from .env
  database.py           SQLAlchemy engine/session
  models/               ORM models: User, Business, WorkingHours, Service, Booking
  schemas/               Pydantic request/response models
  routers/               HTTP endpoints (auth, businesses, availability, bookings)
  services/
    auth_service.py       Password hashing, JWT issuing/validation
    availability_engine.py   Turns working hours + existing bookings into open slots
    booking_service.py       Creates a booking with row-level locking to prevent
                              double-booking
```

## What's deliberately NOT here (add post-MVP)

- Payments (Stripe/Stripe Connect for split payouts to businesses)
- Per-staff scheduling (currently one shared calendar per business)
- Email/SMS notifications (Twilio/SendGrid — wire into `booking_service.create_booking`)
- Reviews, search ranking, images/uploads
- Alembic migrations are scaffolded as an empty folder — set up `alembic init`
  properly once your schema stabilizes; `Base.metadata.create_all()` in
  `main.py` is fine for MVP iteration but not for production schema changes

## Auth flow

1. `POST /auth/register` — `role: "customer"` or `"business_owner"`
2. `POST /auth/login` — returns a JWT `access_token`
3. Pass it as `Authorization: Bearer <token>` on protected endpoints

## Core endpoints

```
POST   /auth/register
POST   /auth/login
POST   /businesses                                    (business_owner only)
GET    /businesses?category=
GET    /businesses/{id}
POST   /businesses/{id}/services                      (owner of that business)
GET    /businesses/{id}/services
POST   /businesses/{id}/working-hours                  (owner of that business)
GET    /businesses/{id}/working-hours
GET    /businesses/{id}/availability?service_id=&date=
POST   /bookings                                       (any logged-in customer)
GET    /bookings/me
PATCH  /bookings/{id}/cancel
```
