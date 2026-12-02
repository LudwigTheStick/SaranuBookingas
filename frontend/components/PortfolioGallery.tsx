"use client";

import { useCallback, useEffect, useState } from "react";
import { API_URL, PortfolioImage } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function PortfolioGallery({ images }: { images: PortfolioImage[] }) {
  const { t } = useI18n();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const close = useCallback(() => setActiveIndex(null), []);
  const step = useCallback(
    (dir: number) =>
      setActiveIndex((i) => {
        if (i === null) return i;
        return (i + dir + images.length) % images.length;
      }),
    [images.length]
  );

  useEffect(() => {
    if (activeIndex === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, close, step]);

  if (images.length === 0) return null;

  const active = activeIndex === null ? null : images[activeIndex];

  return (
    <>
      <div className="portfolio-wall">
        {images.map((img, i) => (
          <button
            key={img.id}
            onClick={() => setActiveIndex(i)}
            style={{
              display: "block",
              width: "100%",
              padding: 0,
              border: "1px solid var(--line)",
              borderRadius: "var(--radius-lg)",
              overflow: "hidden",
              cursor: "zoom-in",
              background: "var(--canvas-2)",
              lineHeight: 0,
            }}
          >
            <img
              src={`${API_URL}${img.image_path}`}
              alt={img.caption || t.vehicle.photoAlt}
              loading="lazy"
              style={{
                width: "100%",
                height: "auto",
                display: "block",
                filter: "saturate(0.95) brightness(0.9)",
                transition: "filter 0.3s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.filter = "saturate(1) brightness(1)")}
              onMouseLeave={(e) =>
                (e.currentTarget.style.filter = "saturate(0.95) brightness(0.9)")
              }
            />
          </button>
        ))}
      </div>

      {active && (
        <div
          onClick={close}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(4,4,6,0.94)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            zIndex: 50,
            cursor: "zoom-out",
          }}
        >
          {images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                step(-1);
              }}
              aria-label={t.vehicle.prev}
              style={lightboxArrow("left")}
            >
              ‹
            </button>
          )}

          <div
            style={{ maxWidth: "92vw", maxHeight: "92vh", textAlign: "center" }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={`${API_URL}${active.image_path}`}
              alt={active.caption || t.vehicle.photoAlt}
              style={{
                maxWidth: "100%",
                maxHeight: "82vh",
                borderRadius: "var(--radius-lg)",
                boxShadow: "var(--shadow-lg)",
              }}
            />
            <div
              className="mono"
              style={{
                color: "var(--ink-soft)",
                marginTop: 14,
                fontSize: "0.8rem",
                display: "flex",
                gap: 12,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <span>
                {activeIndex! + 1} / {images.length}
              </span>
              {active.caption && (
                <>
                  <span style={{ color: "var(--line)" }}>·</span>
                  <span>{active.caption}</span>
                </>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                step(1);
              }}
              aria-label={t.vehicle.next}
              style={lightboxArrow("right")}
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}

function lightboxArrow(side: "left" | "right"): React.CSSProperties {
  return {
    position: "absolute",
    [side]: 16,
    top: "50%",
    transform: "translateY(-50%)",
    width: 48,
    height: 48,
    borderRadius: "50%",
    border: "1px solid var(--line)",
    background: "rgba(20,20,24,0.7)",
    color: "var(--ink)",
    fontSize: "1.6rem",
    lineHeight: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  };
}
