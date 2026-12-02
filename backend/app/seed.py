from datetime import time as time_type

from sqlalchemy.orm import Session

from app.models.business import Business, WorkingHours
from app.models.portfolio import PortfolioImage
from app.models.service import Service
from app.models.user import User
from app.services.auth_service import hash_password

DEMO_VEHICLES = [
    {
        "name": "VW Sharan 2019 2.0 TDI Highline DSG",
        "category": "Automatas · 7 vietos",
        "address": "Vilnius, Savanorių pr. 178",
        "description": (
            "Erdvus 7 vietų VW Sharan Highline su 6 laipsnių DSG automatine pavarų dėže, "
            "panoraminiu stogu, galinio vaizdo kamera, trijų zonų klimato kontrole ir "
            "elektra valdomomis stumdomomis durimis. Puikiai tinka šeimos atostogoms ar verslo kelionėms."
        ),
        "image": "/uploads/demo/sharan-highline.svg",
        "caption": "VW Sharan 2019 Highline DSG — 7 sėdimos vietos",
        "services": [
            {
                "name": "Standartinė paros nuoma",
                "description": "KASKO ir civilinis draudimas, 300 km/parą limitas, pagalba kelyje 24/7",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 5500,
            },
            {
                "name": "Nuoma su stogo bagažine (Thule)",
                "description": "Papildoma 450 L Thule stogo bagažinė, KASKO draudimas, 350 km/parą",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 6500,
            },
            {
                "name": "Nuoma su vaikiška kėdute",
                "description": "Isofix vaikiška kėdutė pagal amžių, KASKO draudimas, 300 km/parą",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 6000,
            },
        ],
    },
    {
        "name": "VW Sharan 2018 2.0 TDI Comfortline",
        "category": "Mechaninė · 7 vietos",
        "address": "Kaunas, Taikos pr. 92",
        "description": (
            "Ekonomiškas 7 vietų vienatūris (5.5 l/100 km) su 6 pavarų mechanine dėže, "
            "kruizo kontrole, šildomomis priekinėmis sėdynėmis ir erdvia bagažine. "
            "Tvarkingas salonas ir paruoštas kelionėms bet kuriuo metų laiku."
        ),
        "image": "/uploads/demo/sharan-comfort.svg",
        "caption": "VW Sharan 2018 Comfortline — ekonomiškas dyzelinas",
        "services": [
            {
                "name": "Standartinė paros nuoma",
                "description": "KASKO ir civilinis draudimas, 300 km/parą limitas, pagalba kelyje 24/7",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 4500,
            },
            {
                "name": "Ilgesnės kelionės tarifas (4+ paros)",
                "description": "Palankesnė paros kaina ilgesnėms išvykoms, neribotas kilometražas Lietuvoje",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 4000,
            },
        ],
    },
    {
        "name": "VW Sharan 2020 4Motion Travel Edition",
        "category": "Automatas · Su stogo bagažine · Su vairuotoju",
        "address": "Vilnius, Ukmergės g. 240",
        "description": (
            "Visų varomų ratų (4Motion) VW Sharan su DSG automatu, Thule stogo bagažine, "
            "kabliu ir leidimu keliauti po visą Europą. Galima nuomotis tiek savarankiškai, "
            "tiek su patyrusiu vairuotoju."
        ),
        "image": "/uploads/demo/sharan-travel.svg",
        "caption": "VW Sharan 2020 4Motion su Thule stogo bagažine",
        "services": [
            {
                "name": "Kelionių paketas su stogo bagažine",
                "description": "Thule 450 L bagažinė, Europos žalia korta, 400 km/parą, KASKO",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 6900,
            },
            {
                "name": "Nuoma su vairuotoju",
                "description": "Profesionalus vairuotojas transferiams, renginiams ar verslo delegacijoms",
                "duration_minutes": 1440,
                "buffer_minutes": 0,
                "price_cents": 12000,
            },
        ],
    },
]


def seed_demo_fleet(db: Session) -> None:
    """Seeds initial VW Sharan demo vehicles if the database has no vehicles yet."""
    if db.query(Business).count() > 0:
        return

    owner = db.query(User).filter(User.email == "fleet@sharanrent.lt").first()
    if owner is None:
        owner = User(
            email="fleet@sharanrent.lt",
            hashed_password=hash_password("sharan1234"),
            full_name="SharanRent Autoparkas",
            role="business_owner",
        )
        db.add(owner)
        db.flush()

    for v in DEMO_VEHICLES:
        car = Business(
            owner_id=owner.id,
            name=v["name"],
            category=v["category"],
            address=v["address"],
            description=v["description"],
            timezone="Europe/Vilnius",
        )
        db.add(car)
        db.flush()

        for day in range(7):
            db.add(
                WorkingHours(
                    business_id=car.id,
                    day_of_week=day,
                    open_time=time_type(8, 0),
                    close_time=time_type(20, 0),
                )
            )

        for svc in v["services"]:
            db.add(Service(business_id=car.id, **svc))

        db.add(
            PortfolioImage(
                business_id=car.id,
                image_path=v["image"],
                caption=v["caption"],
                sort_order=1,
            )
        )

    db.commit()
