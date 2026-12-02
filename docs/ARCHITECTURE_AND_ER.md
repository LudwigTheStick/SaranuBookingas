# SharanRent — Architektūra, ER diagrama ir testų matrica

## 1. Svetainės struktūra ir prieigos sritys

- **Viešosios sritys:**
  - `/` — VW Sharan autoparko katalogas su kombinuota paieška (tekstas/miestas, kategorija, maksimali paros kaina, laisvos datos).
  - `/businesses/[id]` — konkretaus VW Sharan išsamios peržiūros langas (nuotraukų galerija, tarifai, datų užimtumo tikrinimas).
  - `/login`, `/register` — prisijungimas ir registracija (`customer` arba `business_owner`).
- **Autentifikuotiems naudotojams skirtos sritys:**
  - `/account/bookings` — prisijungusio kliento rezervacijų sąrašas ir atšaukimas (tik savo įrašų).
- **Ribotos prieigos sritys (`business_owner`):**
  - `/dashboard` — autoparko valdymas (automobilių CRUD, tarifų CRUD, nuotraukų įkėlimas/šalinimas, darbo valandos, konkretaus automobilio rezervacijos).
  - `/dashboard/report` — iš DB sugeneruota spausdinama autoparko pajamų, dienų ir rezervacijų ataskaita (`@media print`).

---

## 2. Esybių ir ryšių (ER) diagrama

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : "has"
    USERS ||--o{ BUSINESSES : "owns"
    USERS ||--o{ BOOKINGS : "places"
    BUSINESSES ||--o{ SERVICES : "offers"
    BUSINESSES ||--o{ WORKING_HOURS : "has"
    BUSINESSES ||--o{ PORTFOLIO_IMAGES : "displays"
    BUSINESSES ||--o{ BOOKINGS : "receives"
    SERVICES ||--o{ BOOKINGS : "booked_under"

    USERS {
        string id PK
        string email UK
        string hashed_password
        string full_name
        enum role
        datetime created_at
    }
    USER_SESSIONS {
        string id PK
        string user_id FK
        string csrf_token
        datetime expires_at
        datetime created_at
    }
    BUSINESSES {
        string id PK
        string owner_id FK
        string name
        string category
        string description
        string address
        string timezone
    }
    SERVICES {
        string id PK
        string business_id FK
        string name
        string description
        int duration_minutes
        int buffer_minutes
        int price_cents
    }
    WORKING_HOURS {
        string id PK
        string business_id FK
        int day_of_week
        time open_time
        time close_time
    }
    PORTFOLIO_IMAGES {
        string id PK
        string business_id FK
        string image_path
        string caption
        int sort_order
    }
    BOOKINGS {
        string id PK
        string business_id FK
        string service_id FK
        string customer_id FK
        datetime start_time
        datetime end_time
        enum status
        datetime created_at
    }
```

---

## 3. Saugumo priemonių sąrašas ir vietos kode
- **Slaptažodžių maiša (`bcrypt`):** `backend/app/services/auth_service.py` (`hash_password`, `verify_password`).
- **Serverio sesijos ir `HttpOnly` slapukas + sesijos ID pergeneravimas:** `backend/app/services/auth_service.py` (`create_user_session`, `revoke_user_session`, `get_current_user`), `backend/app/models/session.py`.
- **CSRF apsauga (`X-CSRF-Token` prieš `user_sessions.csrf_token`):** `backend/app/services/auth_service.py` (`get_current_user`) ir `frontend/lib/api.ts` (`getCsrfHeaders`).
- **Autorizavimas ir nuosavybės taisyklė:** `get_current_business_owner`, `_ensure_owns_business` (`backend/app/routers/businesses.py`), `booking.customer_id == user.id` (`backend/app/routers/bookings.py`).
- **Serverio pusės validavimas:** Pydantic schemos `backend/app/schemas/auth.py` ir `backend/app/schemas/business.py` + DB `CheckConstraint`/`UniqueConstraint` ir `PRAGMA foreign_keys=ON`.
- **Įkeliamų failų tikrinimas:** MIME tipas, maksimalus dydis (5 MB) ir failo antraštės baitų (magic bytes) patikra `_has_valid_image_signature` (`backend/app/routers/businesses.py`).
- **SQLi / XSS prevencija:** SQLAlchemy parametrizuotos užklausos; React automatinis JSX kodavimas; globalus klaidų apdorojimas `backend/app/main.py` nerodant stack trace naudotojui.

---

## 4. Testų matrica (`backend/tests/test_app.py`)
| ID | Scenarijus | Laukiamas rezultatas |
|---|---|---|
| T1 | Registracija su netinkamu el. paštu, trumpu slaptažodžiu, tuščiu vardu | `422 Unprocessable Entity` |
| T2 | Prisijungimas sugeneruoja naują sesijos ID ir nustato `HttpOnly` + CSRF slapukus | `200 OK`, naujas `sharanrent_session` |
| T3 | `POST /businesses` be arba su netinkamu `X-CSRF-Token` | `403 Forbidden` |
| T4 | Atsijungimas (`POST /auth/logout`) ir pakartotinė prieiga prie `/auth/me` | `204` po to `401 Unauthorized` |
| T5 | Klientas (`customer`) bando sukurti automobilį | `403 Forbidden` |
| T6 | Pilnas automobilio ir tarifo CRUD (`POST`, `GET`, `PUT`, `DELETE`) | `201`, `200`, `204` |
| T7 | Kombinuota paieška pagal kategoriją, maks. paros kainą (`services`) ir laisvas datas (`bookings`) | Grąžinami tik atitinkantys ir laisvi automobiliai |
| T8 | Kelių dienų rezervacija ir persidengianti rezervacija tuo pačiu metu | Pirma `201`, persidengianti `409 Conflict` |
| T9 | Netikro paveikslėlio (su `image/jpeg` MIME, bet tekstiniu turiniu) įkėlimas | `400 Bad Request` |
| T10 | Ataskaitos agregatai (`GET /businesses/report/summary`) | Teisinga suma iš DB (`3 paros × €48 = €144`) |
