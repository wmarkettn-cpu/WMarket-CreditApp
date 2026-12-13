// Empty in production: the API is served by the same site under /api (vercel.json).
const BASE = `${process.env.REACT_APP_BACKEND_URL || ""}/api`;

let token = null;
let unauthorizedHandler = null;

export const apiUrl = (path) => BASE + path;
export const authHeaders = () => (token ? { Authorization: `Bearer ${token}` } : {});

export const setToken = (t) => {
  token = t;
};
export const onUnauthorized = (fn) => {
  unauthorizedHandler = fn;
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function formatDetail(detail) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg.replace(/^Value error, /, "") : ""))
      .filter(Boolean)
      .join(" ");
  }
  return "Une erreur est survenue. Réessayez.";
}

export async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Connexion impossible. Vérifiez votre connexion internet.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(formatDetail(data?.detail), res.status);
  }
  return data;
}
