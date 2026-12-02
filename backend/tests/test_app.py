import os
import tempfile
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app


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
        yield test_client

    app.dependency_overrides.clear()
    engine.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


def _register_and_login(client: TestClient, email: str, password: str, full_name: str, role: str):
    reg = client.post(
        "/auth/register",
        json={"email": email, "password": password, "full_name": full_name, "role": role},
    )
    assert reg.status_code == 201
    assert "sharanrent_session" in client.cookies
    assert "sharanrent_csrf" in client.cookies
    return client.cookies.get("sharanrent_csrf")


def test_validation_rejects_weak_inputs(client: TestClient):
    res = client.post(
        "/auth/register",
        json={"email": "not-an-email", "password": "short", "full_name": " ", "role": "customer"},
    )
    assert res.status_code == 422


def test_session_regeneration_csrf_and_logout(client: TestClient):
    csrf_1 = _register_and_login(client, "owner@test.lt", "StrongPass123", "Owner One", "business_owner")
    sid_1 = client.cookies.get("sharanrent_session")

    # Missing CSRF token on mutating request must fail with 403
    no_csrf = client.post("/businesses", json={"name": "VW Sharan 2019"})
    assert no_csrf.status_code == 403

    # Wrong CSRF token must fail with 403
    bad_csrf = client.post(
        "/businesses",
        json={"name": "VW Sharan 2019"},
        headers={"X-CSRF-Token": "wrong-token"},
    )
    assert bad_csrf.status_code == 403

    # Re-login regenerates session ID
    login_res = client.post("/auth/login", json={"email": "owner@test.lt", "password": "StrongPass123"})
    assert login_res.status_code == 200
    sid_2 = client.cookies.get("sharanrent_session")
    csrf_2 = client.cookies.get("sharanrent_csrf")
    assert sid_2 != sid_1
    assert csrf_2 != csrf_1

    # Logout invalidates session
    out_res = client.post("/auth/logout", headers={"X-CSRF-Token": csrf_2})
    assert out_res.status_code == 204
    me_res = client.get("/auth/me")
    assert me_res.status_code == 401


def test_vehicle_service_crud_authorization_and_search(client: TestClient):
    csrf_owner = _register_and_login(client, "fleet@test.lt", "StrongPass123", "Fleet Owner", "business_owner")
    car_res = client.post(
        "/businesses",
        json={
            "name": "VW Sharan 2020 Highline",
            "category": "Automatas · 7 vietos",
            "address": "Vilnius, Savanoriu pr. 1",
            "description": "7-seat diesel automatic",
        },
        headers={"X-CSRF-Token": csrf_owner},
    )
    assert car_res.status_code == 201
    car_id = car_res.json()["id"]

    # Update vehicle
    upd = client.put(
        f"/businesses/{car_id}",
        json={"name": "VW Sharan 2020 Highline DSG"},
        headers={"X-CSRF-Token": csrf_owner},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "VW Sharan 2020 Highline DSG"

    # Add & update rental package
    pkg_res = client.post(
        f"/businesses/{car_id}/services",
        json={"name": "Standartinė para", "duration_minutes": 1440, "price_cents": 5000},
        headers={"X-CSRF-Token": csrf_owner},
    )
    assert pkg_res.status_code == 201
    pkg_id = pkg_res.json()["id"]

    pkg_upd = client.put(
        f"/businesses/{car_id}/services/{pkg_id}",
        json={"price_cents": 4800},
        headers={"X-CSRF-Token": csrf_owner},
    )
    assert pkg_upd.status_code == 200
    assert pkg_upd.json()["price_cents"] == 4800

    # Combined multi-table search (category + max_price_eur from services)
    hit = client.get("/businesses", params={"category": "Automatas", "max_price_eur": 50})
    assert hit.status_code == 200
    assert len(hit.json()) == 1

    miss = client.get("/businesses", params={"category": "Automatas", "max_price_eur": 30})
    assert miss.status_code == 200
    assert len(miss.json()) == 0

    # Customer cannot create or modify vehicle
    csrf_cust = _register_and_login(client, "cust@test.lt", "StrongPass123", "Customer One", "customer")
    forbidden_create = client.post(
        "/businesses",
        json={"name": "Unauthorized Sharan"},
        headers={"X-CSRF-Token": csrf_cust},
    )
    assert forbidden_create.status_code == 403

    # Multi-day booking + double-booking conflict (409)
    d1 = (date.today() + timedelta(days=2)).isoformat()
    d2 = (date.today() + timedelta(days=5)).isoformat()
    avail = client.get(
        f"/businesses/{car_id}/availability/range",
        params={"start_date": d1, "end_date": d2, "pickup_time": "10:00:00"},
    )
    assert avail.status_code == 200
    data = avail.json()
    assert data["available"] is True
    assert data["days"] == 3

    book1 = client.post(
        "/bookings",
        json={
            "business_id": car_id,
            "service_id": pkg_id,
            "start_time": data["start_time"],
            "end_time": data["end_time"],
        },
        headers={"X-CSRF-Token": csrf_cust},
    )
    assert book1.status_code == 201
    assert book1.json()["total_price_cents"] == 14400

    # Overlapping booking rejected with 409
    book2 = client.post(
        "/bookings",
        json={
            "business_id": car_id,
            "service_id": pkg_id,
            "start_time": data["start_time"],
            "end_time": data["end_time"],
        },
        headers={"X-CSRF-Token": csrf_cust},
    )
    assert book2.status_code == 409

    # Multi-table search excludes car booked on those dates
    busy_search = client.get("/businesses", params={"start_date": d1, "end_date": d2})
    assert busy_search.status_code == 200
    assert len(busy_search.json()) == 0

    # Owner report aggregates revenue and booked days from DB
    client.post("/auth/login", json={"email": "fleet@test.lt", "password": "StrongPass123"})
    report = client.get("/businesses/report/summary")
    assert report.status_code == 200
    rep_json = report.json()
    assert rep_json["total_vehicles"] == 1
    assert rep_json["confirmed_bookings"] == 1
    assert rep_json["total_booked_days"] == 3
    assert rep_json["total_revenue_cents"] == 14400


def test_file_upload_rejects_spoofed_image(client: TestClient):
    csrf_owner = _register_and_login(client, "imgowner@test.lt", "StrongPass123", "Img Owner", "business_owner")
    car_res = client.post(
        "/businesses",
        json={"name": "VW Sharan Upload Test"},
        headers={"X-CSRF-Token": csrf_owner},
    )
    car_id = car_res.json()["id"]

    spoofed = client.post(
        f"/businesses/{car_id}/portfolio",
        files={"file": ("evil.jpg", b"not-a-real-jpeg-file", "image/jpeg")},
        headers={"X-CSRF-Token": csrf_owner},
    )
    assert spoofed.status_code == 400
