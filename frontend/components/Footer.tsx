"use client";

import { useI18n } from "@/lib/i18n";

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="site-footer no-print">
      <div className="container-wide site-footer-inner">
        <div className="footer-meta">
          <p>
            <strong className="brand-logo">
              Sharan<span className="brand-accent">Rent</span>
            </strong>{" "}
            — {t.footer.brandDesc}
          </p>
          <p className="small-text faint-text">{t.footer.cookieNote}</p>
        </div>

        <div className="footer-links">
          <p>
            {t.footer.authorsLabel} <span>{t.footer.authorsValue}</span>
          </p>
          <p>
            {t.footer.emailLabel}{" "}
            <a className="footer-email" href={`mailto:${t.footer.emailValue}`}>
              {t.footer.emailValue}
            </a>
          </p>
          <p className="mono small-text faint-text">{t.footer.year}</p>
        </div>
      </div>
    </footer>
  );
}
