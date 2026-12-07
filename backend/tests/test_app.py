"""
Automated functional and security tests for the SharanRent API.

Each test runs against a fresh temporary SQLite database. Test IDs (T1, T2, ...)
match the test matrix in docs/ARCHITECTURE_AND_ER.md.
"""

import os
import shutil
import tempfile
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models.booking import Booking
from app.models.user import User
from app.services.auth_service import hash_password

PASSWORD = "StrongPass123"
# Smallest valid PNG header (8-byte signature + padding) accepted by the signature check.
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


@pytest.fixture()
def client():
    db_fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(db_fd)
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        test_client.session_factory = TestingSessionLocal
        yield test_client

    app.dependency_overrides.clear()
    engine.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


# ---------------------------------------------------------------- helpers

def _register_customer(client: TestClient, email: str, full_name: str = "Customer One") -> str:
    reg = client.post(
        "/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": full_name},
    )
    assert reg.status_code == 201, reg.text
    assert reg.json()["role"] == "customer"
    assert "sharanrent_session" in client.cookies
    assert "sharanrent_csrf" in client.cookies
    return client.cookies.get("sharanrent_csrf")


def _login(client: TestClient, email: str, password: str = PASSWORD) -> str:
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return client.cookies.get("sharanrent_csrf")


def _use_session(client: TestClient, session_id: str) -> None:
    """Replace the cookie jar with a single session cookie (simulates a replayed/forged cookie)."""
    client.cookies.clear()
    client.cookies.set("sharanrent_session", session_id)


def _create_owner(client: TestClient, email: str, full_name: str = "Fleet Owner") -> str:
    """Owners are provisioned by an administrator (see app/create_owner.py), not via public sign-up."""
    with client.session_factory() as db:
        db.add(User(email=email, hashed_password=hash_password(PASSWORD), full_name=full_name, role="business_owner"))
        db.commit()
    return _login(client, email)


def _create_car_with_package(client: TestClient, csrf: str, name: str = "VW Sharan 2020 Highline", price_cents: int = 4800):
    car = client.post(
        "/businesses",
        json={"name": name, "category": "Automatas · 7 vietos", "address": "Vilnius, Savanoriu pr. 1"},
        headers={"X-CSRF-Token": csrf},
    )
    assert car.status_code == 201, car.text
    car_id = car.json()["id"]
    pkg = client.post(
        f"/businesses/{car_id}/services",
        json={"name": "Standartinė para", "duration_minutes": 1440, "price_cents": price_cents},
        headers={"X-CSRF-Token": csrf},
    )
    assert pkg.status_code == 201, pkg.text
    return car_id, pkg.json()["id"]


def _book(client: TestClient, csrf: str, car_id: str, pkg_id: str, start_offset: int = 2, days: int = 3):
    d1 = (date.today() + timedelta(days=start_offset)).isoformat()
    d2 = (date.today() + timedelta(days=start_offset + days)).isoformat()
    avail = client.get(
        f"/businesses/{car_id}/availability/range",
        params={"start_date": d1, "end_date": d2, "pickup_time": "10:00:00"},
    )
    assert avail.status_code == 200, avail.text
    data = avail.json()
    res = client.post(
        "/bookings",
        json={"business_id": car_id, "service_id": pkg_id, "start_time": data["start_time"], "end_time": data["end_time"]},
        headers={"X-CSRF-Token": csrf},
    )
    return res, data


# ------------------------------------------------- T1-T4: auth & sessions

def test_t1_registration_validation_rejects_bad_input(client: TestClient):
    bad_inputs = [
        {"email": "not-an-email", "password": PASSWORD, "full_name": "Jonas"},
        {"email": "a@test.lt", "password": "short", "full_name": "Jonas"},
        {"email": "a@test.lt", "password": PASSWORD, "full_name": "   "},
        {"email": "a@test.lt", "password": PASSWORD, "full_name": "x" * 121},
        {"email": "a@test.lt", "password": "p" * 129, "full_name": "Jonas"},
        {"email": "", "password": "", "full_name": ""},
        {"email": "a@test.lt", "password": PASSWORD, "full_name": "Jonas", "role": "business_owner"},
    ]
    for payload in bad_inputs:
        res = client.post("/auth/register", json=payload)
        assert res.status_code == 422, payload
    # No raw stack trace / SQL leaks in validation errors
    assert "Traceback" not in res.text


