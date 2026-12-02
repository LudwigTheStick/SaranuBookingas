"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  ApiError,
  API_URL,
  Booking,
  Business,
  PortfolioImage,
  Service,
  WorkingHours,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function DashboardPage() {
  const { token, user, loading: authLoading } = useAuth();
  const { lang, t } = useI18n();
  const router = useRouter();

  const [cars, setCars] = useState<Business[]>([]);
  const [selectedCarId, setSelectedCarId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<WorkingHours[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioImage[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!token || !user) {
      router.push("/login");
      return;
    }
    if (user.role !== "business_owner") {
      router.push("/");
      return;
    }
    api
      .listBusinesses()
      .then((all) => {
        const mine = all.filter((b) => b.owner_id === user.id);
        setCars(mine);
        if (mine.length > 0) {
          setSelectedCarId(mine[0].id);
        } else {
          setShowCreateForm(true);
        }
      })
      .finally(() => setLoading(false));
  }, [token, user, authLoading, router]);

  useEffect(() => {
    if (!selectedCarId || !token) return;
    Promise.all([
      api.listServices(selectedCarId),
      api.listWorkingHours(selectedCarId),
      api.listPortfolio(selectedCarId),
      api.listBusinessBookings(selectedCarId, token),
    ]).then(([s, h, p, b]) => {
      setServices(s);
      setHours(h);
      setPortfolio(p);
      setBookings(b);
    });
  }, [selectedCarId, token]);

  if (authLoading || loading) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>{t.dashboard.loading}</p>
      </div>
    );
  }

  const selectedCar = cars.find((c) => c.id === selectedCarId) || null;

  async function handleCreated(newCar: Business) {
    const nextCars = [...cars, newCar];
    setCars(nextCars);
    setSelectedCarId(newCar.id);
    setShowCreateForm(false);
  }

  async function handleDeleteCar(carId: string) {
    if (!token) return;
    if (!window.confirm(t.dashboard.confirmDeleteCar)) return;
    await api.deleteBusiness(carId, token);
    const remaining = cars.filter((c) => c.id !== carId);
    setCars(remaining);
    if (remaining.length > 0) {
      setSelectedCarId(remaining[0].id);
    } else {
      setSelectedCarId(null);
      setShowCreateForm(true);
    }
  }

  return (
    <div className="container" style={{ padding: "56px 24px 96px", maxWidth: 820 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div>
          <p className="eyebrow" style={{ marginBottom: 6 }}>
            {t.dashboard.eyebrow}
          </p>
          <h1 style={{ fontSize: "1.8rem" }}>
            {showCreateForm ? t.dashboard.createTitle : selectedCar?.name || t.dashboard.eyebrow}
          </h1>
        </div>

        {cars.length > 0 && (
          <button
            type="button"
            className={showCreateForm ? "btn btn-outline btn-sm" : "btn btn-plum btn-sm"}
            onClick={() => setShowCreateForm((v) => !v)}
          >
            {showCreateForm ? t.dashboard.cancelNewBtn : t.dashboard.addCarBtn}
          </button>
        )}
      </div>

      {cars.length > 0 && !showCreateForm && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 32 }}>
          {cars.map((car) => (
            <button
              key={car.id}
              type="button"
              onClick={() => setSelectedCarId(car.id)}
              className={car.id === selectedCarId ? "btn btn-plum btn-sm" : "btn btn-outline btn-sm"}
            >
              {car.name}
            </button>
          ))}
        </div>
      )}

      {showCreateForm || !selectedCar ? (
        <CreateVehicleForm token={token!} onCreated={handleCreated} />
      ) : (
        <>
          <VehicleDetailsSection
            car={selectedCar}
            token={token!}
            onUpdated={(updated) =>
              setCars((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
            }
            onDelete={() => handleDeleteCar(selectedCar.id)}
          />
          <div style={{ height: 40 }} />
          <ServicesSection
            businessId={selectedCar.id}
            token={token!}
            services={services}
            setServices={setServices}
          />
          <div style={{ height: 40 }} />
          <PortfolioSection
            businessId={selectedCar.id}
            token={token!}
            images={portfolio}
            setImages={setPortfolio}
          />
          <div style={{ height: 40 }} />
          <HoursSection
            businessId={selectedCar.id}
            token={token!}
            hours={hours}
            setHours={setHours}
          />
          <div style={{ height: 40 }} />
          <VehicleBookingsSection bookings={bookings} lang={lang} />
        </>
      )}
    </div>
  );
}

