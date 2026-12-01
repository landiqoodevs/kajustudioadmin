import { boot, run } from "./core.js";
import { sb } from "./supabase-client.js";
import { CFG } from "./config.js";
import { $, $$, toast, busy, confirmDialog, openDrawer, empty, badge } from "./ui.js";
import { esc, slugify, SLUG_RE, money, fmt, debounce } from "./utils.js";
import { prepareImage, uploadImage, removeImages, copyImage, publicUrl } from "./storage.js";
const main = await boot("products");
const st = { page: 0, q: "", col: "", status: "", avail: "" }; let collections = [], rows = [];
main.innerHTML = `<header class="ph"><div><h1>Products</h1><p class="mut" id="sub"></p></div><button class="btn" id="add">Add product</button></header>
<div class="bar"><input id="q" type="search" placeholder="Search name or slug" aria-label="Search products"><select id="fc" aria-label="Filter by collection"></select>
<select id="fs" aria-label="Filter by status"><option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="unpublished">Unpublished</option></select>
<select id="fa" aria-label="Filter by availability"><option value="">Any availability</option><option value="available">Available</option><option value="sold_out">Sold out</option></select></div>
<div id="list" aria-live="polite"></div><div class="pager" id="pager"></div>`;
const cover = (p) => [...(p.product_images || [])].sort((a, b) => b.is_cover - a.is_cover || a.sort_order - b.sort_order)[0];
async function loadCols() { const r = await run(sb.from("collections").select("id,name").order("sort_order")); collections = r?.data || []; $("#fc").innerHTML = '<option value="">All collections</option>' + collections.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(""); }
async function load() {
  $("#list").innerHTML = '<p class="mut">Loading…</p>';
  let q = sb.from("products").select("*, collections(name), product_images(id,path,alt_text,is_cover,sort_order)", { count: "exact" });
  const t = st.q.replace(/[,()%*]/g, " ").trim(); if (t) q = q.or(`name.ilike.%${t}%,slug.ilike.%${t}%`);
  if (st.col) q = q.eq("collection_id", st.col); if (st.status) q = q.eq("status", st.status); if (st.avail) q = q.eq("availability", st.avail);
  const from = st.page * CFG.PAGE_SIZE, r = await run(q.order("sort_order").order("updated_at", { ascending: false }).range(from, from + CFG.PAGE_SIZE - 1));
  if (!r) return $("#list").innerHTML = '<p class="err-note">Couldn’t load products. <button class="link" id="retry">Try again</button></p>';
  rows = r.data; const n = r.count ?? rows.length, filtered = t || st.col || st.status || st.avail;
  $("#sub").textContent = `${n} product${n === 1 ? "" : "s"}`;
  $("#list").innerHTML = rows.length ? `<div class="rows">${rows.map((p, i) => { const c = cover(p);
    return `<div class="row-item prod"><span class="th">${c ? `<img src="${esc(publicUrl(c.path))}" alt="${esc(c.alt_text || "")}" width="48" height="60" loading="lazy">` : ""}</span>
    <span><b>${esc(p.name)}</b><small>${p.collections ? esc(p.collections.name) : "No collection"} · updated ${fmt(p.updated_at)}</small></span>
    <span class="price">${p.sale_price != null ? `<s>${money(p.price)}</s> ${money(p.sale_price)}` : money(p.price)}</span><span>${badge(p.status)} ${badge(p.availability)}</span>
    <span class="acts"><button class="btn ghost sm" data-a="edit" data-i="${i}">Edit</button><details class="more"><summary class="btn ghost sm" aria-label="More actions for ${esc(p.name)}">More</summary><div class="menu">
    <button data-a="dup" data-i="${i}">Duplicate</button><button data-a="${p.status === "published" ? "unpub" : "pub"}" data-i="${i}">${p.status === "published" ? "Unpublish" : "Publish"}</button>
    <button data-a="avail" data-i="${i}">${p.availability === "sold_out" ? "Mark available" : "Mark sold out"}</button><button class="danger-t" data-a="del" data-i="${i}">Delete</button></div></details></span></div>`; }).join("")}</div>`
    : filtered ? empty("No matching products", "Try a different search or clear the filters.") : empty("No products yet", "Add your first product to start building the store.", '<button class="btn" data-a="new">Add your first product</button>');
  const pages = Math.max(1, Math.ceil(n / CFG.PAGE_SIZE));
  $("#pager").innerHTML = pages > 1 ? `<button class="btn ghost sm" data-pg="-1" ${st.page ? "" : "disabled"}>Previous</button><span>Page ${st.page + 1} of ${pages}</span><button class="btn ghost sm" data-pg="1" ${st.page < pages - 1 ? "" : "disabled"}>Next</button>` : "";
}
const reset = () => { st.page = 0; load(); };
$("#q").addEventListener("input", debounce((e) => { st.q = e.target.value; reset(); }));
[["fc", "col"], ["fs", "status"], ["fa", "avail"]].forEach(([id, k]) => $("#" + id).addEventListener("change", (e) => { st[k] = e.target.value; reset(); }));
$("#pager").addEventListener("click", (e) => { const b = e.target.closest("[data-pg]"); if (b) { st.page += +b.dataset.pg; load(); } });
$("#add").onclick = () => edit(null);
const setField = async (p, patch, msg) => { if (await run(sb.from("products").update(patch).eq("id", p.id))) { toast(msg); load(); } };
$("#list").addEventListener("click", async (e) => {
  if (e.target.id === "retry") return load(); const b = e.target.closest("[data-a]"); if (!b) return; $$("details.more").forEach((d) => (d.open = false));
  const a = b.dataset.a, p = rows[b.dataset.i];
  if (a === "new") edit(null); else if (a === "edit") edit(p);
  else if (a === "pub") setField(p, { status: "published" }, "Product published."); else if (a === "unpub") setField(p, { status: "unpublished" }, "Product unpublished.");
  else if (a === "avail") setField(p, { availability: p.availability === "sold_out" ? "available" : "sold_out" }, p.availability === "sold_out" ? "Marked available." : "Marked sold out.");
  else if (a === "dup") dup(p); else if (a === "del") del(p);
});
async function del(p) {
  if (!await confirmDialog({ title: `Delete “${p.name}”?`, text: "This permanently deletes the product and its images. This can’t be undone.", ok: "Delete product", danger: true })) return;
  if (!await run(sb.from("products").delete().eq("id", p.id), "Couldn’t delete the product.")) return;
  try { await removeImages((p.product_images || []).map((i) => i.path)); } catch { toast("Product deleted, but some image files couldn’t be removed.", "err"); }
  toast("Product deleted."); load();
}
async function dup(p) {
  const { id, created_at, updated_at, collections: _c, product_images, ...rest } = p;
  const r = await run(sb.from("products").insert({ ...rest, name: p.name + " (copy)", slug: `${p.slug}-copy-${Math.random().toString(36).slice(2, 6)}`, status: "draft" }).select("id").single(), "Couldn’t duplicate."); if (!r) return;
  try { for (const im of [...product_images].sort((a, b) => a.sort_order - b.sort_order)) { const path = await copyImage(im.path, `products/${r.data.id}`);
    const x = await sb.from("product_images").insert({ product_id: r.data.id, path, alt_text: im.alt_text, sort_order: im.sort_order, is_cover: im.is_cover }); if (x.error) throw x.error; }
    toast("Duplicated as a draft."); } catch (err) { console.error(err); toast("Duplicated, but some images couldn’t be copied. Please re-add them.", "err"); } load();
}
/* ---------- add / edit drawer ---------- */
function edit(p) {
  let cur = p?.id || null, imgs = [...(p?.product_images || [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ id: i.id, path: i.path, url: publicUrl(i.path), alt: i.alt_text || "", cover: i.is_cover })), removed = [];
  const o = (v, l, s) => `<option value="${v}" ${s === v ? "selected" : ""}>${l}</option>`;
  const d = openDrawer(p ? "Edit product" : "Add product", `<form id="f" novalidate>
  <label>Product name<input name="name" required maxlength="160" value="${esc(p?.name)}"></label>
  <label>Slug (web address)<input name="slug" required value="${esc(p?.slug)}"><small>Lowercase letters, numbers and hyphens. Must be unique.</small></label>
  <label>Short description<input name="short_description" maxlength="200" value="${esc(p?.short_description)}"></label>
  <label>Full description<textarea name="description" rows="5">${esc(p?.description)}</textarea></label>
  <div class="two"><label>Regular price<input name="price" type="number" min="0" step="0.01" inputmode="decimal" required value="${p?.price ?? ""}"></label><label>Sale price (optional)<input name="sale_price" type="number" min="0" step="0.01" inputmode="decimal" value="${p?.sale_price ?? ""}"></label></div>
  <p class="pp" id="pp"></p>
  <div class="two"><label>Status<select name="status">${o("draft", "Draft", p?.status)}${o("published", "Published", p?.status)}${o("unpublished", "Unpublished", p?.status)}</select></label>
  <label>Availability<select name="availability">${o("available", "Available", p?.availability)}${o("sold_out", "Sold out", p?.availability)}</select></label></div>
  <div class="two"><label>Collection<select name="collection_id"><option value="">None</option>${collections.map((c) => o(c.id, esc(c.name), p?.collection_id)).join("")}</select></label>
  <label>Display order<input name="sort_order" type="number" step="1" value="${p?.sort_order ?? 0}"><small>Lower numbers show first.</small></label></div>
  <label class="chk"><input type="checkbox" name="is_featured" ${p?.is_featured ? "checked" : ""}> Featured product</label>
  <fieldset><legend>Images</legend><input type="file" id="files" accept="image/jpeg,image/png,image/webp" multiple aria-label="Add images"><small>JPG, PNG or WebP. Images are resized automatically. The cover image is shown first.</small><div id="imgs" class="imgs"></div></fieldset>
  <p class="msg err" id="err" role="alert"></p><div class="row end"><button type="button" class="btn ghost" data-x>Cancel</button><button class="btn" id="save">Save product</button></div></form>`);
  const f = $("#f", d.body), err = $("#err", d.body); let slugTouched = Boolean(p);
  f.slug.oninput = () => (slugTouched = true); f.name.oninput = () => { if (!slugTouched) f.slug.value = slugify(f.name.value); };
  const pp = () => { const a = parseFloat(f.price.value), s = parseFloat(f.sale_price.value); $("#pp", d.body).innerHTML = isNaN(a) ? "" : f.sale_price.value !== "" && !(s >= 0 && s < a) ? '<span class="bad">The sale price must be lower than the regular price.</span>' : f.sale_price.value !== "" ? `Shows as <s>${money(a)}</s> <b>${money(s)}</b>` : `Shows as <b>${money(a)}</b>`; }; f.price.oninput = f.sale_price.oninput = pp; pp();
  const drawImgs = () => { $("#imgs", d.body).innerHTML = imgs.map((m, i) => `<div class="img"><img src="${esc(m.url)}" alt="" width="72" height="90"><div><input data-alt="${i}" placeholder="Alt text (describe the image)" aria-label="Alt text for image ${i + 1}" value="${esc(m.alt)}">
    <div class="row"><label class="chk"><input type="radio" name="cov" data-cov="${i}" ${m.cover ? "checked" : ""}> Cover</label><button type="button" class="btn ghost sm" data-m="up" data-i="${i}" aria-label="Move image up" ${i ? "" : "disabled"}>↑</button><button type="button" class="btn ghost sm" data-m="down" data-i="${i}" aria-label="Move image down" ${i < imgs.length - 1 ? "" : "disabled"}>↓</button>
    <label class="btn ghost sm">Replace<input type="file" hidden data-rep="${i}" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="btn ghost sm danger-t" data-m="rm" data-i="${i}">Remove</button></div></div></div>`).join(""); };
  drawImgs();
  const addFiles = async (files, at) => { err.textContent = ""; for (const file of files) { try { const x = await prepareImage(file); const m = { file: x, url: x.url, alt: "", cover: false };
    if (at != null) { if (imgs[at].id) removed.push({ id: imgs[at].id, path: imgs[at].path }); m.alt = imgs[at].alt; m.cover = imgs[at].cover; imgs[at] = m; } else imgs.push(m); } catch (e) { err.textContent = e.message; } } drawImgs(); };
  $("#files", d.body).onchange = (e) => { addFiles([...e.target.files]); e.target.value = ""; };
  $("#imgs", d.body).addEventListener("input", (e) => { if (e.target.dataset.alt != null) imgs[e.target.dataset.alt].alt = e.target.value; });
  $("#imgs", d.body).addEventListener("change", (e) => { const t = e.target; if (t.dataset.cov != null) imgs.forEach((m, i) => (m.cover = i === +t.dataset.cov)); if (t.dataset.rep != null) { addFiles([t.files[0]], +t.dataset.rep); } });
  $("#imgs", d.body).addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (!b) return; const i = +b.dataset.i, m = b.dataset.m;
    if (m === "rm") { if (imgs[i].id) removed.push({ id: imgs[i].id, path: imgs[i].path }); imgs.splice(i, 1); } else { const j = i + (m === "up" ? -1 : 1); [imgs[i], imgs[j]] = [imgs[j], imgs[i]]; } drawImgs(); });
  f.onsubmit = (ev) => { ev.preventDefault(); const btn = $("#save", d.body); busy(btn, "Saving…", async () => {
    err.textContent = ""; const v = (n) => f[n].value.trim(), price = parseFloat(v("price")), sale = v("sale_price") === "" ? null : parseFloat(v("sale_price"));
    if (!v("name")) return err.textContent = "Please enter a product name."; if (!SLUG_RE.test(v("slug"))) return err.textContent = "The slug can only contain lowercase letters, numbers and single hyphens.";
    if (isNaN(price) || price < 0) return err.textContent = "Enter a valid regular price."; if (sale != null && (isNaN(sale) || sale < 0 || sale >= price)) return err.textContent = "The sale price must be lower than the regular price.";
    if (!Number.isInteger(+f.sort_order.value)) return err.textContent = "Display order must be a whole number.";
    const row = { name: v("name"), slug: v("slug"), short_description: v("short_description") || null, description: v("description") || null, price, sale_price: sale, status: f.status.value, availability: f.availability.value, collection_id: f.collection_id.value || null, is_featured: f.is_featured.checked, sort_order: +f.sort_order.value };
    const r = await run(cur ? sb.from("products").update(row).eq("id", cur).select("id").single() : sb.from("products").insert(row).select("id").single(), "Couldn’t save the product."); if (!r) return; cur = r.data.id;
    if (imgs.length && !imgs.some((m) => m.cover)) imgs[0].cover = true;
    if (removed.length && !await run(sb.from("product_images").delete().in("id", removed.map((x) => x.id)), "Couldn’t remove images.")) return;
    const done = removed.splice(0); if (!await run(sb.from("product_images").update({ is_cover: false }).eq("product_id", cur))) return;
    const total = imgs.filter((m) => m.file).length; let n = 0;
    for (let i = 0; i < imgs.length; i++) { const m = imgs[i], base = { alt_text: m.alt.trim(), sort_order: i, is_cover: m.cover };
      if (m.file) { btn.textContent = `Uploading image ${++n} of ${total}…`; let path; try { path = await uploadImage(`products/${cur}`, m.file); } catch (e) { console.warn(e); err.textContent = "The product was saved, but an image failed to upload. Check it and press Save again."; load(); return; }
        const x = await run(sb.from("product_images").insert({ product_id: cur, path, ...base }).select("id").single()); if (!x) { removeImages([path]).catch(() => {}); err.textContent = "The product was saved, but an image couldn’t be recorded. Press Save again."; return; } Object.assign(m, { id: x.data.id, path, file: null }); }
      else if (!await run(sb.from("product_images").update(base).eq("id", m.id))) return; }
    try { await removeImages(done.map((x) => x.path)); } catch { toast("Saved, but some old image files couldn’t be removed.", "err"); }
    toast("Product saved."); d.close(); load(); }); };
}
(async () => { await loadCols(); await load(); const q = new URLSearchParams(location.search);
  if (q.has("new")) edit(null); else if (q.get("edit")) { const r = await run(sb.from("products").select("*, product_images(id,path,alt_text,is_cover,sort_order)").eq("id", q.get("edit")).maybeSingle()); if (r?.data) edit(r.data); else toast("That product no longer exists.", "err"); } })();
