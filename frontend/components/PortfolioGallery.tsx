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
            type="button"
            className="gallery-thumb-btn"
            onClick={() => setActiveIndex(i)}
          >
            <img
              src={`${API_URL}${img.image_path}`}
              alt={img.caption || t.vehicle.photoAlt}
              loading="lazy"
              className="gallery-thumb-img"
            />
          </button>
        ))}
      </div>

      {active && (
        <div onClick={close} className="lightbox-backdrop">
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                step(-1);
              }}
              aria-label={t.vehicle.prev}
              className="lightbox-arrow lightbox-arrow--left"
            >
              ‹
            </button>
          )}

          <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
            <img
              src={`${API_URL}${active.image_path}`}
              alt={active.caption || t.vehicle.photoAlt}
              className="lightbox-image"
            />
            <div className="lightbox-caption">
              <span>
                {activeIndex! + 1} / {images.length}
              </span>
              {active.caption && (
                <>
                  <span>·</span>
                  <span>{active.caption}</span>
                </>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                step(1);
              }}
              aria-label={t.vehicle.next}
              className="lightbox-arrow lightbox-arrow--right"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