def test_t1b_duplicate_email_case_insensitive(client: TestClient):
    _register_customer(client, "dup@test.lt")
    res = client.post("/auth/register", json={"email": "DUP@test.lt", "password": PASSWORD, "full_name": "Kitas"})
    assert res.status_code == 400


def test_t2_login_sets_secure_cookies_and_rejects_wrong_password(client: TestClient):
    _register_customer(client, "login@test.lt")
    client.cookies.clear()

    wrong = client.post("/auth/login", json={"email": "login@test.lt", "password": "WrongPass123"})
    assert wrong.status_code == 401
    unknown = client.post("/auth/login", json={"email": "nobody@test.lt", "password": PASSWORD})
    assert unknown.status_code == 401

    ok = client.post("/auth/login", json={"email": "login@test.lt", "password": PASSWORD})
    assert ok.status_code == 200
    body = ok.json()
    assert body["user"]["email"] == "login@test.lt"
    assert "access_token" not in body
    set_cookie = "; ".join(ok.headers.get_list("set-cookie")).lower()
    assert "sharanrent_session=" in set_cookie
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie


def test_t3_t4_session_regeneration_csrf_and_logout(client: TestClient):
    csrf_1 = _create_owner(client, "owner@test.lt")
    sid_1 = client.cookies.get("sharanrent_session")

    # T3: missing / wrong CSRF token on mutating request -> 403
    assert client.post("/businesses", json={"name": "VW Sharan 2019"}).status_code == 403
    bad = client.post("/businesses", json={"name": "VW Sharan 2019"}, headers={"X-CSRF-Token": "wrong-token"})
    assert bad.status_code == 403
    # Safe GET requests do not need the token
    assert client.get("/auth/me").status_code == 200

    # Re-login regenerates session ID and CSRF token; old session is invalid
    csrf_2 = _login(client, "owner@test.lt")
    sid_2 = client.cookies.get("sharanrent_session")
    assert sid_2 != sid_1
    assert csrf_2 != csrf_1
    _use_session(client, sid_1)
    assert client.get("/auth/me").status_code == 401
    _use_session(client, sid_2)
    assert client.get("/auth/me").status_code == 200

    # T4: logout invalidates session
    assert client.post("/auth/logout", headers={"X-CSRF-Token": csrf_2}).status_code == 204
    assert client.get("/auth/me").status_code == 401
    # Replaying the old cookie after logout does not work either
    _use_session(client, sid_2)
    assert client.get("/auth/me").status_code == 401


def test_t4b_forged_session_rejected(client: TestClient):
    _use_session(client, "forged-session-id")
    assert client.get("/auth/me").status_code == 401


# --------------------------------------------- T5: roles / ownership / URLs

def test_t5_protected_urls_require_auth_and_role(client: TestClient):
    # Unauthenticated
    assert client.get("/auth/me").status_code == 401
    assert client.get("/bookings/me").status_code == 401
    assert client.get("/businesses/report/summary").status_code == 401

    # Customer cannot reach owner-only endpoints
    csrf = _register_customer(client, "cust@test.lt")
    assert client.post("/businesses", json={"name": "Unauthorized Sharan"}, headers={"X-CSRF-Token": csrf}).status_code == 403
    assert client.get("/businesses/report/summary").status_code == 403


def test_t5b_owner_cannot_modify_another_owners_vehicle(client: TestClient):
    csrf_a = _create_owner(client, "a@fleet.lt", "Owner A")
    car_id, pkg_id = _create_car_with_package(client, csrf_a)

    csrf_b = _create_owner(client, "b@fleet.lt", "Owner B")
    h = {"X-CSRF-Token": csrf_b}
    assert client.put(f"/businesses/{car_id}", json={"name": "Hijacked"}, headers=h).status_code == 403
    assert client.delete(f"/businesses/{car_id}", headers=h).status_code == 403
    assert client.put(f"/businesses/{car_id}/services/{pkg_id}", json={"price_cents": 1}, headers=h).status_code == 403
    assert client.delete(f"/businesses/{car_id}/services/{pkg_id}", headers=h).status_code == 403
    assert client.get(f"/businesses/{car_id}/bookings").status_code == 403
    upload = client.post(f"/businesses/{car_id}/portfolio", files={"file": ("x.png", PNG_BYTES, "image/png")}, headers=h)
    assert upload.status_code == 403

    # Owner B's report does not include owner A's vehicle
    assert client.get("/businesses/report/summary").json()["total_vehicles"] == 0
    # Data unchanged
    assert client.get(f"/businesses/{car_id}").json()["name"] == "VW Sharan 2020 Highline"


