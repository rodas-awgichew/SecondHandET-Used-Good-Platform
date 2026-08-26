export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:8000/api/v1"
    : "https://secondhandet-used-good-platform.onrender.com/api/v1");
const REQUEST_TIMEOUT_MS = 20000;

function validationMessage(detail: unknown): string | null {
  if (!Array.isArray(detail)) return null;

  const messages = detail
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const message = "msg" in item ? item.msg : null;
      const field = "loc" in item && Array.isArray(item.loc) ? item.loc.at(-1) : null;
      return typeof message === "string"
        ? field && field !== "body"
          ? `${String(field)}: ${message}`
          : message
        : null;
    })
    .filter((message): message is string => Boolean(message));

  return messages.length ? messages.join(". ") : null;
}

function friendlyErrorMessage(status: number, detail: unknown): string {
  if (typeof detail === "string" && detail.trim()) return detail;

  const validation = validationMessage(detail);
  if (validation) return validation;

  switch (status) {
    case 400:
      return "That request could not be completed. Please check your information and try again.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to do that.";
    case 404:
      return "We could not find what you were looking for.";
    case 409:
      return "Those details are already in use. Please try different ones.";
    case 429:
      return "Too many attempts. Please wait a moment and try again.";
    case 502:
    case 503:
      return "The service is temporarily unavailable. Please try again shortly.";
    default:
      return status >= 500
        ? "Something went wrong on our side. Please try again shortly."
        : `Request failed with status ${status}. Please try again.`;
  }
}

function networkErrorMessage(error: unknown): string | null {
  if (error instanceof DOMException && error.name === "AbortError") {
    return "The server took too long to respond. Please try again.";
  }
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return "We could not connect to the server. Check your internet connection and try again.";
  }
  return null;
}

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}
function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("refresh_token");
}
export function setTokens(access: string, refresh: string) {
  localStorage.setItem("access_token", access);
  localStorage.setItem("refresh_token", refresh);
}
export function clearTokens() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

async function refreshAccessToken(): Promise<boolean> {
  const refresh_token = getRefreshToken();
  if (!refresh_token) return false;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token }),
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const token = getAccessToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    if (res.status === 401 && retry && path !== "/auth/refresh") {
      if (await refreshAccessToken()) {
        return request<T>(path, options, false);
      }
      clearTokens();
    }

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      throw new Error(friendlyErrorMessage(res.status, errorData?.detail));
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } catch (err) {
    throw new Error(networkErrorMessage(err) ?? (err instanceof Error ? err.message : "Something went wrong. Please try again."));
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, data?: unknown) => request<T>(path, { method: "POST", body: data ? JSON.stringify(data) : undefined }),
  patch: <T,>(path: string, data: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(data) }),
  delete: <T,>(path: string) => request<T>(path, { method: "DELETE" }),
};
