import { boot, run } from "./core.js";
import { sb } from "./supabase-client.js";
import { CFG } from "./config.js";
import { empty, badge } from "./ui.js";
import { esc, money, fmt } from "./utils.js";
import { publicUrl } from "./storage.js";
const main = await boot("dashboard");
main.innerHTML = `<header class="ph"><div><h1>Overview</h1><p class="mut">Live figures from your store database.</p></div></header><div id="content"><p class="mut">Loading…</p></div>`;
const count = (t, f) => { let q = sb.from(t).select("id", { count: "exact", head: true }); return f ? f(q) : q; };
const now = new Date().toISOString();
const [total, pub, draft, sold, ann, recent] = await Promise.all([
  run(count("products")), run(count("products", (q) => q.eq("status", "published"))), run(count("products", (q) => q.eq("status", "draft"))),
  run(count("products", (q) => q.eq("availability", "sold_out"))),
  run(count("announcements", (q) => q.eq("is_active", true).or(`ends_at.is.null,ends_at.gt.${now}`))),
  run(sb.from("products").select("id,name,price,sale_price,status,availability,updated_at,product_images(path,is_cover,sort_order)").order("updated_at", { ascending: false }).limit(6))]);
const c = $ => $?.count ?? "–", box = document.getElementById("content");
if (!total) box.innerHTML = `<p class="err-note">Couldn’t load the overview. Please refresh.</p>`;
else {
  const cards = [["Total products", c(total)], ["Published", c(pub)], ["Drafts", c(draft)], ["Sold out", c(sold)], ["Active announcements", c(ann)]];
  const rows = recent?.data || [];
  box.innerHTML = `<section class="cards">${cards.map(([l, v]) => `<div class="card stat"><span>${l}</span><b class="serif">${v}</b></div>`).join("")}</section>
  <section class="qa"><h2>Quick actions</h2><div class="row"><a class="btn" href="products.html?new=1">Add new product</a><a class="btn ghost" href="collections.html">Manage collections</a><a class="btn ghost" href="announcements.html?new=1">Create announcement</a><a class="btn ghost" href="${esc(CFG.STORE_URL)}" target="_blank" rel="noopener">View store website ↗</a></div></section>
  <section><h2>Recently updated</h2>${rows.length ? `<div class="rows">${rows.map((p) => { const im = [...(p.product_images || [])].sort((a, b) => b.is_cover - a.is_cover || a.sort_order - b.sort_order)[0];
    return `<a class="mini" href="products.html?edit=${p.id}"><span class="th">${im ? `<img src="${esc(publicUrl(im.path))}" alt="" loading="lazy" width="48" height="60">` : ""}</span><span><b>${esc(p.name)}</b><small>${money(p.sale_price ?? p.price)} · ${fmt(p.updated_at)}</small></span><span>${badge(p.status)} ${badge(p.availability)}</span></a>`; }).join("")}</div>`
    : empty("No products yet", "Add your first product to see it here.", '<a class="btn" href="products.html?new=1">Add your first product</a>')}</section>`;
}
