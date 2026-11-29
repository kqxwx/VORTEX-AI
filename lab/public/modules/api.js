export const API = Object.freeze({
  chat: "/api/chat",
  health: "/api/health",
  analytics: "/api/analytics/open",
  admin: "/api/admin/stats"
});

export async function requestJSON(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Ошибка сервера (" + response.status + ")");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}
