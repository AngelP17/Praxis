import axios from "axios";

import { ACCESS_TOKEN_KEY, buildAuthHeaders } from "@/lib/auth";
import type { SolutionPack } from "@/lib/praxis-client";
import { DEMO_PACKS } from "@/lib/praxis-demo-data";
import { noteSampleData } from "@/lib/sample-data";
import { isSampleResponse, SAMPLE_DATA_HEADER, SAMPLE_DATA_VALUE } from "@/lib/sample-data-header";

function resolveBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL || "/api";
  const clean = configured.replace(/\/$/, "");
  if (clean === "/api") return clean;
  if (clean.endsWith("/api")) return clean.slice(0, -4) + "/api";
  return clean;
}

const api = axios.create({
  baseURL: resolveBaseUrl(),
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use((response) => {
  if (response.headers[SAMPLE_DATA_HEADER] === SAMPLE_DATA_VALUE) noteSampleData();
  return response;
});

export { api };

export const ticketsApi = {
  list: (params?: Record<string, string | number>) =>
    api.get("/tickets", { params }),
  get: (ticketId: string) =>
    api.get(`/tickets/${ticketId}`),
  getEvents: (ticketId: string) =>
    api.get(`/tickets/${ticketId}/events`),
  create: (payload: Record<string, unknown>) =>
    api.post("/tickets", payload),
  update: (ticketId: string, payload: Record<string, unknown>) =>
    api.put(`/tickets/${ticketId}`, payload),
  delete: (ticketId: string) =>
    api.delete(`/tickets/${ticketId}`),
  move: (ticketId: string, payload: { column?: string; status?: string }) =>
    api.put(`/tickets/${ticketId}/move`, payload),
  setLabels: (ticketId: string, label_ids: number[]) =>
    api.put(`/tickets/${ticketId}/labels`, { label_ids }),
  getComments: (ticketId: string) =>
    api.get(`/tickets/${ticketId}/comments`),
  addComment: (ticketId: string, body: string) =>
    api.post(`/tickets/${ticketId}/comments`, { body }),
  updateComment: (ticketId: string, commentId: number, body: string) =>
    api.put(`/tickets/${ticketId}/comments/${commentId}`, { body }),
  deleteComment: (ticketId: string, commentId: number) =>
    api.delete(`/tickets/${ticketId}/comments/${commentId}`),
  getAttachments: (ticketId: string) =>
    api.get(`/tickets/${ticketId}/attachments`),
  uploadAttachment: (ticketId: string, formData: FormData, commentId?: number) =>
    api.post(`/tickets/${ticketId}/attachments`, formData, {
      params: commentId ? { comment_id: commentId } : undefined,
      headers: { "Content-Type": "multipart/form-data" },
    }),
  deleteAttachment: (attachmentId: number) =>
    api.delete(`/attachments/${attachmentId}`),
};

export const incidentsApi = {
  list: () => api.get("/incidents"),
  get: (incidentId: string) => api.get(`/incidents/${incidentId}`),
};

export const decisionsApi = {
  recompute: (ticketId: string) =>
    api.post(`/decisions/recompute/${ticketId}`),
};

export const recommendationsApi = {
  accept: (id: number, note?: string) =>
    api.post(`/recommendations/${id}/accept`, { note }),
  reject: (id: number, reason?: string) =>
    api.post(`/recommendations/${id}/reject`, { reason }),
  override: (id: number, note: string, priority?: number) =>
    api.post(`/recommendations/${id}/override`, { override_note: note, override_priority: priority }),
};

export const reportsApi = {
  excel: (params?: Record<string, string>) =>
    api.get("/reports/excel", { params, responseType: "blob" }),
};

export const metricsApi = {
  get: () => api.get("/metrics"),
};

export const authApi = {
  login: (username: string, password: string) =>
    api.post("/auth/login", { username, password }),
  logout: () => api.post("/auth/logout"),
  me: () => api.get("/auth/me"),
  listUsers: () => api.get("/auth/users"),
  createUser: (payload: Record<string, unknown>) =>
    api.post("/auth/users", payload),
  updateUser: (username: string, payload: Record<string, unknown>) =>
    api.put(`/auth/users/${username}`, payload),
  deleteUser: (username: string) =>
    api.delete(`/auth/users/${username}`),
  changePassword: (current_password: string, new_password: string) =>
    api.post("/auth/change-password", { current_password, new_password }),
};

export const catalogApi = {
  options: () => api.get("/options"),
  listCategories: () => api.get("/categories"),
  createCategory: (payload: Record<string, unknown>) =>
    api.post("/categories", payload),
  updateCategory: (categoryId: number, payload: Record<string, unknown>) =>
    api.put(`/categories/${categoryId}`, payload),
  deleteCategory: (categoryId: number) =>
    api.delete(`/categories/${categoryId}`),
  listLabels: () => api.get("/labels"),
  createLabel: (payload: Record<string, unknown>) =>
    api.post("/labels", payload),
  deleteLabel: (labelId: number) =>
    api.delete(`/labels/${labelId}`),
  listAssignees: () => api.get("/assignees"),
  createAssignee: (display_name: string) =>
    api.post("/assignees", { display_name }),
  deleteAssignee: (display_name: string) =>
    api.delete("/assignees", { params: { display_name } }),
};

export function resolveApiPath(path: string) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base || base === "/api") return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const cleanBase = base.replace(/\/$/, "");
  if (cleanBase.endsWith("/api") && normalized.startsWith("/api/")) {
    return `${cleanBase}${normalized.slice(4)}`;
  }
  return `${cleanBase}${normalized}`;
}

export async function authFetch(path: string, init?: RequestInit): Promise<Response> {
  const extraHeaders =
    init?.headers instanceof Headers
      ? Object.fromEntries(init.headers.entries())
      : ((init?.headers as Record<string, string> | undefined) ?? {});
  const response = await fetch(resolveApiPath(path), {
    ...init,
    headers: buildAuthHeaders(extraHeaders),
  });
  if (isSampleResponse(response)) noteSampleData();
  return response;
}

/** True when the browser calls a backend directly instead of the web API routes. */
export function usesDirectBackend() {
  return resolveApiPath("/api/x") !== "/api/x";
}

export class ApiError extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`${path}: ${status}`);
  }
}

export async function fetchJsonWithTimeout<T>(path: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await authFetch(path, {
      signal: controller.signal,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
      throw new ApiError(path, response.status);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`Timed out loading ${path}`);
    }
    throw error instanceof Error ? error : new Error(`Could not load ${path}`);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function postJsonWithTimeout<T>(
  path: string,
  payload: Record<string, unknown> | undefined,
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await authFetch(path, {
      method: "POST",
      signal: controller.signal,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!response.ok) {
      throw new ApiError(path, response.status);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`Timed out posting ${path}`);
    }
    throw error instanceof Error ? error : new Error(`Could not post ${path}`);
  } finally {
    window.clearTimeout(timer);
  }
}

export function getPackById(id: string): SolutionPack | undefined {
  return DEMO_PACKS.find((p) => p.id === id);
}

