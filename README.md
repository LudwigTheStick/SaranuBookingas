# SharanRent — VW Sharan automobilių nuomos sistema (PD2)

Dvikalbė (`LT / EN`) žiniatinklio aplikacija su reliacine duomenų baze, skirta 7 vietų **Volkswagen Sharan** automobilių autoparko valdymui, paieškai ir kelių dienų nuomos rezervacijai.

---

## Komanda ir atsakomybės
- **Matas Jasiūnas** — projekto architektūra, duomenų modelis, kelių dienų nuomos logika, backend API ir frontend integracija.
- **[Antrojo komandos nario vardas ir pavardė]** — sąsajos dizainas, lokalizacija (`LT / EN`), testavimo matrica ir dokumentacija.
- **Kontaktinis el. paštas:** `kontaktai@sharanrent.lt`

---

## Technologijų rinkinys
- **Frontend:** Next.js `^16.3.0` (App Router), React `^18.3.1`, TypeScript `^5.5.4`, grynas išorinis CSS (`frontend/app/globals.css`).
- **Backend:** Python `3.13`, FastAPI `0.115.0`, SQLAlchemy `2.0.35`, Pydantic `2.9.2`, Uvicorn `0.30.6`.
- **Duomenų bazė:** SQLite (`backend/sharanrent.db`, su įjungtu `PRAGMA foreign_keys=ON` ir `CHECK`/`UNIQUE` apribojimais); galima perjungti į PostgreSQL per `.env`.
- **Saugumas:** `passlib` + `bcrypt` slaptažodžių maiša, serverio sesijos (`user_sessions` lentelė), `HttpOnly` sesijos slapukas (`sharanrent_session`), sesijos ID pergeneravimas prisijungus/registravus, sinchroninis CSRF žetonas (`sharanrent_csrf` + `X-CSRF-Token`), SQLAlchemy ORM parametrizacija, failų formato (MIME + magic bytes) tikrinimas.
- **Testavimas:** `pytest 8.3.4` + FastAPI `TestClient` (`httpx 0.27.2`).

---

## Projekto struktūra
```text
SaranuBookingas/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI aplikacija, CORS, globalus klaidų tvarkymas, seed
│   │   ├── config.py              # Aplinkos nustatymai (.env)
│   │   ├── database.py            # SQLAlchemy engine, PRAGMA foreign_keys=ON
│   │   ├── seed.py                # Pradiniai 3 VW Sharan pavyzdžiai
│   │   ├── create_owner.py        # Administratoriaus CLI savininko paskyrai sukurti
│   │   ├── models/                # User, UserSession, Business, Service, WorkingHours, PortfolioImage, Booking
│   │   ├── schemas/               # Pydantic įvesties ir ataskaitų validavimo schemos
│   │   ├── routers/               # auth, businesses, availability, bookings maršrutai
│   │   └── services/              # auth_service (sesijos + CSRF), availability_engine, booking_service
│   ├── tests/
│   │   └── test_app.py            # Automatiniai backend funkciniai ir saugumo testai
│   └── uploads/                   # Automobilių nuotraukos ir demo SVG iliustracijos
├── frontend/
│   ├── app/                       # Next.js puslapiai (/, /businesses/[id], /account/bookings, /dashboard, /dashboard/report, /login, /register)
│   ├── components/                # Nav, Footer, PortfolioGallery
│   └── lib/                       # api.ts (credentials + CSRF), auth-context.tsx, i18n.tsx (LT/EN + slapukas)
├── docs/
│   └── ARCHITECTURE_AND_ER.md     # ER diagrama, duomenų žodynas, svetainės struktūra, testų matrica
├── scripts/                       # Paleidimo pagalbiniai PowerShell skriptai
├── start-all.ps1                  # Greitas abiejų serverių paleidimas Windows aplinkoje
└── README.md
```

---

## Diegimas ir paleidimas vietoje

### 1. Greitas paleidimas (Windows)
```powershell
.\start-all.ps1
```
Skriptas paruošia Python `.venv`, įdiegia priklausomybes, sukuria `.env` / `.env.local`, paleidžia backend (`http://127.0.0.1:8000`) ir frontend (`http://localhost:3000`).

### 2. Rankinis paleidimas

**Backend:**
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```
Paleidus pirmą kartą automatiškai sukuriama `backend/sharanrent.db` ir užpildoma 3 demonstraciniais VW Sharan automobiliais.

**Frontend:**
```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```
Atverkite `http://localhost:3000`.

---

### 3. Diegimas serveryje (Docker + Cloudflare Tunnel)
`docker-compose.yml` paleidžia backend, frontend ir `cloudflared`. Žingsnis po žingsnio instrukcija Proxmox LXC aplinkai: [docs/DEPLOY_PROXMOX.md](docs/DEPLOY_PROXMOX.md).

---

