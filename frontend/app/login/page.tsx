"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 400, padding: "72px 24px" }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {t.auth.welcomeBack}
      </p>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 32 }}>{t.auth.loginTitle}</h1>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="email">{t.auth.email}</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">{t.auth.password}</label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum btn-block" type="submit" disabled={submitting}>
          {submitting ? t.auth.loggingIn : t.auth.loginBtn}
        </button>
      </form>

      <p style={{ marginTop: 24, fontSize: "0.9rem", color: "var(--ink-soft)" }}>
        {t.auth.noAccount}{" "}
        <Link href="/register" style={{ color: "var(--plum)", fontWeight: 600 }}>
          {t.auth.signUpLink}
        </Link>
      </p>
    </div>
  );
}