function CreateVehicleForm({
  token,
  onCreated,
}: {
  token: string;
  onCreated: (b: Business) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Automatas · 7 vietos");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const b = await api.createBusiness(
        { name, category, address, description: description || undefined },
        token
      );
      onCreated(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card" style={{ padding: 28, maxWidth: 560 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {t.dashboard.createEyebrow}
      </p>
      <p style={{ color: "var(--ink-soft)", marginBottom: 24, fontSize: "0.94rem" }}>
        {t.dashboard.createSub}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="name">{t.dashboard.carName}</label>
          <input
            id="name"
            required
            placeholder={t.dashboard.carNamePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="category">{t.dashboard.carCategory}</label>
          <input
            id="category"
            placeholder={t.dashboard.carCategoryPlaceholder}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="address">{t.dashboard.carAddress}</label>
          <input
            id="address"
            placeholder={t.dashboard.carAddressPlaceholder}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="description">{t.dashboard.carDescription}</label>
          <textarea
            id="description"
            rows={3}
            placeholder={t.dashboard.carDescriptionPlaceholder}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum btn-block" type="submit" disabled={submitting}>
          {submitting ? t.dashboard.creatingCar : t.dashboard.createCarSubmit}
        </button>
      </form>
    </div>
  );
}

function VehicleDetailsSection({
  car,
  token,
  onUpdated,
  onDelete,
}: {
  car: Business;
  token: string;
  onUpdated: (b: Business) => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(car.name);
  const [category, setCategory] = useState(car.category || "");
  const [address, setAddress] = useState(car.address || "");
  const [description, setDescription] = useState(car.description || "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setName(car.name);
    setCategory(car.category || "");
    setAddress(car.address || "");
    setDescription(car.description || "");
    setSavedMsg(false);
  }, [car]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(false);
    try {
      const updated = await api.updateBusiness(
        car.id,
        { name, category, address, description },
        token
      );
      onUpdated(updated);
      setSavedMsg(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2 style={{ fontSize: "1.1rem" }}>{t.dashboard.editDetailsTitle}</h2>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
          onClick={onDelete}
        >
          {t.dashboard.deleteCar}
        </button>
      </div>

      <form onSubmit={handleSave} className="card" style={{ padding: 20 }}>
        <div className="field">
          <label>{t.dashboard.carName}</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="field">
            <label>{t.dashboard.carCategory}</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="field">
            <label>{t.dashboard.carAddress}</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>{t.dashboard.carDescription}</label>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn btn-plum" type="submit" disabled={saving}>
            {saving ? t.dashboard.saving : t.dashboard.saveChanges}
          </button>
          {savedMsg && (
            <span className="mono" style={{ fontSize: "0.82rem", color: "var(--moss)" }}>
              {t.dashboard.saved}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function ServicesSection({
  businessId,
  token,
  services,
  setServices,
}: {
  businessId: string;
  token: string;
  services: Service[];
  setServices: (s: Service[]) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const priceCents = Math.round(parseFloat(price || "0") * 100);
      const service = await api.addService(
        businessId,
        {
          name,
          description: description || undefined,
          duration_minutes: 1440,
          buffer_minutes: 0,
          price_cents: priceCents,
        },
        token
      );
      setServices([...services, service]);
      setName("");
      setDescription("");
      setPrice("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(serviceId: string) {
    await api.deleteService(businessId, serviceId, token);
    setServices(services.filter((s) => s.id !== serviceId));
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>{t.dashboard.packagesTitle}</h2>

      {services.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          {services.map((s, i) => (
            <div
              key={s.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                padding: "14px 18px",
                borderBottom: i < services.length - 1 ? "1px solid var(--line)" : "none",
              }}
            >
              <div>
                <p style={{ fontWeight: 600 }}>{s.name}</p>
                {s.description && (
                  <p style={{ fontSize: "0.85rem", color: "var(--ink-soft)", marginTop: 2, maxWidth: 460 }}>
                    {s.description}
                  </p>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="mono" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                  {formatPrice(s.price_cents)} {t.vehicle.perDay}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleDelete(s.id)}
                >
                  {t.dashboard.deletePackage}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="card" style={{ padding: 20 }}>
        <p className="eyebrow" style={{ marginBottom: 16 }}>
          {t.dashboard.addPackageTitle}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>{t.dashboard.packageName}</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.dashboard.packageNamePlaceholder}
            />
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>{t.dashboard.packagePrice}</label>
            <input
              required
              type="number"
              min={0}
              step={0.5}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={t.dashboard.packagePricePlaceholder}
            />
          </div>
        </div>
        <div className="field" style={{ marginBottom: 12 }}>
          <label>{t.dashboard.packageDesc}</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.dashboard.packageDescPlaceholder}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={submitting}>
          {submitting ? t.dashboard.adding : t.dashboard.addPackageBtn}
        </button>
      </form>
    </section>
  );
}

function HoursSection({
  businessId,
  token,
  hours,
  setHours,
}: {
  businessId: string;
  token: string;
  hours: WorkingHours[];
  setHours: (h: WorkingHours[]) => void;
}) {
  const { t } = useI18n();
  const [day, setDay] = useState("0");
  const [open, setOpen] = useState("08:00");
  const [close, setClose] = useState("20:00");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const wh = await api.addWorkingHours(
        businessId,
        { day_of_week: parseInt(day, 10), open_time: `${open}:00`, close_time: `${close}:00` },
        token
      );
      setHours([...hours.filter((h) => h.day_of_week !== wh.day_of_week), wh]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>{t.dashboard.hoursTitle}</h2>

      {hours.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          {hours
            .slice()
            .sort((a, b) => a.day_of_week - b.day_of_week)
            .map((h, i) => (
              <div
                key={h.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "12px 18px",
                  borderBottom: i < hours.length - 1 ? "1px solid var(--line)" : "none",
                }}
              >
                <span style={{ fontWeight: 600 }}>{t.dashboard.days[h.day_of_week]}</span>
                <span className="mono">
                  {h.open_time.slice(0, 5)} – {h.close_time.slice(0, 5)}
                </span>
              </div>
            ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="card" style={{ padding: 20 }}>
        <p className="eyebrow" style={{ marginBottom: 16 }}>
          {t.dashboard.addDayTitle}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 12 }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>{t.dashboard.dayLabel}</label>
            <select value={day} onChange={(e) => setDay(e.target.value)}>
              {t.dashboard.days.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>{t.dashboard.opensLabel}</label>
            <input type="time" value={open} onChange={(e) => setOpen(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>{t.dashboard.closesLabel}</label>
            <input type="time" value={close} onChange={(e) => setClose(e.target.value)} />
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={submitting}>
          {submitting ? t.dashboard.saving : t.dashboard.saveDayBtn}
        </button>
      </form>
    </section>
  );
}

function PortfolioSection({
  businessId,
  token,
  images,
  setImages,
}: {
  businessId: string;
  token: string;
  images: PortfolioImage[];
  setImages: (images: PortfolioImage[]) => void;
}) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const image = await api.uploadPortfolioImage(businessId, file, caption, token);
      setImages([...images, image]);
      setFile(null);
      setCaption("");
      setFileInputKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(imageId: string) {
    try {
      await api.deletePortfolioImage(businessId, imageId, token);
      setImages(images.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    }
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>{t.dashboard.photosTitle}</h2>

      {images.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 8,
            marginBottom: 20,
          }}
        >
          {images.map((img) => (
            <div key={img.id} style={{ position: "relative", aspectRatio: "1 / 1" }}>
              <img
                src={`${API_URL}${img.image_path}`}
                alt={img.caption || t.vehicle.photoAlt}
                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8, display: "block" }}
              />
              <button
                type="button"
                onClick={() => handleDelete(img.id)}
                title={t.dashboard.deletePackage}
                style={{
                  position: "absolute",
                  top: 6,
                  right: 6,
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(20,16,18,0.75)",
                  color: "#fff",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleUpload} className="card" style={{ padding: 20 }}>
        <p className="eyebrow" style={{ marginBottom: 16 }}>
          {t.dashboard.addPhotoTitle}
        </p>
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="portfolio-file">{t.dashboard.imageFile}</label>
          <input
            key={fileInputKey}
            id="portfolio-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="caption">{t.dashboard.captionLabel}</label>
          <input
            id="caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={t.dashboard.captionPlaceholder}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={!file || uploading}>
          {uploading ? t.dashboard.uploading : t.dashboard.uploadBtn}
        </button>
      </form>
    </section>
  );
}

function VehicleBookingsSection({ bookings, lang }: { bookings: Booking[]; lang: "lt" | "en" }) {
  const { t } = useI18n();

  function formatDateTime(iso: string) {
    return new Date(iso).toLocaleString(lang === "lt" ? "lt-LT" : "en-GB", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>{t.dashboard.vehicleBookingsTitle}</h2>
      {bookings.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ color: "var(--ink-soft)", fontSize: "0.9rem" }}>{t.dashboard.noVehicleBookings}</p>
        </div>
      ) : (
        <div className="card">
          {bookings.map((b, i) => {
            const statusText =
              t.bookings.statuses[b.status as keyof typeof t.bookings.statuses] || b.status;
            return (
              <div
                key={b.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "14px 18px",
                  borderBottom: i < bookings.length - 1 ? "1px solid var(--line)" : "none",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <p className="mono" style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                    {formatDateTime(b.start_time)} → {formatDateTime(b.end_time)}
                  </p>
                  {b.service_name && (
                    <p style={{ fontSize: "0.82rem", color: "var(--ink-soft)", marginTop: 2 }}>
                      {b.service_name}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span className="tag">{statusText}</span>
                  {typeof b.total_price_cents === "number" && (
                    <span className="mono" style={{ fontWeight: 600, color: "var(--accent)" }}>
                      {formatPrice(b.total_price_cents)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
