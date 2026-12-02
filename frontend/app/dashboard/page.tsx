"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, API_URL, Business, PortfolioImage, Service, WorkingHours } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function formatPrice(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function DashboardPage() {
  const { token, user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [business, setBusiness] = useState<Business | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<WorkingHours[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioImage[]>([]);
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
      .then(async (all) => {
        const mine = all.find((b) => b.owner_id === user.id);
        setBusiness(mine || null);
        if (mine) {
          const [s, h, p] = await Promise.all([
            api.listServices(mine.id),
            api.listWorkingHours(mine.id),
            api.listPortfolio(mine.id),
          ]);
          setServices(s);
          setHours(h);
          setPortfolio(p);
        }
      })
      .finally(() => setLoading(false));
  }, [token, user, authLoading, router]);

  if (authLoading || loading) {
    return (
      <div className="container" style={{ padding: "72px 24px" }}>
        <p style={{ color: "var(--ink-soft)" }}>Loading…</p>
      </div>
    );
  }

  if (!business) {
    return <CreateBusinessForm token={token!} onCreated={setBusiness} />;
  }

  return (
    <div className="container" style={{ padding: "56px 24px 96px", maxWidth: 760 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        {business.category || "Business"}
      </p>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 40 }}>{business.name}</h1>

      <ServicesSection businessId={business.id} token={token!} services={services} setServices={setServices} />
      <div style={{ height: 40 }} />
      <HoursSection businessId={business.id} token={token!} hours={hours} setHours={setHours} />
      <div style={{ height: 40 }} />
      <PortfolioSection businessId={business.id} token={token!} images={portfolio} setImages={setPortfolio} />
    </div>
  );
}

function CreateBusinessForm({
  token,
  onCreated,
}: {
  token: string;
  onCreated: (b: Business) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const b = await api.createBusiness({ name, category, address }, token);
      onCreated(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create the business.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ padding: "56px 24px", maxWidth: 480 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>
        Step one
      </p>
      <h1 style={{ fontSize: "1.7rem", marginBottom: 8 }}>List your business</h1>
      <p style={{ color: "var(--ink-soft)", marginBottom: 32 }}>
        Add your services and working hours next — customers can book as soon as both are set.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="name">Business name</label>
          <input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="category">Category</label>
          <input
            id="category"
            placeholder="hair, massage, nails…"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="address">Address</label>
          <input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum btn-block" type="submit" disabled={submitting}>
          {submitting ? "Creating…" : "Create business"}
        </button>
      </form>
    </div>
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
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("60");
  const [buffer, setBuffer] = useState("0");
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
          duration_minutes: parseInt(duration, 10),
          buffer_minutes: parseInt(buffer || "0", 10),
          price_cents: priceCents,
        },
        token
      );
      setServices([...services, service]);
      setName("");
      setDescription("");
      setPrice("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't add the service.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>Services</h2>

      {services.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          {services.map((s, i) => (
            <div
              key={s.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "14px 18px",
                borderBottom: i < services.length - 1 ? "1px solid var(--line)" : "none",
              }}
            >
              <div>
                <p style={{ fontWeight: 600 }}>{s.name}</p>
                {s.description && (
                  <p style={{ fontSize: "0.85rem", color: "var(--ink-soft)", marginTop: 2, maxWidth: 420 }}>
                    {s.description}
                  </p>
                )}
                <p className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-soft)", marginTop: 4 }}>
                  {s.duration_minutes} min
                  {s.buffer_minutes > 0 && ` + ${s.buffer_minutes} min buffer`}
                </p>
              </div>
              <span className="mono" style={{ fontWeight: 600 }}>
                {formatPrice(s.price_cents)}
              </span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="card" style={{ padding: 20 }}>
        <p className="eyebrow" style={{ marginBottom: 16 }}>
          Add a service
        </p>
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Package name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="1-Hour Portrait Session"
          />
        </div>
        <div className="field" style={{ marginBottom: 12 }}>
          <label>What&apos;s included (optional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="20 edited digital photos, 1 location, outfit change"
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Shoot length (min)</label>
            <input
              required
              type="number"
              min={5}
              step={5}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Buffer after (min)</label>
            <input
              type="number"
              min={0}
              step={5}
              value={buffer}
              onChange={(e) => setBuffer(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Price (€)</label>
            <input
              required
              type="number"
              min={0}
              step={0.5}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="250.00"
            />
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={submitting}>
          {submitting ? "Adding…" : "Add service"}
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
  const [day, setDay] = useState("0");
  const [open, setOpen] = useState("09:00");
  const [close, setClose] = useState("17:00");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const setDays = new Set(hours.map((h) => h.day_of_week));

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
      setHours([...hours, wh]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't add working hours.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>Working hours</h2>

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
                <span style={{ fontWeight: 600 }}>{DAYS[h.day_of_week]}</span>
                <span className="mono">
                  {h.open_time.slice(0, 5)} – {h.close_time.slice(0, 5)}
                </span>
              </div>
            ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="card" style={{ padding: 20 }}>
        <p className="eyebrow" style={{ marginBottom: 16 }}>
          Add a working day
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 12 }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Day</label>
            <select value={day} onChange={(e) => setDay(e.target.value)}>
              {DAYS.map((d, i) => (
                <option key={d} value={i} disabled={setDays.has(i)}>
                  {d}
                  {setDays.has(i) ? " (added)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Opens</label>
            <input type="time" value={open} onChange={(e) => setOpen(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Closes</label>
            <input type="time" value={close} onChange={(e) => setClose(e.target.value)} />
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={submitting}>
          {submitting ? "Adding…" : "Add day"}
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
      setError(err instanceof ApiError ? err.message : "Couldn't upload the photo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(imageId: string) {
    try {
      await api.deletePortfolioImage(businessId, imageId, token);
      setImages(images.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't remove the photo.");
    }
  }

  return (
    <section>
      <h2 style={{ fontSize: "1.1rem", marginBottom: 16 }}>Portfolio</h2>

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
                alt={img.caption || "Portfolio photo"}
                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8, display: "block" }}
              />
              <button
                onClick={() => handleDelete(img.id)}
                title="Remove"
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
          Add a photo
        </p>
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="portfolio-file">Image</label>
          <input
            key={fileInputKey}
            id="portfolio-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="caption">Caption (optional)</label>
          <input
            id="caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Golden hour portrait session"
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-plum" type="submit" disabled={!file || uploading}>
          {uploading ? "Uploading…" : "Upload photo"}
        </button>
      </form>
    </section>
  );
}
