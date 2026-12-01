import { configured, sb } from "./supabase-client.js";
import { currentOwner, signIn } from "./auth.js";
import { friendly } from "./utils.js";
const $ = (s) => document.querySelector(s), msg = $("#msg"), q = new URLSearchParams(location.search);
const say = (t, c = "err") => { msg.textContent = t; msg.className = "msg " + c; };
const MAP = { denied: "This account isn’t authorised to manage the store.", expired: "Please sign in to continue.", network: "Can’t reach the server. Check your connection and try again." };
for (const k in MAP) if (q.has(k)) say(MAP[k], k === "expired" ? "ok" : "err");
if (!configured) { say("The dashboard isn’t connected yet. Add your Supabase details in js/config.js (see supabase/SETUP.md).", "err"); $("#login button.btn").disabled = true; }
else {
  const show = (id) => ["login", "reset", "newpw"].forEach((f) => ($("#" + f).hidden = f !== id));
  (async () => { try { if ((await currentOwner())?.id) location.replace("dashboard.html"); } catch {} })();
  sb.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") { show("newpw"); say("Choose a new password.", "ok"); } });
  $("#toggle").onclick = (e) => { const p = $("#password"), s = p.type === "password"; p.type = s ? "text" : "password"; e.target.textContent = s ? "Hide" : "Show"; e.target.setAttribute("aria-pressed", s); };
  $("#forgot").onclick = () => { show("reset"); say(""); }; $("#back").onclick = () => { show("login"); say(""); };
  $("#login").onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter || $("#login button.btn"); b.disabled = true; say("");
    try {
      const { error } = await signIn($("#email").value.trim(), $("#password").value);
      if (error) { say(/invalid login/i.test(error.message) ? "Incorrect email or password." : friendly(error)); return; }
      const u = await currentOwner();
      if (u === "denied") { await sb.auth.signOut(); say(MAP.denied); return; }
      location.replace("dashboard.html");
    } catch (err) { say(friendly(err)); } finally { b.disabled = false; }
  };
  $("#reset").onsubmit = async (e) => {
    e.preventDefault(); const b = $("#reset button.btn"); b.disabled = true;
    try { const { error } = await sb.auth.resetPasswordForEmail($("#remail").value.trim(), { redirectTo: location.origin + location.pathname }); if (error) throw error; say("If that email belongs to an account, a reset link has been sent.", "ok"); }
    catch (err) { say(friendly(err)); } finally { b.disabled = false; }
  };
  $("#newpw").onsubmit = async (e) => {
    e.preventDefault(); const p = $("#np").value; if (p.length < 8) return say("Use at least 8 characters.");
    const { error } = await sb.auth.updateUser({ password: p }); if (error) return say(friendly(error));
    say("Password updated. Signing you in…", "ok"); setTimeout(() => location.replace("dashboard.html"), 800);
  };
}
