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
- **Privilegijų suteikimas:** vieša registracija sukuria tik `customer` (`UserCreate` su `extra="forbid"`, `backend/app/routers/auth.py`). Savininkus sukuria administratorius per `backend/app/create_owner.py`, o paaukštinus naudotoją jo sesijos panaikinamos. Testas: T1.
- **Nuorodų vientisumas:** `_ensure_no_active_bookings` (`backend/app/routers/businesses.py`) neleidžia ištrinti automobilio ar tarifo, kol yra aktyvių rezervacijų (`409`). Testas: T11.
- **Autorizavimas ir nuosavybės taisyklė:** `get_current_business_owner`, `_ensure_owns_business` (`backend/app/routers/businesses.py`), `booking.customer_id == user.id` (`backend/app/routers/bookings.py`).
- **Serverio pusės validavimas:** Pydantic schemos `backend/app/schemas/auth.py` ir `backend/app/schemas/business.py` + DB `CheckConstraint`/`UniqueConstraint` ir `PRAGMA foreign_keys=ON`.
- **Įkeliamų failų tikrinimas:** MIME tipas, maksimalus dydis (5 MB) ir failo antraštės baitų (magic bytes) patikra `_has_valid_image_signature` (`backend/app/routers/businesses.py`).
- **SQLi / XSS prevencija:** SQLAlchemy parametrizuotos užklausos; React automatinis JSX kodavimas; globalus klaidų apdorojimas `backend/app/main.py` nerodant stack trace naudotojui.

---

## 4. Testų matrica (`backend/tests/test_app.py`)

Stulpelį „Faktinis rezultatas“ užpildykite paleidę `pytest -v` (✅ PASSED / ❌ FAILED + pastaba).

| ID | Scenarijus | Tipas | Laukiamas rezultatas | Faktinis rezultatas |
|---|---|---|---|---|
| T1 | Registracija su netinkamu el. paštu, trumpu/per ilgu slaptažodžiu, tuščiu/per ilgu vardu, tuščiais laukais, bandymu perduoti `role=business_owner` | Netinkama įvestis / ataka | `422`, be stack trace | |
| T1b | Registracija su jau naudojamu el. paštu (kitokia raidžių registro forma) | Netinkama įvestis | `400` | |
| T2 | Prisijungimas: neteisingas slaptažodis / nežinomas el. paštas; teisingas prisijungimas | Sėkmė + neigiamas | `401`; `200`, slapukas `HttpOnly`, `SameSite=Lax`, JWT negrąžinamas | |
| T3 | `POST /businesses` be `X-CSRF-Token` ir su netinkamu žetonu; `GET` be žetono | Saugumas (CSRF) | `403`, `403`; `GET` – `200` | |
| T3b | Pakartotinis prisijungimas pergeneruoja sesijos ID ir CSRF; senas sesijos ID nebegalioja | Saugumas (sesija) | Nauji ID, senas → `401` | |
| T4 | Atsijungimas ir sesijos slapuko pakartojimas | Saugumas (sesija) | `204`, po to `401` | |
| T4b | Suklastotas sesijos ID | Saugumas | `401` | |
| T5 | Tiesioginė prieiga prie apsaugotų URL be prisijungimo; kliento bandymas kurti automobilį / žiūrėti ataskaitą | Neleistina prieiga | `401`; `403` | |
| T5b | Kitas savininkas bando keisti, trinti automobilį/tarifą, įkelti nuotrauką, matyti rezervacijas | Nuosavybė | `403`, duomenys nepakeisti | |
| T5c | Klientas bando atšaukti svetimą rezervaciją; savininkas atšaukia savo; atšaukia antrą kartą | Nuosavybė | `403`; `200`; `400` | |
| T6 | Automobilio ir tarifo kūrimas, skaitymas, atnaujinimas | Sėkmė (CRUD) | `201`, `200` | |
| T6b | Neegzistuojančio automobilio, tarifo, nuotraukos, rezervacijos skaitymas/keitimas | Klaidų tvarkymas | `404` | |
| T7 | Kombinuota paieška: kategorija + maks. kaina (`services`) + tekstas (adresas) + laisvos datos (`bookings`) | Paieška (3 lentelės) | Grąžinami tik atitinkantys automobiliai | |
| T8 | Kelių dienų rezervacija ir persidengianti rezervacija | Sėkmė + konfliktas | `201`, suma €144; `409` | |
| T9 | Netikras JPEG, HTML failas, tuščias failas, > 5 MB failas | Failai (ataka) | `400` | |
| T10 | Ataskaitos agregatai (`/businesses/report/summary`) | Skaičiavimas / ataskaita | Pajamos €144, 3 paros, vid. tarifas €48 | |
| T11 | Automobilio/tarifo trynimas, kai yra aktyvi rezervacija; trynimas po atšaukimo | Nuorodų vientisumas | `409`; po atšaukimo `204`, susietų įrašų nelieka | |
| T12 | Rezervacija praeityje, atvirkštinis intervalas, > 60 parų, svetimas tarifas, per ilgas ID, ne datos reikšmė | Netinkama įvestis | `422` / `404` | |
| T13 | Per ilgi / tušti automobilio laukai, neigiama kaina, XSS (`<script>`) ir SQLi (`' OR 1=1 --`) reikšmės paieškoje | Netinkama įvestis / ataka | `422`; XSS saugomas kaip tekstas (JSON); SQLi → tuščias rezultatas, lentelė nepažeista | |
| T14 | Tinkamo PNG įkėlimas su `../../etc/passwd.png` pavadinimu ir ištrynimas | Failai | `201`, serverio sugeneruotas UUID vardas, failas ištrinamas iš disko | |

### Rankiniai testai (užpildyti)
| Sritis | Kaip tikrinta | Rezultatas |
|---|---|---|
| Kalbos slapukas `sharanrent_lang` | Perjungti LT/EN, perkrauti puslapį, DevTools → Application → Cookies | |
| Prisitaikantis dizainas | DevTools 375 px / 768 px / 1280 px – nėra horizontalaus slinkimo | |
| Klaviatūra ir fokusas | Pagrindinis scenarijus (paieška → rezervacija) tik su Tab/Enter | |
| Kontrastas, `alt`, `label` | Lighthouse / WAVE ataskaita | |
| HTML / CSS validavimas | validator.w3.org, jigsaw.w3.org/css-validator | |
| Naršyklės | Chrome (versija …), Firefox (versija …) | |
| Konsolė / tinklas / serverio žurnalas | DevTools Console ir Network, uvicorn išvestis | |
| Spausdinimas | `/dashboard/report` → Ctrl+P | |
