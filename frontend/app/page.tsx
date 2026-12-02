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
  const [maxPrice, setMaxPrice] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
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
    load("", "", "", "", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(cat: string, q: string, maxP: string, sDate: string, eDate: string) {
    setLoading(true);
    setError("");
    const parsedPrice = maxP.trim() ? parseFloat(maxP) : undefined;
    api
      .listBusinesses({
        category: cat || undefined,
        q: q.trim() || undefined,
        max_price_eur: parsedPrice,
        start_date: sDate || undefined,
        end_date: eDate || undefined,
      })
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
    load(key, searchQuery, maxPrice, startDate, endDate);
  }

  function handleReset() {
    setSelectedFilter("");
    setSearchQuery("");
    setMaxPrice("");
    setStartDate("");
    setEndDate("");
    load("", "", "", "", "");
  }

  const totalShots = Object.values(covers).reduce((n, imgs) => n + imgs.length, 0);
  const hasFilters = Boolean(selectedFilter || searchQuery || maxPrice || startDate || endDate);

  return (
    <div>
      <section className="hero-section">
        <div className="container-wide">
          <p className="eyebrow">{t.home.eyebrow}</p>
          <h1 className="hero-title">
            {t.home.headlineMain}{" "}
            <span className="hero-title-sub">{t.home.headlineSub}</span>
          </h1>
          <p className="hero-subtitle">{t.home.subtitle}</p>

          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              load(selectedFilter, searchQuery, maxPrice, startDate, endDate);
            }}
          >
            <div className="field">
              <label htmlFor="filter-q">{t.home.searchLabel}</label>
              <input
                id="filter-q"
                placeholder={t.home.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-price">{t.home.maxPriceLabel}</label>
              <input
                id="filter-price"
                type="number"
                min={0}
                step={1}
                placeholder={t.home.maxPricePlaceholder}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-start">{t.home.filterStartLabel}</label>
              <input
                id="filter-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate && val && endDate < val) setEndDate(val);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-end">{t.home.filterEndLabel}</label>
              <input
                id="filter-end"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="filter-actions">
              <button className="btn btn-plum" type="submit">
                {t.home.searchBtn}
              </button>
              {hasFilters && (
                <button className="btn btn-outline" type="button" onClick={handleReset}>
                  {t.home.clearBtn}
                </button>
              )}
            </div>
          </form>

          <div className="pill-row">
            {filters.map((f) => {
              const active = selectedFilter === f.key;
              return (
                <button
                  key={f.key || "all"}
                  type="button"
                  onClick={() => handleFilterClick(f.key)}
                  className={active ? "btn btn-plum btn-sm btn-pill" : "btn btn-outline btn-sm btn-pill"}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-wide page-section">
        <div className="section-header-row">
          <h2>{t.home.sectionTitle}</h2>
          <span className="mono small-text faint-text">
            {t.home.fleetCount(businesses.length, totalShots)}
          </span>
        </div>

        {loading && <p className="muted-text">{t.home.loading}</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && !error && businesses.length === 0 && (
          <div className="card card-empty">
            <p className="muted-text">
              {hasFilters ? t.home.emptyPrefix : t.home.emptyEmptyPrefix}
              <Link href="/dashboard" className="accent-link">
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
                  {b.category && <span className="eyebrow">{b.category}</span>}
                  <h3 className="cover-tile-title">{b.name}</h3>
                  {b.address && <p className="cover-tile-address">{b.address}</p>}
                  <span className="cover-tile-cta">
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
