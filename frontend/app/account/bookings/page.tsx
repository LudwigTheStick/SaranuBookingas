"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

  if (authLoading || loading) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>Loading…</p>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "56px 24px 96px", maxWidth: 720 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {user?.full_name}
      </p>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 32 }}>My bookings</h1>

      {bookings.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--ink-soft)" }}>No bookings yet. Go find something to book.</p>
        </div>
      ) : (
        <div className="card">
          {bookings.map((b, i) => (
            <div
              key={b.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "18px 20px",
                borderBottom: i < bookings.length - 1 ? "1px solid var(--line)" : "none",
              }}
            >
              <div>
                <p className="mono" style={{ fontWeight: 600 }}>
                  {formatDateTime(b.start_time)}
                </p>
                <p style={{ fontSize: "0.82rem", color: statusColor[b.status] || "var(--ink-soft)", marginTop: 4, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  {b.status}
                </p>
              </div>
              {b.status === "confirmed" && (
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => handleCancel(b.id)}
                  disabled={cancellingId === b.id}
                >
                  {cancellingId === b.id ? "Cancelling…" : "Cancel"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
