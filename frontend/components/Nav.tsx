"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";

export default function Nav() {
  const { user, logout, loading } = useAuth();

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
          Fra
          <span style={{ color: "var(--accent)" }}>mi</span>
        </Link>

        <nav style={{ display: "flex", alignItems: "center", gap: 24, fontSize: "0.9rem" }}>
          <Link href="/" style={{ textDecoration: "none", color: "var(--ink-soft)" }}>
            Browse
          </Link>

          {!loading && user && (
            <>
              <Link
                href="/account/bookings"
                style={{ textDecoration: "none", color: "var(--ink-soft)" }}
              >
                My bookings
              </Link>
              {user.role === "business_owner" && (
                <Link
                  href="/dashboard"
                  style={{ textDecoration: "none", color: "var(--ink-soft)" }}
                >
                  Studio
                </Link>
              )}
              <span
                className="mono"
                style={{ fontSize: "0.78rem", color: "var(--ink-faint)" }}
              >
                {user.full_name}
              </span>
              <button className="btn btn-outline btn-sm" onClick={logout}>
                Log out
              </button>
            </>
          )}

          {!loading && !user && (
            <>
              <Link href="/login" style={{ textDecoration: "none", color: "var(--ink-soft)" }}>
                Log in
              </Link>
              <Link
                href="/register"
                className="btn btn-plum btn-sm"
                style={{ textDecoration: "none" }}
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
