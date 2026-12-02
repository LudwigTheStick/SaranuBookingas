"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

const statusColor: Record<string, string> = {
  confirmed: "var(--moss)",
  pending: "var(--brass)",
  cancelled: "var(--ink-soft)",
  completed: "var(--ink-soft)",
  no_show: "var(--danger)",
};

export default function MyBookingsPage() {
  const { token, user, loading: authLoading } = useAuth();
  const { lang, t } = useI18n();
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      router.push("/login");
      return;
    }
    api
      .myBookings(token)
      .then((data) => setBookings(data.sort((a, b) => a.start_time.localeCompare(b.start_time))))
      .finally(() => setLoading(false));
  }, [token, authLoading, router]);

  async function handleCancel(id: string) {
    if (!token) return;
    setCancellingId(id);
    try {
      const updated = await api.cancelBooking(id, token);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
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
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>{t.bookings.loading}</p>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "56px 24px 96px", maxWidth: 760 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {user?.full_name}
      </p>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 32 }}>{t.bookings.title}</h1>

      {bookings.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--ink-soft)" }}>{t.bookings.empty}</p>
        </div>
      ) : (
        <div className="card">
          {bookings.map((b, i) => {
            const statusText =
              t.bookings.statuses[b.status as keyof typeof t.bookings.statuses] || b.status;
            return (
              <div
                key={b.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  padding: "18px 20px",
                  borderBottom: i < bookings.length - 1 ? "1px solid var(--line)" : "none",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  {b.business_name && (
                    <p style={{ fontWeight: 600, fontSize: "1.05rem", marginBottom: 4 }}>
                      {b.business_name}
                    </p>
                  )}
                  {b.service_name && (
                    <p style={{ fontSize: "0.86rem", color: "var(--ink-soft)", marginBottom: 6 }}>
                      {b.service_name}
                    </p>
                  )}
                  <p className="mono" style={{ fontSize: "0.84rem", fontWeight: 500 }}>
                    {t.bookings.pickup}: {formatDateTime(b.start_time)} → {t.bookings.returnAt}:{" "}
                    {formatDateTime(b.end_time)}
                  </p>
                  <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 6 }}>
                    <span
                      style={{
                        fontSize: "0.78rem",
                        color: statusColor[b.status] || "var(--ink-soft)",
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {statusText}
                    </span>
                    {typeof b.total_price_cents === "number" && (
                      <span className="mono" style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 600 }}>
                        {formatPrice(b.total_price_cents)}
                      </span>
                    )}
                  </div>
                </div>
                {b.status === "confirmed" && (
                  <button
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
