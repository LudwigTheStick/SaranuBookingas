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
    <div className="container-narrow">
      <p className="eyebrow">{t.auth.newHere}</p>
      <div className="section-header-row">
        <h1>{t.auth.registerTitle}</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="field" role="group" aria-label={t.auth.roleLabel}>
          <span className="eyebrow">{t.auth.roleLabel}</span>
          <div className="grid-2">
            <button
              type="button"
              onClick={() => setRole("customer")}
              className={role === "customer" ? "btn btn-plum" : "btn btn-outline"}
            >
              {t.auth.roleCustomer}
            </button>
            <button
              type="button"
              onClick={() => setRole("business_owner")}
              className={role === "business_owner" ? "btn btn-plum" : "btn btn-outline"}
            >
              {t.auth.roleOwner}
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="fullName">{t.auth.fullName}</label>
          <input
            id="fullName"
            required
            minLength={2}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="email">{t.auth.email}</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t.auth.password}</label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span className="field-hint">{t.auth.passwordHint}</span>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum btn-block" type="submit" disabled={submitting}>
          {submitting ? t.auth.creatingAccount : t.auth.signUpBtn}
        </button>
      </form>

      <p className="dashboard-section small-text muted-text">
        {t.auth.hasAccount}{" "}
        <Link href="/login" className="accent-link">
          {t.auth.loginLink}
        </Link>
      </p>
    </div>
  );
}
