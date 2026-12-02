"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  const { user, loading: authLoading } = useAuth();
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
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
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
      .catch((err) => setPageError(err instanceof ApiError ? err.message : t.dashboard.createCarError))
      .finally(() => setLoading(false));
  }, [user, authLoading, router, t.dashboard.createCarError]);

  useEffect(() => {
    if (!selectedCarId) return;
    Promise.all([
      api.listServices(selectedCarId),
      api.listWorkingHours(selectedCarId),
      api.listPortfolio(selectedCarId),
      api.listBusinessBookings(selectedCarId),
    ])
      .then(([s, h, p, b]) => {
        setServices(s);
        setHours(h);
        setPortfolio(p);
        setBookings(b);
      })
      .catch((err) => setPageError(err instanceof ApiError ? err.message : t.dashboard.createCarError));
  }, [selectedCarId, t.dashboard.createCarError]);

  if (authLoading || loading) {
    return (
      <div className="container loading-box">
        <p className="muted-text">{t.dashboard.loading}</p>
      </div>
    );
  }

  const selectedCar = cars.find((c) => c.id === selectedCarId) || null;

  function handleCreated(newCar: Business) {
    const nextCars = [...cars, newCar];
    setCars(nextCars);
    setSelectedCarId(newCar.id);
    setShowCreateForm(false);
  }

  async function handleDeleteCar(carId: string) {
    if (!window.confirm(t.dashboard.confirmDeleteCar)) return;
    setPageError("");
    try {
      await api.deleteBusiness(carId);
      const remaining = cars.filter((c) => c.id !== carId);
      setCars(remaining);
      if (remaining.length > 0) {
        setSelectedCarId(remaining[0].id);
      } else {
        setSelectedCarId(null);
        setShowCreateForm(true);
      }
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    }
  }

  return (
    <div className="container-dashboard">
      <div className="dashboard-top-row">
        <div>
          <p className="eyebrow">{t.dashboard.eyebrow}</p>
          <h1>
            {showCreateForm ? t.dashboard.createTitle : selectedCar?.name || t.dashboard.eyebrow}
          </h1>
        </div>

        <div className="dashboard-actions">
          <Link href="/dashboard/report" className="btn btn-outline btn-sm">
            {t.dashboard.reportLink}
          </Link>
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
      </div>

      {pageError && <p className="error-text">{pageError}</p>}

      {cars.length > 0 && !showCreateForm && (
        <div className="pill-row">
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
        <div className="dashboard-section">
          <CreateVehicleForm onCreated={handleCreated} />
        </div>
      ) : (
        <>
          <VehicleDetailsSection
            car={selectedCar}
            onUpdated={(updated) =>
              setCars((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
            }
            onDelete={() => handleDeleteCar(selectedCar.id)}
          />
          <ServicesSection
            businessId={selectedCar.id}
            services={services}
            setServices={setServices}
          />
          <PortfolioSection
            businessId={selectedCar.id}
            images={portfolio}
            setImages={setPortfolio}
          />
          <HoursSection
            businessId={selectedCar.id}
            hours={hours}
            setHours={setHours}
          />
          <VehicleBookingsSection bookings={bookings} lang={lang} />
        </>
      )}
    </div>
  );
}

function CreateVehicleForm({ onCreated }: { onCreated: (b: Business) => void }) {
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
      const b = await api.createBusiness({
        name,
        category,
        address,
        description: description || undefined,
      });
      onCreated(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card card-padded-lg">
      <p className="eyebrow">{t.dashboard.createEyebrow}</p>
      <p className="muted-text small-text">{t.dashboard.createSub}</p>

      <form onSubmit={handleSubmit} className="dashboard-section">
        <div className="field">
          <label htmlFor="create-car-name">{t.dashboard.carName}</label>
          <input
            id="create-car-name"
            required
            minLength={2}
            maxLength={120}
            placeholder={t.dashboard.carNamePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="create-car-category">{t.dashboard.carCategory}</label>
            <input
              id="create-car-category"
              maxLength={120}
              placeholder={t.dashboard.carCategoryPlaceholder}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="create-car-address">{t.dashboard.carAddress}</label>
            <input
              id="create-car-address"
              maxLength={200}
              placeholder={t.dashboard.carAddressPlaceholder}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="create-car-description">{t.dashboard.carDescription}</label>
          <textarea
            id="create-car-description"
            rows={3}
            maxLength={2000}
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
  onUpdated,
  onDelete,
}: {
  car: Business;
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
  const [error, setError] = useState("");

  useEffect(() => {
    setName(car.name);
    setCategory(car.category || "");
    setAddress(car.address || "");
    setDescription(car.description || "");
    setSavedMsg(false);
    setError("");
  }, [car]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(false);
    setError("");
    try {
      const updated = await api.updateBusiness(car.id, {
        name,
        category,
        address,
        description,
      });
      onUpdated(updated);
      setSavedMsg(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-header-row">
        <h2>{t.dashboard.editDetailsTitle}</h2>
        <button type="button" className="btn btn-danger-outline btn-sm" onClick={onDelete}>
          {t.dashboard.deleteCar}
        </button>
      </div>

      <form onSubmit={handleSave} className="card card-padded">
        <div className="field">
          <label htmlFor="edit-car-name">{t.dashboard.carName}</label>
          <input
            id="edit-car-name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="edit-car-category">{t.dashboard.carCategory}</label>
            <input
              id="edit-car-category"
              maxLength={120}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="edit-car-address">{t.dashboard.carAddress}</label>
            <input
              id="edit-car-address"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="edit-car-description">{t.dashboard.carDescription}</label>
          <textarea
            id="edit-car-description"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        {savedMsg && <p className="success-text">{t.dashboard.saved}</p>}
        <button className="btn btn-plum" type="submit" disabled={saving}>
          {saving ? t.dashboard.saving : t.dashboard.saveChanges}
        </button>
      </form>
    </section>
  );
}

function ServicesSection({
  businessId,
  services,
  setServices,
}: {
  businessId: string;
  services: Service[];
  setServices: (s: Service[]) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrice, setEditPrice] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const priceCents = Math.round(parseFloat(price || "0") * 100);
      const service = await api.addService(businessId, {
        name,
        description: description || undefined,
        duration_minutes: 1440,
        buffer_minutes: 0,
        price_cents: priceCents,
      });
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

  function startEdit(s: Service) {
    setEditingId(s.id);
    setEditName(s.name);
    setEditDesc(s.description || "");
    setEditPrice((s.price_cents / 100).toFixed(2));
    setError("");
  }

  async function handleSaveEdit(e: React.FormEvent, serviceId: string) {
    e.preventDefault();
    setError("");
    try {
      const priceCents = Math.round(parseFloat(editPrice || "0") * 100);
      const updated = await api.updateService(businessId, serviceId, {
        name: editName,
        description: editDesc || null,
        price_cents: priceCents,
      });
      setServices(services.map((s) => (s.id === serviceId ? updated : s)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    }
  }

  async function handleDelete(serviceId: string) {
    if (!window.confirm(t.dashboard.confirmDeletePackage)) return;
    setError("");
    try {
      await api.deleteService(businessId, serviceId);
      setServices(services.filter((s) => s.id !== serviceId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-header-row">
        <h2>{t.dashboard.packagesTitle}</h2>
      </div>

      {services.length > 0 && (
        <div className="card field">
          {services.map((s) =>
            editingId === s.id ? (
              <form
                key={s.id}
                onSubmit={(e) => handleSaveEdit(e, s.id)}
                className="card-padded"
              >
                <div className="grid-2-1">
                  <div className="field">
                    <label htmlFor={`edit-pkg-name-${s.id}`}>{t.dashboard.packageName}</label>
                    <input
                      id={`edit-pkg-name-${s.id}`}
                      required
                      minLength={2}
                      maxLength={120}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-pkg-price-${s.id}`}>{t.dashboard.packagePrice}</label>
                    <input
                      id={`edit-pkg-price-${s.id}`}
                      required
                      type="number"
                      min={0}
                      step={0.5}
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`edit-pkg-desc-${s.id}`}>{t.dashboard.packageDesc}</label>
                  <input
                    id={`edit-pkg-desc-${s.id}`}
                    maxLength={500}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                  />
                </div>
                <div className="dashboard-actions">
                  <button type="submit" className="btn btn-plum btn-sm">
                    {t.dashboard.savePackageBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setEditingId(null)}
                  >
                    {t.dashboard.cancelNewBtn}
                  </button>
                </div>
              </form>
            ) : (
              <div key={s.id} className="list-row">
                <div>
                  <p>
                    <strong>{s.name}</strong>
                  </p>
                  {s.description && <p className="small-text muted-text">{s.description}</p>}
                </div>
                <div className="dashboard-actions">
                  <span className="mono">
                    <strong>{formatPrice(s.price_cents)}</strong> {t.vehicle.perDay}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => startEdit(s)}
                  >
                    {t.dashboard.editPackageBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => handleDelete(s.id)}
                  >
                    {t.dashboard.deletePackage}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      <form onSubmit={handleAdd} className="card card-padded">
        <p className="eyebrow">{t.dashboard.addPackageTitle}</p>
        <div className="grid-2-1 dashboard-section">
          <div className="field">
            <label htmlFor="new-pkg-name">{t.dashboard.packageName}</label>
            <input
              id="new-pkg-name"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.dashboard.packageNamePlaceholder}
            />
          </div>
          <div className="field">
            <label htmlFor="new-pkg-price">{t.dashboard.packagePrice}</label>
            <input
              id="new-pkg-price"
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
        <div className="field">
          <label htmlFor="new-pkg-desc">{t.dashboard.packageDesc}</label>
          <input
            id="new-pkg-desc"
            maxLength={500}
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
  hours,
  setHours,
}: {
  businessId: string;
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
      const wh = await api.addWorkingHours(businessId, {
        day_of_week: parseInt(day, 10),
        open_time: `${open}:00`,
        close_time: `${close}:00`,
      });
      setHours([...hours.filter((h) => h.day_of_week !== wh.day_of_week), wh]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-header-row">
        <h2>{t.dashboard.hoursTitle}</h2>
      </div>

      {hours.length > 0 && (
        <div className="card field">
          {hours
            .slice()
            .sort((a, b) => a.day_of_week - b.day_of_week)
            .map((h) => (
              <div key={h.id} className="list-row">
                <strong>{t.dashboard.days[h.day_of_week]}</strong>
                <span className="mono">
                  {h.open_time.slice(0, 5)} – {h.close_time.slice(0, 5)}
                </span>
              </div>
            ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="card card-padded">
        <p className="eyebrow">{t.dashboard.addDayTitle}</p>
        <div className="grid-1-4-1-1 dashboard-section">
          <div className="field">
            <label htmlFor="hours-day">{t.dashboard.dayLabel}</label>
            <select id="hours-day" value={day} onChange={(e) => setDay(e.target.value)}>
              {t.dashboard.days.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="hours-open">{t.dashboard.opensLabel}</label>
            <input
              id="hours-open"
              type="time"
              value={open}
              onChange={(e) => setOpen(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="hours-close">{t.dashboard.closesLabel}</label>
            <input
              id="hours-close"
              type="time"
              value={close}
              onChange={(e) => setClose(e.target.value)}
            />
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
  images,
  setImages,
}: {
  businessId: string;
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
      const image = await api.uploadPortfolioImage(businessId, file, caption);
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
    if (!window.confirm(t.dashboard.confirmDeletePhoto)) return;
    setError("");
    try {
      await api.deletePortfolioImage(businessId, imageId);
      setImages(images.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.dashboard.createCarError);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-header-row">
        <h2>{t.dashboard.photosTitle}</h2>
      </div>

      {images.length > 0 && (
        <div className="photo-grid">
          {images.map((img) => (
            <div key={img.id} className="photo-thumb-wrap">
              <img
                src={`${API_URL}${img.image_path}`}
                alt={img.caption || t.vehicle.photoAlt}
                className="photo-thumb-img"
              />
              <button
                type="button"
                onClick={() => handleDelete(img.id)}
                aria-label={t.dashboard.deletePackage}
                className="photo-remove-btn"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleUpload} className="card card-padded">
        <p className="eyebrow">{t.dashboard.addPhotoTitle}</p>
        <div className="field dashboard-section">
          <label htmlFor="portfolio-file">{t.dashboard.imageFile}</label>
          <input
            key={fileInputKey}
            id="portfolio-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="field">
          <label htmlFor="caption">{t.dashboard.captionLabel}</label>
          <input
            id="caption"
            maxLength={200}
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
    <section className="dashboard-section">
      <div className="section-header-row">
        <h2>{t.dashboard.vehicleBookingsTitle}</h2>
      </div>
      {bookings.length === 0 ? (
        <div className="card card-padded">
          <p className="muted-text small-text">{t.dashboard.noVehicleBookings}</p>
        </div>
      ) : (
        <div className="card">
          {bookings.map((b) => {
            const statusText =
              t.bookings.statuses[b.status as keyof typeof t.bookings.statuses] || b.status;
            return (
              <div key={b.id} className="list-row">
                <div>
                  <p className="mono small-text">
                    <strong>
                      {formatDateTime(b.start_time)} → {formatDateTime(b.end_time)}
                    </strong>
                  </p>
                  {b.service_name && <p className="small-text muted-text">{b.service_name}</p>}
                </div>
                <div className="dashboard-actions">
                  <span className="tag">{statusText}</span>
                  {typeof b.total_price_cents === "number" && (
                    <span className="mono brand-accent">
                      <strong>{formatPrice(b.total_price_cents)}</strong>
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
