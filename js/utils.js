export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
let cur = "INR";
export const setCurrency = (c) => { cur = c || "INR"; };
export const money = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(Number(n));
export const fmt = (d) => d ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(d)) : "";
export const debounce = (f, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
export const toLocalInput = (iso) => { if (!iso) return ""; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
/* Turn backend errors into plain language (no internals shown to the owner). */
export function friendly(e) {
  const m = String(e?.message || e || ""), c = e?.code;
  if (/failed to fetch|networkerror|load failed/i.test(m) || (typeof navigator !== "undefined" && !navigator.onLine)) return "Can’t reach the server. Check your internet connection and try again.";
  if (/jwt|expired|not authenticated/i.test(m) || c === "PGRST301") return "Your session has expired. Please sign in again.";
  if (c === "23505") return "That value is already in use (names/slugs must be unique).";
  if (c === "23514") return "One of the values is outside the allowed range (check prices and dates).";
  if (c === "42501" || /row-level security|permission/i.test(m)) return "You don’t have permission to do that.";
  if (/size|exceeds|too large/i.test(m)) return "That file is too large.";
  return "Something went wrong. Please try again.";
}
export const isSessionError = (e) => /jwt|expired/i.test(String(e?.message || "")) || e?.code === "PGRST301";
