import { sb } from "./supabase-client.js";
import { CFG } from "./config.js";
const OK = ["image/jpeg", "image/png", "image/webp"], MAX = 1600;
export const publicUrl = (path) => path ? sb.storage.from(CFG.BUCKET).getPublicUrl(path).data.publicUrl : "";
/* Validate, then resize (max 1600px) and re-encode as WebP (JPEG fallback) so uploads stay small. Returns {blob, ext, url}. */
export async function prepareImage(file) {
  if (!OK.includes(file.type)) throw new Error("Only JPG, PNG or WebP images are allowed.");
  if (file.size > CFG.MAX_UPLOAD_MB * 1048576) throw new Error(`“${file.name}” is larger than ${CFG.MAX_UPLOAD_MB} MB.`);
  const bmp = await createImageBitmap(file), k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await new Promise((r) => c.toBlob(r, "image/webp", .85));
  if (!blob || blob.type !== "image/webp") blob = await new Promise((r) => c.toBlob(r, "image/jpeg", .88));
  return { blob, ext: blob.type === "image/webp" ? "webp" : "jpg", url: URL.createObjectURL(blob) };
}
export async function uploadImage(folder, img) {
  const path = `${folder}/${crypto.randomUUID()}.${img.ext}`;
  const { error } = await sb.storage.from(CFG.BUCKET).upload(path, img.blob, { contentType: img.blob.type, cacheControl: "31536000", upsert: false });
  if (error) throw error; return path;
}
export async function removeImages(paths) { if (!paths.length) return; const { error } = await sb.storage.from(CFG.BUCKET).remove(paths); if (error) throw error; }
export async function copyImage(from, folder) {
  const to = `${folder}/${crypto.randomUUID()}.${from.split(".").pop()}`;
  const { error } = await sb.storage.from(CFG.BUCKET).copy(from, to); if (error) throw error; return to;
}
