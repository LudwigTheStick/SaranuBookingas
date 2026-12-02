"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { ApiError, Role } from "@/lib/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(email, password, fullName, role);
      router.push(role === "business_owner" ? "/dashboard" : "/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 440, padding: "72px 24px" }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {t.auth.newHere}
      </p>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 32 }}>{t.auth.registerTitle}</h1>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>{t.auth.roleLabel}</label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => setRole("customer")}
              className={role === "customer" ? "btn btn-plum" : "btn btn-outline"}
              style={{ flex: 1 }}
            >
              {t.auth.roleCustomer}
            </button>
            <button
              type="button"
              onClick={() => setRole("business_owner")}
              className={role === "business_owner" ? "btn btn-plum" : "btn btn-outline"}
              style={{ flex: 1 }}
            >
              {t.auth.roleOwner}
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="fullName">{t.auth.fullName}</label>
          <input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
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
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum btn-block" type="submit" disabled={submitting}>
          {submitting ? t.auth.creatingAccount : t.auth.signUpBtn}
        </button>
      </form>

      <p style={{ marginTop: 24, fontSize: "0.9rem", color: "var(--ink-soft)" }}>
        {t.auth.hasAccount}{" "}
        <Link href="/login" style={{ color: "var(--plum)", fontWeight: 600 }}>
          {t.auth.loginLink}
        </Link>
      </p>
    </div>
  );
}
