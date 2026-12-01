import { configured, sb } from "./supabase-client.js";
import { requireOwner } from "./auth.js";
import { mountShell, toast } from "./ui.js";
import { setCurrency, friendly, isSessionError } from "./utils.js";
/* Every dashboard page calls boot(): config check -> session + owner check -> shell. If not allowed it redirects and never resolves, so the page code never runs. */
export async function boot(page) {
  if (!configured) { document.body.classList.remove("pending"); document.body.innerHTML = '<p class="setup-note">The dashboard is not connected yet. Add your Supabase URL and key in <code>js/config.js</code> (see supabase/SETUP.md).</p>'; return new Promise(() => {}); }
  const user = await requireOwner(); if (!user) return new Promise(() => {}); /* redirecting to login: stop this page quietly */
  const main = mountShell(page, user);
  try { const { data } = await sb.from("store_settings").select("currency").eq("id", 1).maybeSingle(); setCurrency(data?.currency); } catch {}
  document.body.classList.remove("pending"); return main;
}
/* Run a backend call; on failure show a friendly toast (never a fake success). Returns result or null. */
export async function run(p, fallbackMsg) {
  try { const r = await p; if (r?.error) throw r.error; return r; }
  catch (e) { if (isSessionError(e)) { toast("Your session has expired. Please sign in again.", "err"); setTimeout(() => location.replace("index.html?expired=1"), 1200); } else toast(fallbackMsg ? `${fallbackMsg} ${friendly(e)}` : friendly(e), "err"); console.warn(e); return null; }
}
