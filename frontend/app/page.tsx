"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, API_URL, Business, PortfolioImage } from "@/lib/api";

export default function HomePage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [covers, setCovers] = useState<Record<string, PortfolioImage[]>>({});
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(cat?: string) {
    setLoading(true);
    setError("");
    api
      .listBusinesses(cat || undefined)
      .then(async (list) => {
        setBusinesses(list);
        const entries = await Promise.all(
          list.map(async (b) => {
            try {
              return [b.id, await api.listPortfolio(b.id)] as const;
            } catch {
              return [b.id, [] as PortfolioImage[]] as const;
            }
          })
        );
        setCovers(Object.fromEntries(entries));
      })
      .catch(() => setError("Couldn't load photographers. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  const totalShots = Object.values(covers).reduce((n, imgs) => n + imgs.length, 0);

  return (
    <div>
      {/* Hero */}
      <section
        style={{
          borderBottom: "1px solid var(--line-soft)",
          padding: "88px 0 64px",
          background:
            "radial-gradient(900px 420px at 78% -10%, rgba(215,162,76,0.10), transparent 70%)",
        }}
      >
        <div className="container-wide">
          <p className="eyebrow" style={{ marginBottom: 16 }}>
            No. 001 — the appointment ledger
          </p>
          <h1
            style={{
              fontSize: "clamp(2.4rem, 5vw, 4rem)",
              maxWidth: 900,
              lineHeight: 1.05,
              fontWeight: 600,
            }}
          >
            See the work first.{" "}
            <span style={{ color: "var(--ink-soft)" }}>
              Then book the photographer behind it.
            </span>
          </h1>
          <p
            style={{
              marginTop: 20,
              maxWidth: 560,
              color: "var(--ink-soft)",
              fontSize: "1.05rem",
            }}
          >
            Browse portfolios from local photographers, see real open slots, and
            reserve a session on the spot. No calls, no waiting for a callback.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(category);
            }}
            style={{ display: "flex", gap: 8, marginTop: 36, maxWidth: 520 }}
          >
            <input
              placeholder="Filter by specialty — portraits, weddings, events…"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                flex: 1,
                border: "1px solid var(--line)",
                background: "var(--canvas-2)",
                color: "var(--ink)",
                padding: "13px 16px",
                borderRadius: "var(--radius)",
              }}
            />
            <button className="btn btn-plum" type="submit">
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Portfolio wall */}
      <section className="container-wide" style={{ padding: "56px 0 110px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginBottom: 28,
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ fontSize: "1.4rem" }}>Photographers</h2>
          <span className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-faint)" }}>
            {businesses.length} studios · {totalShots} frames on show
          </span>
        </div>

        {loading && <p style={{ color: "var(--ink-soft)" }}>Loading portfolios…</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && !error && businesses.length === 0 && (
          <div className="card" style={{ padding: 40, textAlign: "center" }}>
            <p style={{ color: "var(--ink-soft)" }}>
              No photographers listed yet. If you shoot,{" "}
              <Link href="/register" style={{ color: "var(--accent)", fontWeight: 600 }}>
                set up a studio
              </Link>{" "}
              and be the first.
            </p>
          </div>
        )}

        <div className="showcase-grid">
          {businesses.map((b, i) => {
            const imgs = covers[b.id] || [];
            const cover = imgs[0];
            return (
              <Link
                key={b.id}
                href={`/businesses/${b.id}`}
                className={`cover-tile fade-in${cover ? "" : " cover-tile--empty"}`}
                style={{ animationDelay: `${Math.min(i * 40, 400)}ms` }}
              >
                {cover ? (
                  <img
                    src={`${API_URL}${cover.image_path}`}
                    alt={cover.caption || b.name}
                    loading="lazy"
                  />
                ) : (
                  <span className="cover-tile-empty">◇ Portfolio coming soon</span>
                )}
                <div className="cover-tile-body">
                  {b.category && (
                    <span
                      className="eyebrow"
                      style={{ color: "var(--accent)", display: "block", marginBottom: 6 }}
                    >
                      {b.category}
                    </span>
                  )}
                  <h3 style={{ fontSize: "1.3rem", lineHeight: 1.15 }}>{b.name}</h3>
                  {b.address && (
                    <p
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--ink-soft)",
                        marginTop: 4,
                      }}
                    >
                      {b.address}
                    </p>
                  )}
                  <span
                    className="mono"
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--ink-soft)",
                      marginTop: 12,
                      display: "inline-block",
                      letterSpacing: "0.08em",
                    }}
                  >
                    {imgs.length > 0 ? `${imgs.length} photos · ` : ""}View & book →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
