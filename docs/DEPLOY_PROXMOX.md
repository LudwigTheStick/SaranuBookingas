# SharanRent diegimas: Proxmox LXC + Docker + Cloudflare Tunnel

```
Naršyklė ──HTTPS──> Cloudflare ──tunelis──> cloudflared ──> frontend:3000 (Next.js)
                                                              └─ /api/* ──> backend:8000 (FastAPI + SQLite)
```
Viešai atidarytų prievadų maršrutizatoriuje nereikia: `cloudflared` pats jungiasi prie Cloudflare. Backend nepasiekiamas iš išorės, jį mato tik frontend konteineris.

---

## 1. LXC konteinerio sukūrimas (Proxmox host'o Shell)

```bash
pveam update
pveam available --section system | grep debian-12
# atsisiųskite naujausią pasiūlytą šabloną, pvz.:
pveam download local debian-12-standard_12.12-1_amd64.tar.zst
```

```bash
pct create 210 local:vztmpl/debian-12-standard_12.12-1_amd64.tar.zst \
  --hostname sharanrent \
  --cores 2 --memory 2048 --swap 1024 \
  --rootfs local-lvm:16 \
  --net0 name=eth0,bridge=vmbr0,ip=dhcp \
  --unprivileged 1 --features nesting=1,keyctl=1 \
  --onboot 1 --password
pct start 210
pct enter 210
```
- `210` yra laisvas konteinerio ID. Šablono pavadinimą ir saugyklą (`local-lvm`) pritaikykite savo sistemai.
- `nesting=1,keyctl=1` reikalingi, kad Docker veiktų nepriviligijuotame LXC.
- 2 GB RAM reikia Next.js kompiliavimui. Vėliau užtenka ir 1 GB.

## 2. Docker įdiegimas (LXC viduje)

```bash
apt update && apt -y upgrade
apt install -y ca-certificates curl git
curl -fsSL https://get.docker.com -o get-docker.sh   # oficialus Docker diegimo skriptas
sh get-docker.sh
docker run --rm hello-world
```

## 3. Cloudflare tunelio sukūrimas

1. Cloudflare → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared**.
2. Pavadinimas, pvz., `sharanrent`. Lange „Install connector“ pasirinkite **Docker** ir nukopijuokite tik žetoną (ilga eilutė po `--token`). Komandos vykdyti nereikia.
3. **Public hostname**:
   - Subdomain / Domain: pvz., `sharan` . `jusudomenas.lt`
   - Service: **HTTP**, URL: `frontend:3000`
4. Išsaugokite. Cloudflare automatiškai sukurs DNS įrašą.

## 4. Programos paleidimas (LXC viduje)

```bash
git clone https://github.com/LudwigTheStick/SaranuBookingas.git /opt/sharanrent
cd /opt/sharanrent
cp .env.deploy.example .env
nano .env            # įklijuokite TUNNEL_TOKEN=...
chmod 600 .env
docker compose up -d --build
docker compose ps
docker compose logs -f cloudflared   # turi matytis "Registered tunnel connection"
```
Atverkite `https://sharan.jusudomenas.lt`. Pirmą kartą paleidus DB sukuriama ir užpildoma demo duomenimis.

## 5. Po diegimo

- **Demo savininko slaptažodis** (`fleet@sharanrent.lt` / `sharan1234`) yra viešai README faile. Jei svetainė vieša, apribokite prieigą per Cloudflare **Access** (pvz., tik jūsų ir dėstytojo el. paštai) arba susikurkite savo savininką:
  ```bash
  docker compose exec backend python -m app.create_owner jusu@pastas.lt "Vardas Pavardė"
  ```
- **Atnaujinimas:**
  ```bash
  cd /opt/sharanrent && git pull && docker compose up -d --build
  ```
- **Žurnalai:** `docker compose logs -f backend` / `frontend`.
- **Atsarginė kopija** (DB ir įkeltos nuotraukos yra Docker tomuose):
  ```bash
  docker compose stop backend
  docker run --rm -v sharanrent_db:/data -v sharanrent_uploads:/uploads -v /root:/backup debian:12-slim \
    tar czf /backup/sharanrent-$(date +%F).tgz /data /uploads
  docker compose start backend
  ```
  Taip pat galima naudoti Proxmox **Backup** visam LXC.
- **DB atstatymas į demo būseną:** `docker compose down && docker volume rm sharanrent_db && docker compose up -d`.

## Trikčių šalinimas

| Požymis | Priežastis / sprendimas |
|---|---|
| Prisijungus vėl rodomas prisijungimo langas | Svetainė atidaryta per `http://<LXC-IP>:3000`. Su `COOKIE_SECURE=true` slapukai veikia tik per HTTPS domeną. LAN testavimui laikinai nustatykite `COOKIE_SECURE=false` ir `docker compose up -d`. |
| Cloudflare rodo `502 Bad Gateway` | Tunelio Service URL turi būti `http://frontend:3000`, ne `localhost`. Patikrinkite `docker compose ps`. |
| `docker compose up` LXC viduje meta klaidą dėl `overlay` arba `permission denied` | Įjunkite `nesting=1,keyctl=1` (Proxmox → LXC → Options → Features) ir paleiskite konteinerį iš naujo. |
| Kompiliuojant frontend procesas nutrūksta (`Killed`) | Padidinkite LXC RAM / swap. |
