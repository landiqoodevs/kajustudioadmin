import { sb } from "./supabase-client.js";
/* Returns the user if signed in AND in the owners allowlist; null if no session; "denied" if signed in but not an owner. */
export async function currentOwner() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data, error } = await sb.from("owners").select("user_id").eq("user_id", session.user.id).maybeSingle();
  if (error) throw error;
  return data ? session.user : "denied";
}
export async function requireOwner() {
  let u;
  try { u = await currentOwner(); } catch (e) { location.replace("index.html?error=network"); return null; }
  if (!u) { location.replace("index.html?expired=1"); return null; }
  if (u === "denied") { await sb.auth.signOut(); location.replace("index.html?denied=1"); return null; }
  sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") location.replace("index.html?expired=1"); });
  return u;
}
export const signIn = (email, password) => sb.auth.signInWithPassword({ email, password });
export const logout = async () => { await sb.auth.signOut(); location.replace("index.html"); };
