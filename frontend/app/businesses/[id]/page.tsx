"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  api,
  ApiError,
  BookedRange,
  Business,
  PortfolioImage,
  RangeAvailability,
  Service,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import PortfolioGallery from "@/components/PortfolioGallery";

function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysISO(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toLocalISODate(d);
}

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

const PICKUP_TIMES = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
];

export default function BusinessDetailPage() {
  const params = useParams();
  const businessId = params.id as string;
  const router = useRouter();
  const { token, user } = useAuth();
  const { lang, t } = useI18n();

  const [business, setBusiness] = useState<Business | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioImage[]>([]);
  const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);

  const today = toLocalISODate(new Date());
  const [startDate, setStartDate] = useState(() => addDaysISO(today, 1));
  const [endDate, setEndDate] = useState(() => addDaysISO(today, 3));
  const [pickupTime, setPickupTime] = useState("10:00");

  const [availability, setAvailability] = useState<RangeAvailability | null>(null);
  const [checking, setChecking] = useState(false);
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getBusiness(businessId),
      api.listServices(businessId),
      api.listPortfolio(businessId),
      api.getBookedRanges(businessId),
    ])
      .then(([b, s, p, ranges]) => {
        setBusiness(b);
        setServices(s);
        setPortfolio(p);
        setBookedRanges(ranges);
        if (s.length > 0) setSelectedService(s[0]);
      })
      .finally(() => setLoading(false));
  }, [businessId]);

  useEffect(() => {
    if (!selectedService || !startDate || !endDate || endDate < startDate) return;
    setChecking(true);
    setBookingError("");
    api
      .checkRangeAvailability(businessId, startDate, endDate, pickupTime)
      .then(setAvailability)
      .catch(() => setAvailability(null))
      .finally(() => setChecking(false));
  }, [businessId, selectedService, startDate, endDate, pickupTime]);

  function handleStartDateChange(nextStart: string) {
    setStartDate(nextStart);
    setBookingSuccess(false);
    if (endDate < nextStart) {
      setEndDate(nextStart);
    }
  }

  function handleEndDateChange(nextEnd: string) {
    setEndDate(nextEnd);
    setBookingSuccess(false);
  }

  async function handleBook() {
    if (!selectedService || !availability || !availability.available) return;
    if (!token) {
      router.push("/login");
      return;
    }
    setBooking(true);
    setBookingError("");
    setBookingSuccess(false);
    try {
      await api.createBooking(
        {
          business_id: businessId,
          service_id: selectedService.id,
          start_time: availability.start_time,
          end_time: availability.end_time,
        },
        token
      );
      setBookingSuccess(true);
      const [updatedAvail, updatedRanges] = await Promise.all([
        api.checkRangeAvailability(businessId, startDate, endDate, pickupTime),
        api.getBookedRanges(businessId),
      ]);
      setAvailability(updatedAvail);
      setBookedRanges(updatedRanges);
    } catch (err) {
      setBookingError(err instanceof ApiError ? err.message : t.vehicle.bookingError);
    } finally {
      setBooking(false);
    }
  }

  function formatShortDate(iso: string) {
    return new Date(iso).toLocaleDateString(lang === "lt" ? "lt-LT" : "en-GB", {
      month: "short",
      day: "numeric",
    });
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>{t.vehicle.loading}</p>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p>{t.vehicle.notFound}</p>
      </div>
    );
  }

  const days = availability?.days ?? 1;
  const totalPriceCents = selectedService ? selectedService.price_cents * days : 0;

  return (
    <div className="container-wide" style={{ padding: "40px 24px 110px" }}>
      <Link
        href="/"
        className="mono"
        style={{
          display: "inline-block",
          fontSize: "0.78rem",
          color: "var(--ink-soft)",
          textDecoration: "none",
          marginBottom: 20,
        }}
      >
        {t.vehicle.backToFleet}
      </Link>

      <div style={{ marginBottom: 32, maxWidth: 760 }}>
        {business.category && <span className="eyebrow">{business.category}</span>}
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 3rem)", marginTop: 10, lineHeight: 1.05 }}>
          {business.name}
        </h1>
        {business.address && (
          <p className="mono" style={{ color: "var(--ink-soft)", marginTop: 10, fontSize: "0.85rem" }}>
            {business.address}
          </p>
        )}
        {business.description && (
          <p style={{ marginTop: 16, maxWidth: 660, color: "var(--ink-soft)", fontSize: "1.02rem" }}>
            {business.description}
          </p>
        )}
      </div>

      {portfolio.length > 0 ? (
        <div style={{ marginBottom: 56 }}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              marginBottom: 18,
            }}
          >
            <h2 style={{ fontSize: "1.25rem" }}>{t.vehicle.galleryTitle}</h2>
            <span className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-faint)" }}>
              {t.vehicle.galleryCount(portfolio.length)}
            </span>
          </div>
          <PortfolioGallery images={portfolio} />
        </div>
      ) : (
        <div
          className="card"
          style={{ padding: 32, marginBottom: 56, color: "var(--ink-faint)", textAlign: "center" }}
        >
          <span className="mono" style={{ fontSize: "0.78rem", letterSpacing: "0.1em" }}>
            {t.vehicle.noPhotos}
          </span>
        </div>
      )}

      <div className="vehicle-detail-grid">
        <div>
          <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>{t.vehicle.packagesTitle}</h2>
          {services.length === 0 && (
            <p style={{ color: "var(--ink-soft)" }}>{t.vehicle.noPackages}</p>
          )}
          <div className="card">
            {services.map((s, i) => (
              <button
                key={s.id}
                onClick={() => {
                  setSelectedService(s);
                  setBookingSuccess(false);
                }}
                style={{
                  display: "flex",
                  width: "100%",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  padding: "16px 20px",
                  background: selectedService?.id === s.id ? "var(--accent-soft)" : "transparent",
                  color: "inherit",
                  border: "none",
                  borderBottom: i < services.length - 1 ? "1px solid var(--line)" : "none",
                  textAlign: "left",
                }}
              >
                <div>
                  <p style={{ fontWeight: 600 }}>{s.name}</p>
                  {s.description && (
                    <p
                      style={{
                        fontSize: "0.85rem",
                        color: "var(--ink-soft)",
                        marginTop: 4,
                        maxWidth: 460,
                      }}
                    >
                      {s.description}
                    </p>
                  )}
                </div>
                <span className="mono" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                  {formatPrice(s.price_cents)}{" "}
                  <span style={{ fontSize: "0.75rem", color: "var(--ink-soft)", fontWeight: 400 }}>
                    {t.vehicle.perDay}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div
            className="card"
            style={{
              padding: 24,
              position: "sticky",
              top: 88,
              boxShadow: "var(--shadow-sm)",
              background: "var(--canvas-2)",
            }}
          >
            <h2 style={{ fontSize: "1.05rem", marginBottom: 16 }}>{t.vehicle.bookTitle}</h2>

            {selectedService ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="field">
                    <label htmlFor="pickup-date">{t.vehicle.pickupDate}</label>
                    <input
                      id="pickup-date"
                      type="date"
                      value={startDate}
                      min={today}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="return-date">{t.vehicle.returnDate}</label>
                    <input
                      id="return-date"
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => handleEndDateChange(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="pickup-time">{t.vehicle.pickupTime}</label>
                  <select
                    id="pickup-time"
                    value={pickupTime}
                    onChange={(e) => {
                      setPickupTime(e.target.value);
                      setBookingSuccess(false);
                    }}
                  >
                    {PICKUP_TIMES.map((timeOpt) => (
                      <option key={timeOpt} value={timeOpt}>
                        {timeOpt}
                      </option>
                    ))}
                  </select>
                </div>

                {checking ? (
                  <p style={{ color: "var(--ink-soft)", fontSize: "0.88rem", marginBottom: 14 }}>
                    {t.vehicle.checkingDates}
                  </p>
                ) : availability ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "var(--radius)",
                      border: `1px solid ${availability.available ? "var(--moss)" : "var(--danger)"}`,
                      background: availability.available
                        ? "rgba(130, 176, 106, 0.10)"
                        : "rgba(224, 112, 93, 0.10)",
                      color: availability.available ? "var(--moss)" : "var(--danger)",
                      fontSize: "0.84rem",
                      marginBottom: 16,
                    }}
                  >
                    {availability.available
                      ? t.vehicle.availableMsg
                      : availability.closed_days.length > 0
                      ? t.vehicle.closedMsg
                      : t.vehicle.unavailableMsg}
                  </div>
                ) : null}

                <div
                  style={{
                    borderTop: "1px solid var(--line)",
                    borderBottom: "1px solid var(--line)",
                    padding: "12px 0",
                    marginBottom: 16,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                  }}
                >
                  <div>
                    <p style={{ fontSize: "0.85rem", color: "var(--ink-soft)" }}>
                      {t.vehicle.totalLabel}
                    </p>
                    <p className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-faint)" }}>
                      {t.vehicle.daysLabel(days)} × {formatPrice(selectedService.price_cents)}
                    </p>
                  </div>
                  <span className="mono" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--accent)" }}>
                    {formatPrice(totalPriceCents)}
                  </span>
                </div>

                {bookedRanges.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <p className="eyebrow" style={{ marginBottom: 6 }}>
                      {t.vehicle.bookedDatesTitle}
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {bookedRanges.slice(0, 5).map((r, idx) => (
                        <span key={idx} className="tag">
                          {formatShortDate(r.start)} – {formatShortDate(r.end)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {bookingError && (
                  <p className="error-text" style={{ marginTop: 8 }}>
                    {bookingError}
                  </p>
                )}
                {bookingSuccess && (
                  <p style={{ color: "var(--moss)", fontWeight: 600, fontSize: "0.9rem", marginTop: 8 }}>
                    {t.vehicle.bookingSuccess}
                  </p>
                )}

                <button
                  className="btn btn-plum btn-block"
                  style={{ marginTop: 8 }}
                  disabled={checking || !availability?.available || booking}
                  onClick={handleBook}
                >
                  {booking
                    ? t.vehicle.bookingBtnBusy
                    : !token
                    ? t.vehicle.loginToBook
                    : t.vehicle.confirmBooking(formatPrice(totalPriceCents))}
                </button>

                {user?.role === "business_owner" && (
                  <p style={{ fontSize: "0.78rem", color: "var(--ink-soft)", marginTop: 12 }}>
                    {t.vehicle.ownerNotice}
                  </p>
                )}
              </>
            ) : (
              <p style={{ color: "var(--ink-soft)" }}>{t.vehicle.choosePackageFirst}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