## Demonstracinė paskyra ir prieigos lygiai
- **Svečias (neprisijungęs):** gali naršyti VW Sharan sąrašą, filtruoti, peržiūrėti nuotraukas, tarifus ir tikrinti datų užimtumą.
- **Nuomininkas (`customer`):** gali kurti paskyrą per `/register`, rezervuoti pasirinktą VW Sharan nurodytam datų intervalui ir atšaukti savo rezervacijas (`/account/bookings`).
- **Autoparko savininkas (`business_owner`):** gali valdyti savo VW Sharan automobilius, tarifus, darbo valandas, nuotraukas (`/dashboard`) ir peržiūrėti/spausdinti suvestinę ataskaitą (`/dashboard/report`). Kitų savininkų automobilių keisti negali (`403`).
  - **Demo savininko paskyra:** `fleet@sharanrent.lt` / `sharan1234` (sukuriama automatiškai `app/seed.py`).
  - Vieša registracija visada sukuria tik `customer` paskyrą, todėl niekas negali pats sau suteikti savininko teisių. Naują savininką sukuria (arba esamą naudotoją paaukština) administratorius serverio konsolėje:
    ```powershell
    cd backend; .venv\Scripts\activate; python -m app.create_owner savininkas@pavyzdys.lt "Vardas Pavardė"
    ```
    Slaptažodis įvedamas interaktyviai ir nerodomas. Paaukštinus esamo naudotojo teises, visos jo sesijos panaikinamos.

## Duomenų vientisumo taisyklės
- Visi išoriniai raktai su `ON DELETE CASCADE`, o SQLite įjungtas `PRAGMA foreign_keys=ON`, todėl nesusietų įrašų neatsiranda.
- Automobilio arba tarifo **negalima ištrinti, kol yra aktyvių** (`pending`/`confirmed`, dar nesibaigusių) **rezervacijų**: grąžinama `409 Conflict` ir aiškus pranešimas. Pasibaigusios ir atšauktos rezervacijos ištrinamos kartu su automobiliu.
- Rezervacijos validuojamos serveryje: negali prasidėti praeityje, grąžinimas turi būti po paėmimo, ilgiausia trukmė 60 parų, persidengianti rezervacija atmetama (`409`).

---

## Slapukai (Cookies)
1. **`sharanrent_session`** (`HttpOnly`, `SameSite=Lax`, galioja 24 val.) — saugo tik atsitiktinį sesijos identifikatorių serverio sesijos patikrai (`user_sessions` lentelė). Slaptažodžiai ar asmens duomenys slapuke nelaikomi.
2. **`sharanrent_csrf`** (`SameSite=Lax`, galioja 24 val.) — CSRF žetonas, kurį naršyklės klientas perduoda `X-CSRF-Token` antraštėje kiekvienoje būseną keičiančioje užklausoje.
3. **`sharanrent_lang`** (`SameSite=Lax`, galioja 30 d.) — neskelbtinų duomenų nelaikantis pasirinkimo slapukas, įsimenantis pasirinktą sąsajos kalbą (`lt` arba `en`).

---

## Testavimas
**Backend automatiniai testai (`pytest`, 15 testų: autentifikavimas, sesijos, CSRF, rolės ir nuosavybė, CRUD, paieška, rezervacijos, ataskaita, vientisumas, validavimas, SQLi/XSS, failų įkėlimas):**
```bash
cd backend
pytest -v
```
Testų matrica pateikta [docs/ARCHITECTURE_AND_ER.md](docs/ARCHITECTURE_AND_ER.md).
**Frontend kompiliavimo ir tipų patikra:**
```bash
cd frontend
npm run build
```

---

## Žinomi apribojimai
- Kuriant DB lenteles naudojamas `Base.metadata.create_all()` (MVP sprendimas; produkcijai rekomenduojama konfigūruoti `alembic` migracijas).
- Rezervacijų apmokėjimas ir el. pašto/SMS pranešimai neįdiegti (skaičiuojama ir saugoma rezervacijos suma).
- SQLite aplinkoje `with_for_update()` yra no-op — didesniam lygiagrečių naudotojų skaičiui rekomenduojama PostgreSQL.
- SQLite neturi DB naudotojų ir teisių, todėl „mažiausių teisių“ principas taikomas failo lygiu (DB failas nepasiekiamas per HTTP, tik backend procesui). Naudojant PostgreSQL, `.env.example` nurodo atskirą naudotoją tik su `SELECT/INSERT/UPDATE/DELETE` teisėmis.
- Demonstracinės automobilių iliustracijos yra supaprastinti SVG piešiniai, ne tikros nuotraukos.

---

## Trečiųjų šalių ištekliai ir DI deklaracija
- Šriftai iš Google Fonts (`Fraunces`, `Inter`, `IBM Plex Mono`).
- Automobilių demo iliustracijos (`backend/uploads/demo/*.svg`) sukurtos projekto reikmėms SVG formatu.
- Kūrimo metu naudota AI programavimo pagalba (kodo refaktorinimui, saugumo mechanizmų integracijai ir dokumentacijos paruošimui); visi sprendimai peržiūrėti, patikrinti ir paaiškinami komandos narių.