def test_t5c_customer_cannot_cancel_someone_elses_booking(client: TestClient):
    csrf_owner = _create_owner(client, "fleet@test.lt")
    car_id, pkg_id = _create_car_with_package(client, csrf_owner)

    csrf_1 = _register_customer(client, "first@test.lt")
    res, _ = _book(client, csrf_1, car_id, pkg_id)
    booking_id = res.json()["id"]

    csrf_2 = _register_customer(client, "second@test.lt", "Second Customer")
    assert client.patch(f"/bookings/{booking_id}/cancel", headers={"X-CSRF-Token": csrf_2}).status_code == 403
    assert client.get("/bookings/me").json() == []

    csrf_1 = _login(client, "first@test.lt")
    ok = client.patch(f"/bookings/{booking_id}/cancel", headers={"X-CSRF-Token": csrf_1})
    assert ok.status_code == 200
    assert ok.json()["status"] == "cancelled"
    again = client.patch(f"/bookings/{booking_id}/cancel", headers={"X-CSRF-Token": csrf_1})
    assert again.status_code == 400


# ------------------------------------- T6-T8, T10: CRUD, search, booking, report

def test_t6_to_t10_crud_search_booking_and_report(client: TestClient):
    csrf_owner = _create_owner(client, "fleet@test.lt")
    h = {"X-CSRF-Token": csrf_owner}
    car_id, pkg_id = _create_car_with_package(client, csrf_owner, price_cents=5000)

    # T6: read + update vehicle and package
    assert client.get(f"/businesses/{car_id}").status_code == 200
    upd = client.put(f"/businesses/{car_id}", json={"name": "VW Sharan 2020 Highline DSG"}, headers=h)
    assert upd.status_code == 200 and upd.json()["name"] == "VW Sharan 2020 Highline DSG"
    pkg_upd = client.put(f"/businesses/{car_id}/services/{pkg_id}", json={"price_cents": 4800}, headers=h)
    assert pkg_upd.status_code == 200 and pkg_upd.json()["price_cents"] == 4800
    assert len(client.get(f"/businesses/{car_id}/services").json()) == 1

    # T7: combined multi-table search (category + max daily price from `services`)
    assert len(client.get("/businesses", params={"category": "Automatas", "max_price_eur": 50}).json()) == 1
    assert len(client.get("/businesses", params={"category": "Automatas", "max_price_eur": 30}).json()) == 0
    assert len(client.get("/businesses", params={"q": "Vilnius"}).json()) == 1
    assert len(client.get("/businesses", params={"q": "Kaunas"}).json()) == 0

    # T8: multi-day booking + overlapping booking conflict
    csrf_cust = _register_customer(client, "cust@test.lt")
    book1, data = _book(client, csrf_cust, car_id, pkg_id)
    assert data["available"] is True and data["days"] == 3
    assert book1.status_code == 201
    assert book1.json()["total_price_cents"] == 14400
    book2, _ = _book(client, csrf_cust, car_id, pkg_id)
    assert book2.status_code == 409
    assert len(client.get("/bookings/me").json()) == 1

    # T7: availability criterion uses `bookings` table
    d1 = (date.today() + timedelta(days=2)).isoformat()
    d2 = (date.today() + timedelta(days=5)).isoformat()
    assert len(client.get("/businesses", params={"start_date": d1, "end_date": d2}).json()) == 0
    far = (date.today() + timedelta(days=30)).isoformat()
    assert len(client.get("/businesses", params={"start_date": far, "end_date": far}).json()) == 1

    # T10: owner report aggregates revenue and booked days from DB
    _login(client, "fleet@test.lt")
    rep = client.get("/businesses/report/summary").json()
    assert rep["total_vehicles"] == 1
    assert rep["confirmed_bookings"] == 1
    assert rep["total_booked_days"] == 3
    assert rep["total_revenue_cents"] == 14400
    assert rep["avg_daily_rate_cents"] == 4800
    assert rep["bookings"][0]["customer_name"] == "Customer One"
    assert len(client.get(f"/businesses/{car_id}/bookings").json()) == 1


