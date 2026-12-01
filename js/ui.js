import { CFG } from "./config.js";
import { logout } from "./auth.js";
import { esc } from "./utils.js";
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function toast(msg, type = "ok") {
  let box = $("#toasts"); if (!box) { box = document.createElement("div"); box.id = "toasts"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
  const t = document.createElement("div"); t.className = "toast " + type; t.textContent = msg; box.append(t); setTimeout(() => t.remove(), type === "err" ? 7000 : 3500);
}
/* Disable a button while an async action runs (prevents double submit). */
export async function busy(btn, label, fn) {
  if (btn.disabled) return; const old = btn.textContent; btn.disabled = true; btn.textContent = label;
  try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
}
export function confirmDialog({ title, text, ok = "Confirm", danger = false }) {
  return new Promise((res) => {
    const d = document.createElement("dialog"); d.className = "modal";
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row end"><button class="btn ghost" value="no">Cancel</button><button class="btn ${danger ? "danger" : ""}" value="ok">${esc(ok)}</button></div></form>`;
    d.addEventListener("close", () => { res(d.returnValue === "ok"); d.remove(); }); document.body.append(d); d.showModal();
  });
}
/* Slide-in panel (native <dialog>: focus trap + Escape for free). */
export function openDrawer(title, html) {
  const d = document.createElement("dialog"); d.className = "drawer";
  d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button class="btn ghost sm" data-x aria-label="Close panel">Close</button></div><div class="db">${html}</div>`;
  d.addEventListener("close", () => d.remove()); d.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) d.close(); });
  document.body.append(d); d.showModal(); return { el: d, body: $(".db", d), close: () => d.close() };
}
const NAV = [["dashboard", "Overview"], ["products", "Products"], ["collections", "Collections"], ["announcements", "Announcements"], ["settings", "Settings"]];
export function mountShell(page, user) {
  document.body.insertAdjacentHTML("afterbegin", `<a class="skip" href="#main">Skip to content</a>
  <div class="top"><button class="btn ghost sm" id="nav-open" aria-label="Open menu" aria-expanded="false" aria-controls="side">Menu</button><b class="serif">studiocajue</b></div>
  <aside class="side" id="side"><div class="brand"><b class="serif">studiocajue</b><small>Owner dashboard</small></div>
  <nav aria-label="Main">${NAV.map(([p, l]) => `<a href="${p}.html" ${p === page ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
  <div class="foot"><a href="${esc(CFG.STORE_URL)}" target="_blank" rel="noopener">View store website ↗</a><small>${esc(user.email || "")}</small><button class="btn ghost sm" id="out">Log out</button></div></aside>
  <div class="scrim" id="scrim"></div><main id="main" tabindex="-1"></main>`);
  const side = $("#side"), set = (o) => { side.classList.toggle("open", o); $("#scrim").classList.toggle("on", o); $("#nav-open").setAttribute("aria-expanded", o); };
  $("#nav-open").onclick = () => set(true); $("#scrim").onclick = () => set(false); $("#out").onclick = logout;
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  return $("#main");
}
export const empty = (title, text, btn = "") => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${btn}</div>`;
export const badge = (t, cls) => `<span class="badge ${cls || t}">${esc(t.replace("_", " "))}</span>`;
