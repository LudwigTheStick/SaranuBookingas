# SharanRent — backend

FastAPI + SQLAlchemy API, skirta VW Sharan automobilių nuomos sistemai. Pilnos diegimo instrukcijos yra pagrindiniame [README.md](../README.md).

## Paleidimas

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # Linux/macOS: cp .env.example .env
uvicorn app.main:app --reload
```

Swagger UI: http://127.0.0.1:8000/docs. Pirmą kartą paleidus sukuriama `sharanrent.db` ir užpildoma demonstraciniais duomenimis (`app/seed.py`).

## Struktūra

```
app/
  main.py                  FastAPI aplikacija, CORS, globalus klaidų tvarkymas, seed
  config.py                Nustatymai iš .env
  database.py              SQLAlchemy engine/sesija, PRAGMA foreign_keys=ON
  create_owner.py          Administratoriaus CLI autoparko savininko paskyrai sukurti
  models/                  ORM modeliai (User, UserSession, Business, Service, WorkingHours, PortfolioImage, Booking)
  schemas/                 Pydantic įvesties/išvesties validavimas
  routers/                 HTTP maršrutai (auth, businesses, availability, bookings)
  services/
    auth_service.py        bcrypt, serverio sesijos, CSRF, rolių tikrinimas
    availability_engine.py Laisvų datų skaičiavimas pagal darbo valandas ir rezervacijas
    booking_service.py     Rezervacijos kūrimas su persidengimo patikra (409)
tests/test_app.py          pytest funkciniai ir saugumo testai
```

## Autentifikavimas

1. `POST /auth/register` — viešai sukuriama tik `customer` paskyra (laukas `role` atmetamas, 422).
2. `python -m app.create_owner <el.paštas> "<Vardas Pavardė>"` — administratorius sukuria arba paaukština `business_owner` paskyrą.
3. `POST /auth/login` — nustato `HttpOnly` sesijos slapuką `sharanrent_session` ir `sharanrent_csrf` slapuką.
4. Būseną keičiančios užklausos (`POST/PUT/PATCH/DELETE`) turi siųsti `X-CSRF-Token` antraštę.

## Pagrindiniai maršrutai

```
POST   /auth/register | /auth/login | /auth/logout      GET /auth/me
GET    /businesses?q=&category=&max_price_eur=&start_date=&end_date=
POST   /businesses                                      (business_owner)
GET    /businesses/{id}
PUT    /businesses/{id}  DELETE /businesses/{id}        (savininkas; 409 jei yra aktyvių rezervacijų)
GET    /businesses/{id}/services
POST   /businesses/{id}/services                        (savininkas)
PUT    /businesses/{id}/services/{sid}  DELETE ...      (savininkas; 409 jei yra aktyvių rezervacijų)
GET    /businesses/{id}/working-hours   POST ...        (savininkas)
GET    /businesses/{id}/portfolio       POST ... DELETE /businesses/{id}/portfolio/{img}
GET    /businesses/{id}/availability/range?start_date=&end_date=&pickup_time=
GET    /businesses/{id}/bookings                        (savininkas)
GET    /businesses/report/summary                       (business_owner)
POST   /bookings          GET /bookings/me          PATCH /bookings/{id}/cancel
```

## Testai

```bash
pytest -v
```

## PostgreSQL

SQLite aplinkoje `with_for_update()` neveikia (no-op). Kai lygiagrečių naudotojų daug, `.env` faile nurodykite PostgreSQL `DATABASE_URL` ir naudokite atskirą DB naudotoją, turintį tik `SELECT/INSERT/UPDATE/DELETE` teises programos lentelėms.