def test_t6b_not_found_returns_404(client: TestClient):
    csrf = _create_owner(client, "fleet@test.lt")
    h = {"X-CSRF-Token": csrf}
    assert client.get("/businesses/does-not-exist").status_code == 404
    assert client.put("/businesses/does-not-exist", json={"name": "Nope"}, headers=h).status_code == 404
    assert client.delete("/businesses/does-not-exist", headers=h).status_code == 404
    car_id, _ = _create_car_with_package(client, csrf)
    assert client.delete(f"/businesses/{car_id}/services/missing", headers=h).status_code == 404
    assert client.delete(f"/businesses/{car_id}/portfolio/missing", headers=h).status_code == 404
    assert client.patch("/bookings/missing/cancel", headers=h).status_code == 404


# ------------------------------------------- T11: referential integrity

def test_t11_delete_blocked_while_active_bookings_exist(client: TestClient):
    csrf_owner = _create_owner(client, "fleet@test.lt")
    car_id, pkg_id = _create_car_with_package(client, csrf_owner)

    csrf_cust = _register_customer(client, "cust@test.lt")
    res, _ = _book(client, csrf_cust, car_id, pkg_id)
    booking_id = res.json()["id"]

    csrf_owner = _login(client, "fleet@test.lt")
    h = {"X-CSRF-Token": csrf_owner}
    assert client.delete(f"/businesses/{car_id}/services/{pkg_id}", headers=h).status_code == 409
    assert client.delete(f"/businesses/{car_id}", headers=h).status_code == 409

    # After the customer cancels, the vehicle can be deleted; children are cascaded (no orphans)
    csrf_cust = _login(client, "cust@test.lt")
    assert client.patch(f"/bookings/{booking_id}/cancel", headers={"X-CSRF-Token": csrf_cust}).status_code == 200
    csrf_owner = _login(client, "fleet@test.lt")
    assert client.delete(f"/businesses/{car_id}", headers={"X-CSRF-Token": csrf_owner}).status_code == 204
    assert client.get(f"/businesses/{car_id}").status_code == 404
    assert client.get(f"/businesses/{car_id}/services").json() == []
    with client.session_factory() as db:
        assert db.query(Booking).filter(Booking.business_id == car_id).count() == 0


# --------------------------------- T12: booking validation (attack-like input)

def test_t12_booking_validation(client: TestClient):
    csrf_owner = _create_owner(client, "fleet@test.lt")
    car_id, pkg_id = _create_car_with_package(client, csrf_owner)
    csrf = _register_customer(client, "cust@test.lt")
    h = {"X-CSRF-Token": csrf}
    now = datetime.now(timezone.utc)

    past = client.post(
        "/bookings",
        json={"business_id": car_id, "service_id": pkg_id,
              "start_time": (now - timedelta(days=3)).isoformat(), "end_time": (now - timedelta(days=1)).isoformat()},
        headers=h,
    )
    assert past.status_code == 422

    reversed_period = client.post(
        "/bookings",
        json={"business_id": car_id, "service_id": pkg_id,
              "start_time": (now + timedelta(days=5)).isoformat(), "end_time": (now + timedelta(days=4)).isoformat()},
        headers=h,
    )
    assert reversed_period.status_code == 422

    too_long = client.post(
        "/bookings",
        json={"business_id": car_id, "service_id": pkg_id,
              "start_time": (now + timedelta(days=1)).isoformat(), "end_time": (now + timedelta(days=100)).isoformat()},
        headers=h,
    )
    assert too_long.status_code == 422

    wrong_pkg = client.post(
        "/bookings",
        json={"business_id": car_id, "service_id": "x" * 36,
              "start_time": (now + timedelta(days=1)).isoformat(), "end_time": (now + timedelta(days=2)).isoformat()},
        headers=h,
    )
    assert wrong_pkg.status_code == 404

    oversized_id = client.post(
        "/bookings",
        json={"business_id": "x" * 500, "service_id": pkg_id, "start_time": (now + timedelta(days=1)).isoformat()},
        headers=h,
    )
    assert oversized_id.status_code == 422

    garbage = client.post("/bookings", json={"business_id": car_id, "service_id": pkg_id, "start_time": "not-a-date"}, headers=h)
    assert garbage.status_code == 422


