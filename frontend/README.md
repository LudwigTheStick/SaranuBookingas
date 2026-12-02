# Frami — frontend (MVP)

Next.js 14 (App Router) frontend for the FastAPI booking backend. Covers the
full core loop: browse businesses → view services & open slots → book →
manage bookings, plus a business-owner dashboard to list a business, add
services, and set working hours.

## Run it

Needs the backend running first (see `../backend/README.md`).

```bash
cd frontend
npm install
cp .env.local.example .env.local   # defaults to http://127.0.0.1:8000
npm run dev
```

Open http://localhost:3000.

`NEXT_PUBLIC_API_URL` is inlined at **build time** — if you change it, restart
`npm run dev`, or re-run `npm run build` before `npm run start` for a
production build.

## What's here

```
app/
  page.tsx                    Browse/search businesses
  login/page.tsx               
  register/page.tsx           Role picker: customer or business owner
  businesses/[id]/page.tsx    Business detail — services, date + slot picker, booking
  account/bookings/page.tsx   Customer's bookings, with cancel
  dashboard/page.tsx          Business owner: create business, add services/hours
  layout.tsx, globals.css     Shell, design tokens, fonts
components/
  Nav.tsx                     Top nav, auth-aware
  SlotPicker.tsx               Ledger-styled time-slot list (the booking UI's signature piece)
lib/
  api.ts                      Typed fetch client for every backend endpoint
  auth-context.tsx            JWT storage (localStorage) + current-user context
```

## Design notes

Visual identity leans into the "appointment ledger" idea — a warm sage/putty
background, plum accent, and a monospace type (IBM Plex Mono) for times and
prices to read like entries in a booking book. The slot picker is the one
deliberately distinctive element; everything else stays quiet around it.

## Known gaps / next steps

- **No image uploads** for business profiles — add when you wire up storage (S3/R2).
- **Dashboard finds "my business" by filtering `GET /businesses` client-side**
  (there's no `/businesses/mine` endpoint yet). Fine at MVP scale; add a
  dedicated endpoint once a business owner might have many listings or the
  business list grows large.
- **No booking reminders/emails** — hook into the backend's `booking_service.create_booking`
  once you wire up SendGrid/Postmark there.
- **Security**: pinned to Next.js 14.2.32. `npm audit` will flag a handful of
  advisories in the 14.x line (mostly Server Components / edge-runtime
  issues not exercised by this app, since everything here is a client
  component). Before a real production deploy, plan an upgrade to Next 15/16
  and re-test.
