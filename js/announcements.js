import { boot, run } from "./core.js";
import { sb } from "./supabase-client.js";
import { $, toast, busy, confirmDialog, openDrawer, empty, badge } from "./ui.js";
import { esc, fmt, toLocalInput } from "./utils.js";
const main = await boot("announcements");
main.innerHTML = `<header class="ph"><div><h1>Announcements</h1><p class="mut">Only active announcements appear on the store.</p></div><button class="btn" id="add">New announcement</button></header><div id="list"></div>`;
let items = [];
const state = (a) => !a.is_active ? "inactive" : a.ends_at && new Date(a.ends_at) < new Date() ? "expired" : a.starts_at && new Date(a.starts_at) > new Date() ? "scheduled" : "live";
async function load() {
  const r = await run(sb.from("announcements").select("*").order("created_at", { ascending: false })); if (!r) return $("#list").innerHTML = '<p class="err-note">Couldn’t load announcements.</p>'; items = r.data;
  $("#list").innerHTML = items.length ? `<div class="rows">${items.map((a, i) => `<div class="row-item"><span class="th type">${esc(a.type)}</span><span><b>${esc(a.title)}</b><small>${esc(a.message)}${a.ends_at ? ` · ends ${fmt(a.ends_at)}` : ""}</small></span><span>${badge(state(a), state(a) === "live" ? "published" : "draft")}</span>
    <span class="acts"><button class="btn ghost sm" data-a="tog" data-i="${i}">${a.is_active ? "Deactivate" : "Activate"}</button><button class="btn ghost sm" data-a="edit" data-i="${i}">Edit</button><button class="btn ghost sm danger-t" data-a="del" data-i="${i}">Delete</button></span></div>`).join("")}</div>`
    : empty("No announcements", "Create one for a launch, sale or general notice. You write the message.", '<button class="btn" data-a="new">Create an announcement</button>');
}
$("#list").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a, it = items[b.dataset.i];
  if (a === "new") edit(null); if (a === "edit") edit(it);
  if (a === "tog" && await run(sb.from("announcements").update({ is_active: !it.is_active }).eq("id", it.id))) { toast(it.is_active ? "Announcement deactivated." : "Announcement activated."); load(); }
  if (a === "del" && await confirmDialog({ title: "Delete this announcement?", text: `“${it.title}” will be removed permanently.`, ok: "Delete", danger: true }) && await run(sb.from("announcements").delete().eq("id", it.id))) { toast("Announcement deleted."); load(); }
});
$("#add").onclick = () => edit(null);
function edit(a) {
  const d = openDrawer(a ? "Edit announcement" : "New announcement", `<form id="f" novalidate>
  <label>Title<input name="title" required maxlength="120" value="${esc(a?.title)}"></label><label>Message<textarea name="message" rows="3" required maxlength="500">${esc(a?.message)}</textarea></label>
  <label>Type<select name="type">${[["general", "General"], ["sale", "Sale"], ["launch", "New launch"]].map(([v, l]) => `<option value="${v}" ${a?.type === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
  <div class="two"><label>Button text (optional)<input name="link_label" maxlength="40" value="${esc(a?.link_label)}"></label><label>Button link (optional)<input name="link_url" type="url" placeholder="https://…" value="${esc(a?.link_url)}"></label></div>
  <div class="two"><label>Starts (optional)<input name="starts_at" type="datetime-local" value="${toLocalInput(a?.starts_at)}"></label><label>Ends (optional)<input name="ends_at" type="datetime-local" value="${toLocalInput(a?.ends_at)}"></label></div>
  <label class="chk"><input type="checkbox" name="active" ${a?.is_active ? "checked" : ""}> Active (visible on the store)</label>
  <h3>Preview</h3><div class="ann" id="pv"></div><p class="msg err" id="err" role="alert"></p><div class="row end"><button type="button" class="btn ghost" data-x>Cancel</button><button class="btn" id="save">Save announcement</button></div></form>`);
  const f = $("#f", d.body), pv = () => { pv.el ||= $("#pv", d.body); pv.el.innerHTML = `<b>${esc(f.title.value) || "Title"}</b> <span>${esc(f.message.value) || "Your message appears here."}</span>${f.link_label.value ? ` <u>${esc(f.link_label.value)}</u>` : ""}`; pv.el.dataset.type = f.type.value; };
  f.addEventListener("input", pv); pv();
  f.onsubmit = (ev) => { ev.preventDefault(); busy($("#save", d.body), "Saving…", async () => {
    const err = $("#err", d.body); err.textContent = ""; const v = (n) => f[n].value.trim();
    if (!v("title") || !v("message")) return err.textContent = "Please enter a title and a message.";
    if (v("link_url") && !/^https?:\/\//i.test(v("link_url"))) return err.textContent = "The link must start with https://";
    if (v("link_url") && !v("link_label")) return err.textContent = "Add button text for the link.";
    const s = f.starts_at.value ? new Date(f.starts_at.value).toISOString() : null, en = f.ends_at.value ? new Date(f.ends_at.value).toISOString() : null;
    if (s && en && new Date(en) <= new Date(s)) return err.textContent = "The end date must be after the start date.";
    const row = { title: v("title"), message: v("message"), type: f.type.value, link_url: v("link_url") || null, link_label: v("link_label") || null, starts_at: s, ends_at: en, is_active: f.active.checked };
    if (await run(a ? sb.from("announcements").update(row).eq("id", a.id) : sb.from("announcements").insert(row))) { toast("Announcement saved."); d.close(); load(); } }); };
}
load(); if (new URLSearchParams(location.search).has("new")) edit(null);
