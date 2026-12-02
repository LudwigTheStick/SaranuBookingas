import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.database import Base, SessionLocal, engine
from app import models  # noqa: F401 - ensures models are registered before create_all
from app.routers import auth, businesses, availability, bookings
from app.seed import seed_demo_fleet

logger = logging.getLogger("sharanrent")

Base.metadata.create_all(bind=engine)

os.makedirs("uploads", exist_ok=True)

with SessionLocal() as db:
    seed_demo_fleet(db)

app = FastAPI(title="SharanRent API", version="0.3.0")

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


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
    )


app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(auth.router)
app.include_router(businesses.router)
app.include_router(availability.router)
app.include_router(bookings.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
