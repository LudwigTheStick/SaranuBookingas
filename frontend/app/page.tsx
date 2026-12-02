"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, API_URL, Business, PortfolioImage } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function HomePage() {
  const { t } = useI18n();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [covers, setCovers] = useState<Record<string, PortfolioImage[]>>({});
  const [selectedFilter, setSelectedFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filters = [
    { key: "", label: t.home.filterAll },
    { key: "Automatas", label: t.home.filterAuto },
    { key: "Mechaninė", label: t.home.filterManual },
    { key: "stogo bagažin", label: t.home.filterRoofBox },
    { key: "vairuotoj", label: t.home.filterDriver },
  ];

  useEffect(() => {
    load("", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(cat: string, q: string) {
    setLoading(true);
    setError("");
    api
      .listBusinesses({ category: cat || undefined, q: q.trim() || undefined })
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
      .catch(() => setError(t.home.loadError))
      .finally(() => setLoading(false));
  }

  function handleFilterClick(key: string) {
    setSelectedFilter(key);
    load(key, searchQuery);
  }

  const totalShots = Object.values(covers).reduce((n, imgs) => n + imgs.length, 0);

  return (
    <div>
      {/* Hero */}
      <section
        style={{
          borderBottom: "1px solid var(--line-soft)",
          padding: "80px 0 56px",
          background:
            "radial-gradient(900px 420px at 78% -10%, rgba(215,162,76,0.10), transparent 70%)",
        }}
      >
        <div className="container-wide">
          <p className="eyebrow" style={{ marginBottom: 16 }}>
            {t.home.eyebrow}
          </p>
          <h1
            style={{
              fontSize: "clamp(2.3rem, 4.8vw, 3.85rem)",
              maxWidth: 920,
              lineHeight: 1.06,
              fontWeight: 600,
            }}
          >
            {t.home.headlineMain}{" "}
            <span style={{ color: "var(--ink-soft)" }}>{t.home.headlineSub}</span>
          </h1>
          <p
            style={{
              marginTop: 20,
              maxWidth: 590,
              color: "var(--ink-soft)",
              fontSize: "1.05rem",
            }}
          >
            {t.home.subtitle}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(selectedFilter, searchQuery);
            }}
            style={{ display: "flex", gap: 8, marginTop: 32, maxWidth: 560 }}
          >
            <input
              placeholder={t.home.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
              {t.home.searchBtn}
            </button>
          </form>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
            {filters.map((f) => {
              const active = selectedFilter === f.key;
              return (
                <button
                  key={f.key || "all"}
                  type="button"
                  onClick={() => handleFilterClick(f.key)}
                  className={active ? "btn btn-plum btn-sm" : "btn btn-outline btn-sm"}
                  style={{ borderRadius: 999 }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Fleet grid */}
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
          <h2 style={{ fontSize: "1.4rem" }}>{t.home.sectionTitle}</h2>
          <span className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-faint)" }}>
            {t.home.fleetCount(businesses.length, totalShots)}
          </span>
        </div>

        {loading && <p style={{ color: "var(--ink-soft)" }}>{t.home.loading}</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && !error && businesses.length === 0 && (
          <div className="card" style={{ padding: 40, textAlign: "center" }}>
            <p style={{ color: "var(--ink-soft)" }}>
              {selectedFilter || searchQuery ? t.home.emptyPrefix : t.home.emptyEmptyPrefix}
              <Link href="/dashboard" style={{ color: "var(--accent)", fontWeight: 600 }}>
                {t.home.emptyAction}
              </Link>
              .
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
                  <span className="cover-tile-empty">{t.home.photosComingSoon}</span>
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
                    {imgs.length > 0 ? t.home.photoCount(imgs.length) : ""}
                    {t.home.viewAndBook}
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
