import { boot, run } from "./core.js";
import { sb } from "./supabase-client.js";
import { $, $$, toast, busy, confirmDialog, openDrawer, empty, badge } from "./ui.js";
import { esc, slugify, SLUG_RE } from "./utils.js";
import { prepareImage, uploadImage, removeImages, publicUrl } from "./storage.js";
const main = await boot("collections");
main.innerHTML = `<header class="ph"><div><h1>Collections</h1><p class="mut">Group your bags. Define the collections yourself.</p></div><button class="btn" id="add">New collection</button></header><div id="list"></div>`;
let items = [];
async function load() {
  const r = await run(sb.from("collections").select("*, products(id)").order("sort_order").order("created_at")); if (!r) return $("#list").innerHTML = '<p class="err-note">Couldn’t load collections.</p>';
  items = r.data; const l = $("#list");
  l.innerHTML = items.length ? `<div class="rows">${items.map((c, i) => `<div class="row-item"><span class="th">${c.image_path ? `<img src="${esc(publicUrl(c.image_path))}" alt="" width="48" height="60" loading="lazy">` : ""}</span>
    <span><b>${esc(c.name)}</b><small>${c.products.length} product${c.products.length === 1 ? "" : "s"} · /${esc(c.slug)}</small></span><span>${badge(c.is_published ? "published" : "draft")}</span>
    <span class="acts"><button class="btn ghost sm" data-a="up" data-i="${i}" aria-label="Move up" ${i ? "" : "disabled"}>↑</button><button class="btn ghost sm" data-a="down" data-i="${i}" aria-label="Move down" ${i < items.length - 1 ? "" : "disabled"}>↓</button>
    <button class="btn ghost sm" data-a="pub" data-i="${i}">${c.is_published ? "Unpublish" : "Publish"}</button><button class="btn ghost sm" data-a="edit" data-i="${i}">Edit</button><button class="btn ghost sm danger-t" data-a="del" data-i="${i}">Delete</button></span></div>`).join("")}</div>`
    : empty("No collections yet", "Create your first collection, then assign products to it.", '<button class="btn" data-a="new">Create a collection</button>');
}
$("#list").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a, c = items[b.dataset.i];
  if (a === "new") return edit(null); if (a === "edit") return edit(c);
  if (a === "pub") { if (await run(sb.from("collections").update({ is_published: !c.is_published }).eq("id", c.id))) { toast(c.is_published ? "Collection unpublished." : "Collection published."); load(); } }
  if (a === "up" || a === "down") { const i = +b.dataset.i, j = i + (a === "up" ? -1 : 1); [items[i], items[j]] = [items[j], items[i]];
    if (await normalise()) toast("Order updated."); load(); }
  if (a === "del" && await confirmDialog({ title: `Delete “${c.name}”?`, text: "The collection is removed. Its products are kept but become unassigned. This can’t be undone.", ok: "Delete collection", danger: true })) {
    if (await run(sb.from("collections").delete().eq("id", c.id))) { if (c.image_path) removeImages([c.image_path]).catch(() => {}); toast("Collection deleted."); load(); } }
});
async function normalise() { const rs = await run(Promise.all(items.map((c, i) => sb.from("collections").update({ sort_order: i * 10 }).eq("id", c.id))).then((r) => r.find((x) => x.error) || r[0])); return Boolean(rs); }
$("#add").onclick = () => edit(null);
async function edit(c) {
  const pr = await run(sb.from("products").select("id,name,collection_id").order("name").limit(500)); if (!pr) return;
  const d = openDrawer(c ? "Edit collection" : "New collection", `<form id="f" novalidate>
    <label>Name<input name="name" required maxlength="120" value="${esc(c?.name)}"></label><label>Slug<input name="slug" required value="${esc(c?.slug)}"><small>Lowercase letters, numbers and hyphens.</small></label>
    <label>Description<textarea name="description" rows="3">${esc(c?.description)}</textarea></label>
    <label>Image (optional)<input type="file" name="img" accept="image/jpeg,image/png,image/webp"></label><div id="pv">${c?.image_path ? `<img class="pv" src="${esc(publicUrl(c.image_path))}" alt="Current collection image">` : ""}</div>
    <label class="chk"><input type="checkbox" name="pub" ${c?.is_published ? "checked" : ""}> Published</label>
    <fieldset><legend>Products in this collection</legend><div class="checks">${pr.data.length ? pr.data.map((p) => `<label class="chk"><input type="checkbox" name="p" value="${p.id}" ${p.collection_id === c?.id && c ? "checked" : ""}> ${esc(p.name)}</label>`).join("") : '<p class="mut">No products yet.</p>'}</div><small>A product can belong to one collection.</small></fieldset>
    <p class="msg err" id="err" role="alert"></p><div class="row end"><button type="button" class="btn ghost" data-x>Cancel</button><button class="btn" id="save">Save collection</button></div></form>`);
  const f = $("#f", d.body); let slugTouched = Boolean(c); f.slug.oninput = () => (slugTouched = true); f.name.oninput = () => { if (!slugTouched) f.slug.value = slugify(f.name.value); };
  let img = null; f.img.onchange = async () => { try { img = await prepareImage(f.img.files[0]); $("#pv", d.body).innerHTML = `<img class="pv" src="${img.url}" alt="New image preview">`; } catch (e) { img = null; f.img.value = ""; $("#err", d.body).textContent = e.message; } };
  f.onsubmit = (ev) => { ev.preventDefault(); busy($("#save", d.body), "Saving…", async () => {
    const err = $("#err", d.body); err.textContent = ""; const name = f.name.value.trim(), slug = f.slug.value.trim();
    if (!name) return err.textContent = "Please enter a name."; if (!SLUG_RE.test(slug)) return err.textContent = "The slug can only contain lowercase letters, numbers and single hyphens.";
    const row = { name, slug, description: f.description.value.trim() || null, is_published: f.pub.checked }; let oldImg = null;
    if (img) { try { row.image_path = await uploadImage("collections", img); oldImg = c?.image_path; } catch (e) { return toast("Image upload failed. Nothing was changed.", "err"); } }
    if (!c) row.sort_order = items.length ? Math.max(...items.map((x) => x.sort_order)) + 10 : 0;
    const r = await run(c ? sb.from("collections").update(row).eq("id", c.id).select("id").single() : sb.from("collections").insert(row).select("id").single()); if (!r) return;
    const id = r.data.id, chosen = $$('input[name=p]:checked', f).map((x) => x.value);
    const rel = await run(sb.from("products").update({ collection_id: null }).eq("collection_id", id)); if (!rel) return;
    if (chosen.length && !await run(sb.from("products").update({ collection_id: id }).in("id", chosen))) return;
    if (oldImg) removeImages([oldImg]).catch(() => {}); toast("Collection saved."); d.close(); load(); }); };
}
load(); if (new URLSearchParams(location.search).has("new")) edit(null);
