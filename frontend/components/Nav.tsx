"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export default function Nav() {
  const { user, logout, loading } = useAuth();
  const { lang, setLang, t } = useI18n();
  const pathname = usePathname();

  return (
    <header className="site-header no-print">
      <div className="container-wide site-header-inner">
        <Link href="/" className="brand-logo">
          Sharan<span className="brand-accent">Rent</span>
        </Link>

        <nav className="site-nav" aria-label="Primary navigation">
          <Link
            href="/"
            className={`nav-link${pathname === "/" ? " nav-link--active" : ""}`}
          >
            {t.nav.browse}
          </Link>

          {!loading && user && (
            <>
              <Link
                href="/account/bookings"
                className={`nav-link${pathname === "/account/bookings" ? " nav-link--active" : ""}`}
              >
                {t.nav.myBookings}
              </Link>
              {user.role === "business_owner" && (
                <>
                  <Link
                    href="/dashboard"
                    className={`nav-link${pathname === "/dashboard" ? " nav-link--active" : ""}`}
                  >
                    {t.nav.dashboard}
                  </Link>
                  <Link
                    href="/dashboard/report"
                    className={`nav-link${pathname === "/dashboard/report" ? " nav-link--active" : ""}`}
                  >
                    {t.nav.report}
                  </Link>
                </>
              )}
              <span className="nav-user">{user.full_name}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={logout}>
                {t.nav.logout}
              </button>
            </>
          )}

          {!loading && !user && (
            <>
              <Link
                href="/login"
                className={`nav-link${pathname === "/login" ? " nav-link--active" : ""}`}
              >
                {t.nav.login}
              </Link>
              <Link href="/register" className="btn btn-plum btn-sm">
                {t.nav.signup}
              </Link>
            </>
          )}

          <div role="group" aria-label="Language" className="lang-switch">
            {(["lt", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`lang-btn${lang === code ? " lang-btn--active" : ""}`}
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