# ------------------------------- T13: input validation, SQLi and XSS payloads

def test_t13_vehicle_validation_sqli_and_xss(client: TestClient):
    csrf = _create_owner(client, "fleet@test.lt")
    h = {"X-CSRF-Token": csrf}

    for payload in [{"name": ""}, {"name": " a "}, {"name": "x" * 121}, {"name": "Ok name", "description": "d" * 2001}, {}]:
        assert client.post("/businesses", json=payload, headers=h).status_code == 422, payload

    car_id, pkg_id = _create_car_with_package(client, csrf)
    for payload in [{"price_cents": -1}, {"price_cents": "abc"}, {"duration_minutes": 0}]:
        res = client.put(f"/businesses/{car_id}/services/{pkg_id}", json=payload, headers=h)
        assert res.status_code == 422, payload

    # XSS payload is stored and returned as plain data (React escapes it on output)
    xss = "<script>alert(1)</script>"
    res = client.put(f"/businesses/{car_id}", json={"description": xss}, headers=h)
    assert res.status_code == 200
    assert res.json()["description"] == xss
    assert res.headers["content-type"].startswith("application/json")

    # SQL injection attempts in search are treated as literal text (parametrised queries)
    for q in ["' OR 1=1 --", "'; DROP TABLE businesses; --"]:
        r = client.get("/businesses", params={"q": q})
        assert r.status_code == 200
        assert r.json() == []
    assert len(client.get("/businesses").json()) == 1
    assert client.get("/businesses", params={"q": "x" * 500}).status_code == 422
    assert client.get("/businesses", params={"max_price_eur": -5}).status_code == 422


# ------------------------------------------------------- T9, T14: file uploads

def test_t9_file_upload_rejects_spoofed_and_invalid_files(client: TestClient):
    csrf = _create_owner(client, "imgowner@test.lt")
    h = {"X-CSRF-Token": csrf}
    car_id, _ = _create_car_with_package(client, csrf)

    spoofed = client.post(f"/businesses/{car_id}/portfolio", files={"file": ("evil.jpg", b"not-a-real-jpeg", "image/jpeg")}, headers=h)
    assert spoofed.status_code == 400
    html = client.post(f"/businesses/{car_id}/portfolio", files={"file": ("evil.html", b"<script>", "text/html")}, headers=h)
    assert html.status_code == 400
    empty = client.post(f"/businesses/{car_id}/portfolio", files={"file": ("e.png", b"", "image/png")}, headers=h)
    assert empty.status_code == 400
    huge = client.post(
        f"/businesses/{car_id}/portfolio",
        files={"file": ("big.png", PNG_BYTES + b"\x00" * (5 * 1024 * 1024), "image/png")},
        headers=h,
    )
    assert huge.status_code == 400


def test_t14_valid_image_upload_and_delete(client: TestClient):
    csrf = _create_owner(client, "imgowner@test.lt")
    h = {"X-CSRF-Token": csrf}
    car_id, _ = _create_car_with_package(client, csrf)
    try:
        res = client.post(
            f"/businesses/{car_id}/portfolio",
            files={"file": ("../../etc/passwd.png", PNG_BYTES, "image/png")},
            data={"caption": "Salonas"},
            headers=h,
        )
        assert res.status_code == 201
        img = res.json()
        # Original filename is ignored; server generates a safe random name
        assert img["image_path"].startswith(f"/uploads/{car_id}/")
        assert ".." not in img["image_path"] and "passwd" not in img["image_path"]
        assert os.path.exists(img["image_path"].lstrip("/"))

        assert len(client.get(f"/businesses/{car_id}/portfolio").json()) == 1
        assert client.delete(f"/businesses/{car_id}/portfolio/{img['id']}", headers=h).status_code == 204
        assert not os.path.exists(img["image_path"].lstrip("/"))
        assert client.get(f"/businesses/{car_id}/portfolio").json() == []
    finally:
        shutil.rmtree(os.path.join("uploads", car_id), ignore_errors=True)
