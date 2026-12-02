export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type Role = "customer" | "business_owner";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  category: string | null;
  description: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  buffer_minutes: number;
  price_cents: number;
}

export interface WorkingHours {
  id: string;
  business_id: string;
  day_of_week: number;
  open_time: string;
  close_time: string;
}

export interface PortfolioImage {
  id: string;
  business_id: string;
  image_path: string;
  caption: string | null;
  sort_order: number;
}

export interface BookedRange {
  start: string;
  end: string;
}

export interface RangeAvailability {
  available: boolean;
  days: number;
  start_time: string;
  end_time: string;
  conflicts: BookedRange[];
  closed_days: number[];
}

export interface Booking {
  id: string;
  business_id: string;
  service_id: string;
  customer_id: string;
  start_time: string;
  end_time: string;
  status: string;
  business_name?: string | null;
  service_name?: string | null;
  total_price_cents?: number | null;
}

export interface ReportVehicle {
  id: string;
  name: string;
  category: string | null;
  address: string | null;
  packages_count: number;
  photos_count: number;
  min_daily_rate_cents: number | null;
  bookings_count: number;
  confirmed_bookings_count: number;
  booked_days: number;
  revenue_cents: number;
}

export interface ReportBooking {
  id: string;
  vehicle_name: string;
  package_name: string;
  customer_name: string;
  start_time: string;
  end_time: string;
  days: number;
  status: string;
  total_price_cents: number;
}

export interface ReportSummary {
  generated_at: string;
  total_vehicles: number;
  total_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  total_booked_days: number;
  total_revenue_cents: number;
  avg_daily_rate_cents: number;
  vehicles: ReportVehicle[];
  bookings: ReportBooking[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";").map((c) => c.trim());
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
}

function getCsrfHeaders(method?: string): Record<string, string> {
  const m = (method || "GET").toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return {};
  const csrf = getCookie("sharanrent_csrf");
  return csrf ? { "X-CSRF-Token": csrf } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...getCsrfHeaders(options.method),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body.detail) && body.detail.length > 0) {
        detail = body.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join("; ") || detail;
      }
    } catch {
      // ignore parse failure
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  register(data: { email: string; password: string; full_name: string; role: Role }) {
    return request<User>("/auth/register", { method: "POST", body: JSON.stringify(data) });
  },
  login(data: { email: string; password: string }) {
    return request<{ access_token: string; token_type: string; csrf_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  logout() {
    return request<void>("/auth/logout", { method: "POST" });
  },
  me() {
    return request<User>("/auth/me");
  },
  listBusinesses(params?: {
    category?: string;
    q?: string;
    max_price_eur?: number;
    start_date?: string;
    end_date?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.category) search.set("category", params.category);
    if (params?.q) search.set("q", params.q);
    if (typeof params?.max_price_eur === "number" && !Number.isNaN(params.max_price_eur)) {
      search.set("max_price_eur", String(params.max_price_eur));
    }
    if (params?.start_date) search.set("start_date", params.start_date);
    if (params?.end_date) search.set("end_date", params.end_date);
    const qs = search.toString() ? `?${search.toString()}` : "";
    return request<Business[]>(`/businesses${qs}`);
  },
  getBusiness(id: string) {
    return request<Business>(`/businesses/${id}`);
  },
  createBusiness(data: Partial<Business> & { name: string }) {
    return request<Business>("/businesses", { method: "POST", body: JSON.stringify(data) });
  },
  updateBusiness(id: string, data: Partial<Business>) {
    return request<Business>(`/businesses/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  deleteBusiness(id: string) {
    return request<void>(`/businesses/${id}`, { method: "DELETE" });
  },
  getFleetReport() {
    return request<ReportSummary>("/businesses/report/summary");
  },
  listServices(businessId: string) {
    return request<Service[]>(`/businesses/${businessId}/services`);
  },
  addService(
    businessId: string,
    data: { name: string; description?: string; duration_minutes: number; buffer_minutes?: number; price_cents: number }
  ) {
    return request<Service>(`/businesses/${businessId}/services`, { method: "POST", body: JSON.stringify(data) });
  },
  updateService(
    businessId: string,
    serviceId: string,
    data: { name?: string; description?: string | null; price_cents?: number }
  ) {
    return request<Service>(`/businesses/${businessId}/services/${serviceId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  deleteService(businessId: string, serviceId: string) {
    return request<void>(`/businesses/${businessId}/services/${serviceId}`, { method: "DELETE" });
  },
  listWorkingHours(businessId: string) {
    return request<WorkingHours[]>(`/businesses/${businessId}/working-hours`);
  },
  addWorkingHours(businessId: string, data: { day_of_week: number; open_time: string; close_time: string }) {
    return request<WorkingHours>(`/businesses/${businessId}/working-hours`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  listBusinessBookings(businessId: string) {
    return request<Booking[]>(`/businesses/${businessId}/bookings`);
  },
  listPortfolio(businessId: string) {
    return request<PortfolioImage[]>(`/businesses/${businessId}/portfolio`);
  },
  async uploadPortfolioImage(businessId: string, file: File, caption: string) {
    const formData = new FormData();
    formData.append("file", file);
    if (caption) formData.append("caption", caption);

    const res = await fetch(`${API_URL}/businesses/${businessId}/portfolio`, {
      method: "POST",
      headers: getCsrfHeaders("POST"),
      credentials: "include",
      body: formData,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        detail = body.detail || detail;
      } catch {
        // ignore parse failure
      }
      throw new ApiError(res.status, detail);
    }
    return res.json() as Promise<PortfolioImage>;
  },
  deletePortfolioImage(businessId: string, imageId: string) {
    return request<void>(`/businesses/${businessId}/portfolio/${imageId}`, { method: "DELETE" });
  },
  checkRangeAvailability(businessId: string, startDate: string, endDate: string, pickupTime: string) {
    const qs = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
      pickup_time: `${pickupTime}:00`,
    });
    return request<RangeAvailability>(`/businesses/${businessId}/availability/range?${qs.toString()}`);
  },
  getBookedRanges(businessId: string) {
    return request<BookedRange[]>(`/businesses/${businessId}/booked-ranges`);
  },
  createBooking(data: { business_id: string; service_id: string; start_time: string; end_time?: string }) {
    return request<Booking>("/bookings", { method: "POST", body: JSON.stringify(data) });
  },
  myBookings() {
    return request<Booking[]>("/bookings/me");
  },
  cancelBooking(id: string) {
    return request<Booking>(`/bookings/${id}/cancel`, { method: "PATCH" });
  },
};
