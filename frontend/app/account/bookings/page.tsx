"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function MyBookingsPage() {
  const { user, loading: authLoading } = useAuth();
  const { lang, t } = useI18n();
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    api
      .myBookings()
      .then((data) => setBookings(data.sort((a, b) => a.start_time.localeCompare(b.start_time))))
      .catch((err) => setError(err instanceof ApiError ? err.message : t.auth.genericError))
      .finally(() => setLoading(false));
  }, [user, authLoading, router, t.auth.genericError]);

  async function handleCancel(id: string) {
    if (!window.confirm(t.bookings.confirmCancel)) return;
    setCancellingId(id);
    setError("");
    try {
      const updated = await api.cancelBooking(id);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.bookings.cancelError);
    } finally {
      setCancellingId(null);
    }
  }

  function formatDateTime(iso: string) {
    return new Date(iso).toLocaleString(lang === "lt" ? "lt-LT" : "en-GB", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (authLoading || loading) {
    return (
      <div className="container loading-box">
        <p className="muted-text">{t.bookings.loading}</p>
      </div>
    );
  }

  return (
    <div className="container-bookings">
      <p className="eyebrow">{user?.full_name}</p>
      <div className="section-header-row">
        <h1>{t.bookings.title}</h1>
      </div>

      {error && <p className="error-text">{error}</p>}

      {bookings.length === 0 ? (
        <div className="card card-empty">
          <p className="muted-text">{t.bookings.empty}</p>
        </div>
      ) : (
        <div className="card">
          {bookings.map((b) => {
            const statusText =
              t.bookings.statuses[b.status as keyof typeof t.bookings.statuses] || b.status;
            return (
              <div key={b.id} className="list-row">
                <div>
                  {b.business_name && (
                    <p>
                      <strong>{b.business_name}</strong>
                    </p>
                  )}
                  {b.service_name && <p className="small-text muted-text">{b.service_name}</p>}
                  <p className="mono small-text">
                    {t.bookings.pickup}: {formatDateTime(b.start_time)} → {t.bookings.returnAt}:{" "}
                    {formatDateTime(b.end_time)}
                  </p>
                  <div className="pill-row">
                    <span className={`status-badge status-${b.status}`}>{statusText}</span>
                    {typeof b.total_price_cents === "number" && (
                      <span className="mono small-text brand-accent">
                        <strong>{formatPrice(b.total_price_cents)}</strong>
                      </span>
                    )}
                  </div>
                </div>
                {b.status === "confirmed" && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleCancel(b.id)}
                    disabled={cancellingId === b.id}
                  >
                    {cancellingId === b.id ? t.bookings.cancelling : t.bookings.cancel}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
