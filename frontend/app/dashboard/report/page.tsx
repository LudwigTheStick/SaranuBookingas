"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, ReportSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function FleetReportPage() {
  const { user, loading: authLoading } = useAuth();
  const { lang, t } = useI18n();
  const router = useRouter();

  const [report, setReport] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (user.role !== "business_owner") {
      router.push("/");
      return;
    }
    api
      .getFleetReport()
      .then(setReport)
      .catch((err) => setError(err instanceof ApiError ? err.message : t.dashboard.createCarError))
      .finally(() => setLoading(false));
  }, [user, authLoading, router, t.dashboard.createCarError]);

  function formatDateTime(iso: string) {
    return new Date(iso).toLocaleString(lang === "lt" ? "lt-LT" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatShortDate(iso: string) {
    return new Date(iso).toLocaleDateString(lang === "lt" ? "lt-LT" : "en-GB", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }

  if (authLoading || loading) {
    return (
      <div className="container loading-box">
        <p className="muted-text">{t.dashboard.loading}</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="report-shell">
        <p className="error-text">{error || t.dashboard.createCarError}</p>
      </div>
    );
  }

  return (
    <div className="report-shell">
      <div className="dashboard-top-row">
        <div>
          <Link href="/dashboard" className="mono small-text muted-text nav-link no-print">
            {t.report.backToDashboard}
          </Link>
          <p className="eyebrow">{t.report.eyebrow}</p>
          <h1>{t.report.title}</h1>
          <p className="mono small-text faint-text">
            {t.report.generatedAt} {formatDateTime(report.generated_at)}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-plum no-print"
          onClick={() => window.print()}
        >
          {t.report.printBtn}
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <p className="eyebrow">{t.report.kpiVehicles}</p>
          <p className="kpi-value">{report.total_vehicles}</p>
        </div>
        <div className="kpi-card">
          <p className="eyebrow">{t.report.kpiConfirmed}</p>
          <p className="kpi-value">{report.confirmed_bookings}</p>
        </div>
        <div className="kpi-card">
          <p className="eyebrow">{t.report.kpiDays}</p>
          <p className="kpi-value">{report.total_booked_days}</p>
        </div>
        <div className="kpi-card">
          <p className="eyebrow">{t.report.kpiAvgRate}</p>
          <p className="kpi-value">{formatPrice(report.avg_daily_rate_cents)}</p>
        </div>
        <div className="kpi-card">
          <p className="eyebrow">{t.report.kpiRevenue}</p>
          <p className="kpi-value">{formatPrice(report.total_revenue_cents)}</p>
        </div>
      </div>

      <div className="section-header-row">
        <h2>{t.report.vehiclesTableTitle}</h2>
      </div>
      <div className="table-scroll">
        <table className="report-table">
          <thead>
            <tr>
              <th>{t.report.colVehicle}</th>
              <th>{t.report.colLocation}</th>
              <th>{t.report.colMinRate}</th>
              <th>{t.report.colBookings}</th>
              <th>{t.report.colDays}</th>
              <th>{t.report.colRevenue}</th>
            </tr>
          </thead>
          <tbody>
            {report.vehicles.map((v) => (
              <tr key={v.id}>
                <td>
                  <strong>{v.name}</strong>
                </td>
                <td>{v.address || "—"}</td>
                <td className="mono">
                  {v.min_daily_rate_cents !== null ? formatPrice(v.min_daily_rate_cents) : "—"}
                </td>
                <td className="mono">
                  {v.confirmed_bookings_count} / {v.bookings_count}
                </td>
                <td className="mono">{v.booked_days}</td>
                <td className="mono">{formatPrice(v.revenue_cents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>{t.report.totalRow}</td>
              <td className="mono">
                {report.confirmed_bookings} / {report.total_bookings}
              </td>
              <td className="mono">{report.total_booked_days}</td>
              <td className="mono">{formatPrice(report.total_revenue_cents)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="section-header-row">
        <h2>{t.report.bookingsTableTitle}</h2>
      </div>
      <div className="table-scroll">
        <table className="report-table">
          <thead>
            <tr>
              <th>{t.report.colVehicle}</th>
              <th>{t.report.colPackage}</th>
              <th>{t.report.colCustomer}</th>
              <th>{t.report.colPeriod}</th>
              <th>{t.report.colDays}</th>
              <th>{t.report.colStatus}</th>
              <th>{t.report.colTotal}</th>
            </tr>
          </thead>
          <tbody>
            {report.bookings.length === 0 ? (
              <tr>
                <td colSpan={7} className="muted-text">
                  {t.report.noBookings}
                </td>
              </tr>
            ) : (
              report.bookings.map((b) => {
                const statusText =
                  t.bookings.statuses[b.status as keyof typeof t.bookings.statuses] || b.status;
                return (
                  <tr key={b.id}>
                    <td>{b.vehicle_name}</td>
                    <td>{b.package_name}</td>
                    <td>{b.customer_name}</td>
                    <td className="mono">
                      {formatShortDate(b.start_time)} – {formatShortDate(b.end_time)}
                    </td>
                    <td className="mono">{b.days}</td>
                    <td>{statusText}</td>
                    <td className="mono">{formatPrice(b.total_price_cents)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
