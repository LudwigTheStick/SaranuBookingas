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
  const { user } = useAuth();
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
    if (!user) {
      router.push("/login");
      return;
    }
    setBooking(true);
    setBookingError("");
    setBookingSuccess(false);
    try {
      await api.createBooking({
        business_id: businessId,
        service_id: selectedService.id,
        start_time: availability.start_time,
        end_time: availability.end_time,
      });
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
      <div className="container loading-box">
        <p className="muted-text">{t.vehicle.loading}</p>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="container loading-box">
        <p>{t.vehicle.notFound}</p>
      </div>
    );
  }

  const days = availability?.days ?? 1;
  const totalPriceCents = selectedService ? selectedService.price_cents * days : 0;

  return (
    <div className="container-wide page-section">
      <Link href="/" className="mono small-text muted-text nav-link">
        {t.vehicle.backToFleet}
      </Link>

      <div className="vehicle-header">
        {business.category && <span className="eyebrow">{business.category}</span>}
        <h1 className="vehicle-title">{business.name}</h1>
        {business.address && <p className="mono muted-text small-text">{business.address}</p>}
        {business.description && <p className="hero-subtitle">{business.description}</p>}
      </div>

      {portfolio.length > 0 ? (
        <div className="dashboard-section">
          <div className="section-header-row">
            <h2>{t.vehicle.galleryTitle}</h2>
            <span className="mono small-text faint-text">
              {t.vehicle.galleryCount(portfolio.length)}
            </span>
          </div>
          <PortfolioGallery images={portfolio} />
        </div>
      ) : (
        <div className="card card-empty">
          <span className="mono small-text faint-text">{t.vehicle.noPhotos}</span>
        </div>
      )}

      <div className="vehicle-detail-grid dashboard-section">
        <div>
          <div className="section-header-row">
            <h2>{t.vehicle.packagesTitle}</h2>
          </div>
          {services.length === 0 && <p className="muted-text">{t.vehicle.noPackages}</p>}
          <div className="card">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedService(s);
                  setBookingSuccess(false);
                }}
                className={`package-btn${selectedService?.id === s.id ? " package-btn--selected" : ""}`}
              >
                <div>
                  <p>
                    <strong>{s.name}</strong>
                  </p>
                  {s.description && <p className="small-text muted-text">{s.description}</p>}
                </div>
                <span className="mono">
                  <strong>{formatPrice(s.price_cents)}</strong>{" "}
                  <span className="small-text muted-text">{t.vehicle.perDay}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="card booking-sidebar">
            <h2>{t.vehicle.bookTitle}</h2>

            {selectedService ? (
              <>
                <div className="grid-2 dashboard-section">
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
                  <p className="muted-text small-text">{t.vehicle.checkingDates}</p>
                ) : availability ? (
                  <div
                    className={`availability-badge ${
                      availability.available ? "availability-badge--ok" : "availability-badge--err"
                    }`}
                  >
                    {availability.available
                      ? t.vehicle.availableMsg
                      : availability.closed_days.length > 0
                      ? t.vehicle.closedMsg
                      : t.vehicle.unavailableMsg}
                  </div>
                ) : null}

                <div className="price-summary-row">
                  <div>
                    <p className="small-text muted-text">{t.vehicle.totalLabel}</p>
                    <p className="mono small-text faint-text">
                      {t.vehicle.daysLabel(days)} × {formatPrice(selectedService.price_cents)}
                    </p>
                  </div>
                  <span className="price-total">{formatPrice(totalPriceCents)}</span>
                </div>

                {bookedRanges.length > 0 && (
                  <div className="field">
                    <p className="eyebrow">{t.vehicle.bookedDatesTitle}</p>
                    <div className="pill-row">
                      {bookedRanges.slice(0, 5).map((r, idx) => (
                        <span key={idx} className="tag">
                          {formatShortDate(r.start)} – {formatShortDate(r.end)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {bookingError && <p className="error-text">{bookingError}</p>}
                {bookingSuccess && <p className="success-text">{t.vehicle.bookingSuccess}</p>}

                <button
                  type="button"
                  className="btn btn-plum btn-block"
                  disabled={checking || !availability?.available || booking}
                  onClick={handleBook}
                >
                  {booking
                    ? t.vehicle.bookingBtnBusy
                    : !user
                    ? t.vehicle.loginToBook
                    : t.vehicle.confirmBooking(formatPrice(totalPriceCents))}
                </button>

                {user?.role === "business_owner" && (
                  <p className="field-hint">{t.vehicle.ownerNotice}</p>
                )}
              </>
            ) : (
              <p className="muted-text">{t.vehicle.choosePackageFirst}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
