"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiError, Business, PortfolioImage, Service, Slot } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import SlotPicker from "@/components/SlotPicker";
import PortfolioGallery from "@/components/PortfolioGallery";

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function BusinessDetailPage() {
  const params = useParams();
  const businessId = params.id as string;
  const router = useRouter();
  const { token, user } = useAuth();

  const [business, setBusiness] = useState<Business | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioImage[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getBusiness(businessId), api.listServices(businessId), api.listPortfolio(businessId)])
      .then(([b, s, p]) => {
        setBusiness(b);
        setServices(s);
        setPortfolio(p);
        if (s.length > 0) setSelectedService(s[0]);
      })
      .finally(() => setLoading(false));
  }, [businessId]);

  useEffect(() => {
    if (!selectedService) return;
    setSlotsLoading(true);
    setSelectedSlot(null);
    setBookingSuccess(false);
    api
      .getAvailability(businessId, selectedService.id, date)
      .then(setSlots)
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [businessId, selectedService, date]);

  async function handleBook() {
    if (!selectedService || !selectedSlot) return;
    if (!token) {
      router.push("/login");
      return;
    }
    setBooking(true);
    setBookingError("");
    try {
      await api.createBooking(
        { business_id: businessId, service_id: selectedService.id, start_time: selectedSlot },
        token
      );
      setBookingSuccess(true);
      setSlots((prev) => prev.filter((s) => s.start !== selectedSlot));
      setSelectedSlot(null);
    } catch (err) {
      setBookingError(
        err instanceof ApiError ? err.message : "Couldn't complete the booking. Try another slot."
      );
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>Loading…</p>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p>Business not found.</p>
      </div>
    );
  }

  return (
    <div className="container-wide" style={{ padding: "48px 24px 110px" }}>
      <div style={{ marginBottom: 32, maxWidth: 720 }}>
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
          <p style={{ marginTop: 16, maxWidth: 620, color: "var(--ink-soft)", fontSize: "1.02rem" }}>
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
            <h2 style={{ fontSize: "1.25rem" }}>Portfolio</h2>
            <span className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-faint)" }}>
              {portfolio.length} frames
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
            NO PORTFOLIO PHOTOS YET
          </span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 40 }}>
        <div>
          <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>Services</h2>
          {services.length === 0 && (
            <p style={{ color: "var(--ink-soft)" }}>This business hasn&apos;t listed any services yet.</p>
          )}
          <div className="card">
            {services.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setSelectedService(s)}
                style={{
                  display: "flex",
                  width: "100%",
                  justifyContent: "space-between",
                  alignItems: "center",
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
                    <p style={{ fontSize: "0.85rem", color: "var(--ink-soft)", marginTop: 4, maxWidth: 440 }}>
                      {s.description}
                    </p>
                  )}
                  <p className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", marginTop: 4 }}>
                    {s.duration_minutes} min
                  </p>
                </div>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {formatPrice(s.price_cents)}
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
            <h2 style={{ fontSize: "1.05rem", marginBottom: 16 }}>Book an appointment</h2>

            {selectedService ? (
              <>
                <div className="field">
                  <label htmlFor="date">Date</label>
                  <input
                    id="date"
                    type="date"
                    value={date}
                    min={todayISO()}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>

                <p className="eyebrow" style={{ marginBottom: 10 }}>
                  Open times for {selectedService.name}
                </p>

                {slotsLoading ? (
                  <p style={{ color: "var(--ink-soft)", fontSize: "0.9rem" }}>Checking the calendar…</p>
                ) : (
                  <div style={{ maxHeight: 320, overflowY: "auto" }}>
                    <SlotPicker slots={slots} selected={selectedSlot} onSelect={setSelectedSlot} />
                  </div>
                )}

                {bookingError && <p className="error-text" style={{ marginTop: 16 }}>{bookingError}</p>}
                {bookingSuccess && (
                  <p style={{ color: "var(--moss)", fontWeight: 600, fontSize: "0.9rem", marginTop: 16 }}>
                    Booked. Confirmation saved to your account.
                  </p>
                )}

                <button
                  className="btn btn-plum btn-block"
                  style={{ marginTop: 20 }}
                  disabled={!selectedSlot || booking}
                  onClick={handleBook}
                >
                  {booking
                    ? "Booking…"
                    : !token
                    ? "Log in to book"
                    : selectedSlot
                    ? `Confirm ${formatPrice(selectedService.price_cents)}`
                    : "Select a time"}
                </button>

                {user?.role === "business_owner" && (
                  <p style={{ fontSize: "0.78rem", color: "var(--ink-soft)", marginTop: 12 }}>
                    Signed in as a business account — bookings are made under customer accounts.
                  </p>
                )}
              </>
            ) : (
              <p style={{ color: "var(--ink-soft)" }}>Choose a service to see open times.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
