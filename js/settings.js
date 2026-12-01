import { boot, run } from "./core.js";
import { sb } from "./supabase-client.js";
import { $, toast, busy } from "./ui.js";
import { esc, setCurrency } from "./utils.js";
const main = await boot("settings");
const r = await run(sb.from("store_settings").select("*").eq("id", 1).maybeSingle()); const s = r?.data || {};
main.innerHTML = `<header class="ph"><div><h1>Store settings</h1><p class="mut">Contact details used by the storefront.</p></div></header>
<form id="f" class="card form" novalidate><label>Store name<input name="store_name" required maxlength="120" value="${esc(s.store_name || "Studio Cajue")}"></label>
<label>Instagram link<input name="instagram_url" type="url" placeholder="https://www.instagram.com/…" value="${esc(s.instagram_url)}"></label>
<label>WhatsApp number<input name="whatsapp_number" inputmode="tel" placeholder="917388658777" value="${esc(s.whatsapp_number)}"><small>Digits only, with country code and no “+” (e.g. 91 for India).</small></label>
<label>Contact email<input name="contact_email" type="email" value="${esc(s.contact_email)}"></label>
<label>Currency<select name="currency">${["INR", "USD", "EUR", "GBP"].map((c) => `<option ${c === (s.currency || "INR") ? "selected" : ""}>${c}</option>`).join("")}</select></label>
<p class="msg err" id="err" role="alert"></p><div class="row end"><button class="btn" id="save">Save settings</button></div></form>`;
$("#f").onsubmit = (e) => { e.preventDefault(); busy($("#save"), "Saving…", async () => {
  const f = e.target, err = $("#err"); err.textContent = ""; const v = (n) => f[n].value.trim();
  const wa = v("whatsapp_number").replace(/[\s+\-()]/g, "");
  if (!v("store_name")) return err.textContent = "Please enter the store name.";
  if (v("instagram_url") && !/^https:\/\/(www\.)?instagram\.com\/[\w.\-/?=&]+$/i.test(v("instagram_url"))) return err.textContent = "Enter a valid Instagram link starting with https://www.instagram.com/";
  if (wa && !/^\d{10,15}$/.test(wa)) return err.textContent = "The WhatsApp number must be 10–15 digits including the country code.";
  if (v("contact_email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("contact_email"))) return err.textContent = "Enter a valid email address.";
  const row = { id: 1, store_name: v("store_name"), instagram_url: v("instagram_url") || null, whatsapp_number: wa || null, contact_email: v("contact_email") || null, currency: f.currency.value };
  if (await run(sb.from("store_settings").upsert(row))) { setCurrency(row.currency); f.whatsapp_number.value = wa; toast("Settings saved."); } }); };
