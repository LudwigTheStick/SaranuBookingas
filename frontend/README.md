# SharanRent — frontend

Next.js (App Router) dvikalbė (LT/EN) sąsaja VW Sharan nuomos sistemai. Pilnos diegimo instrukcijos yra pagrindiniame [README.md](../README.md).

## Paleidimas

Pirmiausia turi veikti backend (`../backend`).

```bash
cd frontend
npm install
copy .env.local.example .env.local   # Linux/macOS: cp ...; numatyta http://127.0.0.1:8000
npm run dev
```

Atverkite http://localhost:3000. `NEXT_PUBLIC_API_URL` įrašoma kompiliavimo metu, todėl ją pakeitus reikia iš naujo paleisti `npm run dev` / `npm run build`.

## Struktūra

```
app/
  page.tsx                   Katalogas + kombinuota paieška
  businesses/[id]/page.tsx   Automobilio peržiūra: galerija, tarifai, datų užimtumas, rezervacija
  account/bookings/page.tsx  Kliento rezervacijos ir atšaukimas
  dashboard/page.tsx         Savininko automobilių, tarifų, valandų ir nuotraukų valdymas
  dashboard/report/page.tsx  Spausdinama suvestinė (@media print)
  login/, register/          Prisijungimas ir registracija (tik klientams)
  layout.tsx, globals.css    Bendras maketas ir vienintelis išorinis stilių failas
components/                  Nav, Footer, PortfolioGallery
lib/
  api.ts                     fetch klientas (credentials: include + X-CSRF-Token)
  auth-context.tsx           Dabartinio naudotojo būsena (iš /auth/me, sesijos slapukas HttpOnly)
  i18n.tsx                   LT/EN vertimai ir kalbos slapukas `sharanrent_lang`
```

Sesijos žetonas JavaScript'ui nepasiekiamas (`HttpOnly`). Klientas skaito tik CSRF slapuką ir jį siunčia antraštėje.
