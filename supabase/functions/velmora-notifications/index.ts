import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? "";
const webhookSecret = Deno.env.get("VELMORA_NOTIFICATION_WEBHOOK_SECRET") ?? "";
const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
const resendFrom = Deno.env.get("RESEND_FROM_EMAIL") ?? "";
const firebaseAccountRaw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT") ?? "";
const siteUrl = (Deno.env.get("VELMORA_SITE_URL") ?? "https://velmora-six-woad.vercel.app").replace(/\/$/, "");
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const b64url = (value: string | Uint8Array) => {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
};
const pemBytes = (pem: string) => Uint8Array.from(atob(pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "")), c => c.charCodeAt(0));

async function firebaseAccessToken(account: Record<string, string>) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const unsigned = header + "." + claim;
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(account.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const assertion = unsigned + "." + b64url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error("Firebase OAuth authentication failed.");
  return String(result.access_token);
}
function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

async function sendEmail(row: Record<string, any>) {
  if (!resendKey || !resendFrom || !row.recipient_email) throw new Error("Resend is not configured: add RESEND_API_KEY and RESEND_FROM_EMAIL.");
  const payload = row.payload ?? {};
  const href = siteUrl + String(payload.href ?? "/account");
  const html = `<div style="font-family:Arial,sans-serif;color:#171719;max-width:560px;margin:auto;padding:28px"><h2 style="color:#c9142d">Velmora</h2><h3>${escapeHtml(String(payload.title ?? "Account update"))}</h3><p>${escapeHtml(String(payload.body ?? ""))}</p><p><a href="${escapeHtml(href)}" style="display:inline-block;background:#c9142d;color:white;padding:12px 18px;text-decoration:none;border-radius:6px">View update</a></p><p style="color:#777;font-size:12px">You received this email about your Velmora account or order.</p></div>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: resendFrom, to: [row.recipient_email], subject: String(payload.title ?? "Velmora update"), html, headers: { "Idempotency-Key": row.idempotency_key } }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String(result.message ?? "Resend rejected the email."));
  return String(result.id ?? "");
}

async function sendPush(row: Record<string, any>) {
  if (!firebaseAccountRaw) throw new Error("Firebase is not configured: add FIREBASE_SERVICE_ACCOUNT.");
  const account = JSON.parse(firebaseAccountRaw) as Record<string, string>;
  const token = await firebaseAccessToken(account);
  const { data: devices, error } = await db!.from("notification_devices").select("id,token").eq("user_id", row.recipient_user_id).eq("enabled", true);
  if (error) throw error;
  if (!devices?.length) return "no_devices";
  const payload = row.payload ?? {};
  const target = siteUrl + String(payload.href ?? "/account");
  const results = await Promise.all(devices.map(async (device: { id: string; token: string }) => {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token: device.token, notification: { title: String(payload.title ?? "Velmora update"), body: String(payload.body ?? "") }, data: { href: target, notification_id: String(row.notification_id ?? "") }, webpush: { fcmOptions: { link: target } } } }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = JSON.stringify(result);
      if (detail.includes("UNREGISTERED") || detail.includes("INVALID_ARGUMENT")) {
        await db!.from("notification_devices").update({ enabled: false }).eq("id", device.id);
      }
      throw new Error("FCM delivery failed for one device.");
    }
    return String(result.name ?? "");
  }));
  return results.join(",");
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!webhookSecret || request.headers.get("x-velmora-notification-secret") !== webhookSecret) return json({ error: "Unauthorized notification webhook." }, 401);
  if (!db) return json({ error: "Notification database service is not configured." }, 503);

  const body = await request.json().catch(() => null) as Record<string, any> | null;
  const rowId = body?.record?.id ?? body?.id;
  if (typeof rowId !== "string") return json({ error: "Notification outbox row ID is required." }, 400);

  const { data: row, error: readError } = await db.from("notification_outbox").select("*").eq("id", rowId).maybeSingle();
  if (readError || !row) return json({ error: "Notification job not found." }, 404);
  if (row.status === "sent" || row.status === "skipped") return json({ ok: true, status: row.status });
  if (new Date(row.available_at).getTime() > Date.now()) return json({ ok: true, status: "waiting_for_retry_window" }, 202);
  if (row.status === "processing" && row.locked_at && Date.now() - new Date(row.locked_at).getTime() < 5 * 60_000) return json({ ok: true, status: "processing" }, 202);

  const { data: claimed, error: claimError } = await db.from("notification_outbox").update({ status: "processing", locked_at: new Date().toISOString(), attempts: Number(row.attempts) + 1, last_error: null }).eq("id", rowId).in("status", ["pending", "failed"]).select("id").maybeSingle();
  if (claimError || !claimed) return json({ ok: true, status: "already_claimed" }, 202);

  try {
    const providerId = row.channel === "email" ? await sendEmail(row) : await sendPush(row);
    const status = providerId === "no_devices" ? "skipped" : "sent";
    await db.from("notification_outbox").update({ status, provider_message_id: providerId === "no_devices" ? null : providerId, sent_at: status === "sent" ? new Date().toISOString() : null, locked_at: null, last_error: null }).eq("id", rowId);
    return json({ ok: true, status });
  } catch (error) {
    const attempts = Number(row.attempts) + 1;
    const delayMinutes = Math.min(60, Math.pow(2, Math.min(attempts, 5)));
    await db.from("notification_outbox").update({ status: "failed", locked_at: null, last_error: String(error instanceof Error ? error.message : "Delivery failed").slice(0, 500), available_at: new Date(Date.now() + delayMinutes * 60_000).toISOString() }).eq("id", rowId);
    return json({ error: "Notification delivery failed; it has been queued for retry." }, 202);
  }
});
