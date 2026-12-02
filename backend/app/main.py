import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import Base, engine
from app import models  # noqa: F401 - ensures models are registered before create_all
from app.routers import auth, businesses, availability, bookings

# For MVP speed, tables are created directly from models on startup.
# Once you have real data, switch to Alembic migrations (see alembic/ folder)
# instead of relying on create_all.
Base.metadata.create_all(bind=engine)

os.makedirs("uploads", exist_ok=True)

app = FastAPI(title="Frami API", version="0.1.0")

# Dev-friendly CORS: allow the local frontend origins. Tighten this to your
# actual deployed frontend domain(s) before going to production — "*" or a
# broad allow-list is fine for local dev, not for prod.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(auth.router)
app.include_router(businesses.router)
app.include_router(availability.router)
app.include_router(bookings.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
