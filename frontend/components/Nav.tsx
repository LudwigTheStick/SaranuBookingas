"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export default function Nav() {
  const { user, logout, loading } = useAuth();
  const { lang, setLang, t } = useI18n();

  return (
    <header
      style={{
        borderBottom: "1px solid var(--line-soft)",
        background: "rgba(12,12,14,0.72)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        position: "sticky",
        top: 0,
        zIndex: 20,
      }}
    >
      <div
        className="container-wide"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 68,
          gap: 16,
        }}
      >
        <Link
          href="/"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "1.35rem",
            fontWeight: 700,
            textDecoration: "none",
            letterSpacing: "-0.02em",
          }}
        >
          Sharan
          <span style={{ color: "var(--accent)" }}>Rent</span>
        </Link>

        <nav style={{ display: "flex", alignItems: "center", gap: 20, fontSize: "0.9rem", flexWrap: "wrap" }}>
          <Link href="/" style={{ textDecoration: "none", color: "var(--ink-soft)" }}>
            {t.nav.browse}
          </Link>

          {!loading && user && (
            <>
              <Link
                href="/account/bookings"
                style={{ textDecoration: "none", color: "var(--ink-soft)" }}
              >
                {t.nav.myBookings}
              </Link>
              {user.role === "business_owner" && (
                <Link
                  href="/dashboard"
                  style={{ textDecoration: "none", color: "var(--ink-soft)" }}
                >
                  {t.nav.dashboard}
                </Link>
              )}
              <span
                className="mono"
                style={{ fontSize: "0.78rem", color: "var(--ink-faint)" }}
              >
                {user.full_name}
              </span>
              <button className="btn btn-outline btn-sm" onClick={logout}>
                {t.nav.logout}
              </button>
            </>
          )}

          {!loading && !user && (
            <>
              <Link href="/login" style={{ textDecoration: "none", color: "var(--ink-soft)" }}>
                {t.nav.login}
              </Link>
              <Link
                href="/register"
                className="btn btn-plum btn-sm"
                style={{ textDecoration: "none" }}
              >
                {t.nav.signup}
              </Link>
            </>
          )}

          <div
            role="group"
            aria-label="Language"
            style={{
              display: "inline-flex",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius)",
              overflow: "hidden",
              background: "var(--canvas-2)",
            }}
          >
            {(["lt", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className="mono"
                style={{
                  border: "none",
                  padding: "5px 9px",
                  fontSize: "0.72rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  background: lang === code ? "var(--accent)" : "transparent",
                  color: lang === code ? "#17130a" : "var(--ink-soft)",
                  fontWeight: lang === code ? 700 : 500,
                }}
              >
                {code}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
