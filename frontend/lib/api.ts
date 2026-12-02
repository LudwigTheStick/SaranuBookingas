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

export interface Slot {
  start: string;
  end: string;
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

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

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

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  register(data: { email: string; password: string; full_name: string; role: Role }) {
    return request<User>("/auth/register", { method: "POST", body: JSON.stringify(data) });
  },
  login(data: { email: string; password: string }) {
    return request<{ access_token: string; token_type: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  me(token: string) {
    return request<User>("/auth/me", {}, token);
  },
  listBusinesses(params?: { category?: string; q?: string }) {
    const search = new URLSearchParams();
    if (params?.category) search.set("category", params.category);
    if (params?.q) search.set("q", params.q);
    const qs = search.toString() ? `?${search.toString()}` : "";
    return request<Business[]>(`/businesses${qs}`);
  },
  getBusiness(id: string) {
    return request<Business>(`/businesses/${id}`);
  },
  createBusiness(data: Partial<Business> & { name: string }, token: string) {
    return request<Business>("/businesses", { method: "POST", body: JSON.stringify(data) }, token);
  },
  updateBusiness(id: string, data: Partial<Business>, token: string) {
    return request<Business>(`/businesses/${id}`, { method: "PUT", body: JSON.stringify(data) }, token);
  },
  deleteBusiness(id: string, token: string) {
    return request<void>(`/businesses/${id}`, { method: "DELETE" }, token);
  },
  listServices(businessId: string) {
    return request<Service[]>(`/businesses/${businessId}/services`);
  },
  addService(
    businessId: string,
    data: { name: string; description?: string; duration_minutes: number; buffer_minutes?: number; price_cents: number },
    token: string
  ) {
    return request<Service>(`/businesses/${businessId}/services`, { method: "POST", body: JSON.stringify(data) }, token);
  },
  deleteService(businessId: string, serviceId: string, token: string) {
    return request<void>(`/businesses/${businessId}/services/${serviceId}`, { method: "DELETE" }, token);
  },
  listWorkingHours(businessId: string) {
    return request<WorkingHours[]>(`/businesses/${businessId}/working-hours`);
  },
  addWorkingHours(businessId: string, data: { day_of_week: number; open_time: string; close_time: string }, token: string) {
    return request<WorkingHours>(`/businesses/${businessId}/working-hours`, { method: "POST", body: JSON.stringify(data) }, token);
  },
  listBusinessBookings(businessId: string, token: string) {
    return request<Booking[]>(`/businesses/${businessId}/bookings`, {}, token);
  },
  listPortfolio(businessId: string) {
    return request<PortfolioImage[]>(`/businesses/${businessId}/portfolio`);
  },
  async uploadPortfolioImage(businessId: string, file: File, caption: string, token: string) {
    const formData = new FormData();
    formData.append("file", file);
    if (caption) formData.append("caption", caption);

    const res = await fetch(`${API_URL}/businesses/${businessId}/portfolio`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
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
  deletePortfolioImage(businessId: string, imageId: string, token: string) {
    return request<void>(`/businesses/${businessId}/portfolio/${imageId}`, { method: "DELETE" }, token);
  },
  getAvailability(businessId: string, serviceId: string, date: string) {
    return request<Slot[]>(`/businesses/${businessId}/availability?service_id=${serviceId}&date=${date}`);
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
  createBooking(
    data: { business_id: string; service_id: string; start_time: string; end_time?: string },
    token: string
  ) {
    return request<Booking>("/bookings", { method: "POST", body: JSON.stringify(data) }, token);
  },
  myBookings(token: string) {
    return request<Booking[]>("/bookings/me", {}, token);
  },
  cancelBooking(id: string, token: string) {
    return request<Booking>(`/bookings/${id}/cancel`, { method: "PATCH" }, token);
  },
};

export { ApiError };
