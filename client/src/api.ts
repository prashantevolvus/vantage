const TOKEN_KEY = "vantage_token";
const EMAIL_KEY = "vantage_email";

let token: string | null = null;
let email: string | null = null;

export function getToken() { return token; }
export function getEmail() { return email; }

export function setSession(t: string | null, e: string | null) {
  token = t;
  email = e;
}

export function loadSession() {
  // Session lives in memory; a page reload requires sign-in again unless the
  // browser restores it. We deliberately avoid localStorage for the JWT in
  // hosted demos; flip PERSIST to true if you prefer convenience.
  const PERSIST = true;
  if (PERSIST) {
    try {
      token = window.sessionStorage.getItem(TOKEN_KEY);
      email = window.sessionStorage.getItem(EMAIL_KEY);
    } catch { /* storage unavailable */ }
  }
}

export function saveSession(t: string, e: string) {
  setSession(t, e);
  try {
    window.sessionStorage.setItem(TOKEN_KEY, t);
    window.sessionStorage.setItem(EMAIL_KEY, e);
  } catch { /* storage unavailable */ }
}

export function clearSession() {
  setSession(null, null);
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(EMAIL_KEY);
  } catch { /* storage unavailable */ }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${path}`, { ...options, headers });
  if (res.status === 401) {
    clearSession();
    window.location.href = "/";
    throw new ApiError("Signed out.", 401);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error || "Something went wrong.", res.status);
  return body as T;
}
