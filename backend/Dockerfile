FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
# tzdata: IANA time zones (Europe/Vilnius) for zoneinfo in a slim image
RUN pip install -r requirements.txt tzdata

COPY app ./app
COPY uploads ./uploads

# Run as an unprivileged user; /data holds the SQLite DB (named volume)
RUN useradd --system --uid 10001 app \
    && mkdir -p /data \
    && chown -R app:app /app/uploads /data
USER app

ENV DATABASE_URL=sqlite:////data/sharanrent.db

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
