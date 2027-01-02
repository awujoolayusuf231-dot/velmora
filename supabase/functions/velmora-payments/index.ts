import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLISHABLE_KEYS = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
const PUBLISHABLE_KEY = PUBLISHABLE_KEYS.default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET_KEYS = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const ADMIN_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? SECRET_KEYS.default ?? "";
const PAYSTACK_SECRET_KEY = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
const PAYSTACK_WEBHOOK_SECRET = Deno.env.get("PAYSTACK_WEBHOOK_SECRET") ?? "";
const SITE_URL = (Deno.env.get("VELMORA_SITE_URL") ?? "https://velmora-six-woad.vercel.app").replace(/\/$/, "");
const encoder = new TextEncoder();

const admin = SUPABASE_URL && ADMIN_KEY
  ? createClient(SUPABASE_URL, ADMIN_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function getFrontendOrigin(origin: string) {
  if (origin === SITE_URL || origin === "http://localhost:3000") return origin;
  try {
    const host = new URL(origin).hostname;
    if (host.endsWith(".vercel.app") && (host.startsWith("velmora-") || host === "velmora.vercel.app")) return origin;
  } catch { /* Use the configured production origin for unknown origins. */ }
  return SITE_URL;
}

function json(data: unknown, status = 200, origin = "") {
  const allowedOrigin = getFrontendOrigin(origin);
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

function hex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function hmacSha512(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

async function verifyWebhookSignature(rawBody: string, request: Request) {
  const modern = request.headers.get("paystack-signature");
  if (modern && PAYSTACK_WEBHOOK_SECRET) {
    let timestamp: number | null = null;
    const signatures: string[] = [];
    for (const part of modern.split(",")) {
      const separator = part.indexOf("=");
      if (separator < 0) continue;
      const key = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();
      if (key === "t") {
        if (timestamp !== null || !/^\d+$/.test(value)) return false;
        timestamp = Number(value);
      } else if (key === "v1") {
        const colon = value.indexOf(":");
        if (colon >= 0) signatures.push(value.slice(colon + 1));
      }
    }
    if (timestamp === null || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300 || signatures.length === 0) return false;
    const expected = await hmacSha512(PAYSTACK_WEBHOOK_SECRET, `${timestamp}.${rawBody}`);
    return signatures.some((signature) => constantTimeEqual(signature.toLowerCase(), expected));
  }

  const legacy = request.headers.get("x-paystack-signature");
  if (legacy && PAYSTACK_SECRET_KEY) {
    const expected = await hmacSha512(PAYSTACK_SECRET_KEY, rawBody);
    return constantTimeEqual(legacy.toLowerCase(), expected);
  }
  return false;
}

async function paystackVerify(reference: string) {
  if (!PAYSTACK_SECRET_KEY) throw new Error("Paystack server credentials are not configured.");
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status || !result?.data) {
    throw new Error("Paystack could not verify this transaction.");
  }
  return result.data;
}

function safePaymentPayload(data: Record<string, unknown>) {
  return {
    status: data.status,
    reference: data.reference,
    amount: data.amount,
    currency: data.currency,
    channel: data.channel,
    gateway_response: data.gateway_response,
    paid_at: data.paid_at,
    fees: data.fees,
    transaction_id: data.id,
  };
}

async function settleVerifiedTransaction(reference: string, data: Record<string, unknown>) {
  if (!admin) throw new Error("Payment database service is not configured.");
  const { data: payment, error: paymentError } = await admin
    .from("payments")
    .select("id,order_id,amount,currency,status,provider_reference")
    .eq("provider", "paystack")
    .eq("provider_reference", reference)
    .maybeSingle();
  if (paymentError || !payment) throw new Error("Payment reference was not found in Velmora.");

  const { data: order, error: orderError } = await admin
    .from("orders")
    .select("id,user_id,customer_email,total,currency")
    .eq("id", payment.order_id)
    .maybeSingle();
  if (orderError || !order) throw new Error("The related order could not be found.");

  if (data.reference !== reference || data.status !== "success") {
    throw new Error("Paystack has not confirmed a successful payment.");
  }
  const amount = Number(data.amount);
  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (!Number.isSafeInteger(amount) || amount !== expectedAmount || Number(order.total) !== Number(payment.amount)) {
    throw new Error("The verified payment amount does not match the order.");
  }
  if (String(data.currency).toUpperCase() !== "NGN" || payment.currency !== "NGN" || order.currency !== "NGN") {
    throw new Error("The verified payment currency does not match the order.");
  }
  const verifiedEmail = String((data.customer as Record<string, unknown> | undefined)?.email ?? "").toLowerCase();
  if (verifiedEmail && verifiedEmail !== String(order.customer_email).toLowerCase()) {
    throw new Error("The verified payer email does not match the order.");
  }

  const { data: settled, error: settleError } = await admin.rpc("finalize_velmora_payment", {
    p_reference: reference,
    p_amount_kobo: amount,
    p_currency: "NGN",
    p_provider_payload: safePaymentPayload(data),
  });
  if (settleError) throw new Error("Payment was verified, but Velmora could not finish order settlement. Please contact support with your order reference.");
  return settled as Record<string, unknown>;
}

async function handleInitialize(userId: string, body: Record<string, unknown>, origin: string) {
  if (!admin) return { error: "Payment service is not configured." , status: 503 };
  if (!PAYSTACK_SECRET_KEY) return { error: "Paystack test credentials have not been added yet.", status: 503 };
  const orderId = typeof body.order_id === "string" ? body.order_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return { error: "A valid order ID is required.", status: 400 };

  const reference = `VLM-${crypto.randomUUID().replaceAll("-", "").toUpperCase()}`;
  const { data: attempt, error: beginError } = await admin.rpc("begin_velmora_payment", {
    p_order_id: orderId,
    p_user_id: userId,
    p_reference: reference,
  });
  if (beginError || !attempt) return { error: beginError?.message ?? "Unable to start payment for this order.", status: 400 };

  // A pending attempt is a payment lock, not a reusable checkout link.
  // Re-opening Paystack while the first attempt is unresolved can debit a
  // customer twice. Return its reference so the client can verify status only.
  if (attempt.reused_existing === true) {
    return {
      data: {
        payment_pending: true,
        reference: attempt.reference,
        order_id: attempt.order_id,
        order_number: attempt.order_number,
        message: "A payment attempt is already in progress. Verify its status before trying another payment.",
      },
      status: 202,
    };
  }

  const amountKobo = Math.round(Number(attempt.amount) * 100);
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    await admin.from("payments").update({ status: "failed" }).eq("id", attempt.payment_id);
    return { error: "The order amount is invalid for payment.", status: 400 };
  }

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      email: attempt.email,
      amount: String(amountKobo),
      currency: "NGN",
      reference,
      callback_url: `${getFrontendOrigin(origin)}/payment/callback`,
      metadata: {
        order_id: attempt.order_id,
        order_number: attempt.order_number,
        payment_id: attempt.payment_id,
        custom_fields: [
          { display_name: "Velmora Order", variable_name: "order_number", value: attempt.order_number },
        ],
      },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status || !result?.data?.authorization_url) {
    // Do not release the payment lock on an ambiguous gateway response.
    // Paystack may have created a transaction even if our request timed out
    // or its response was lost. The customer must verify this reference first.
    await admin.from("payments").update({
      provider_payload: {
        initialization_response_uncertain: true,
        http_status: response.status,
        gateway_message: typeof result?.message === "string" ? result.message.slice(0, 180) : null,
      },
    }).eq("id", attempt.payment_id);
    return {
      data: {
        payment_pending: true,
        reference,
        order_id: attempt.order_id,
        order_number: attempt.order_number,
        message: "We could not confirm whether Paystack started this payment. Do not pay again. Check the payment status first.",
      },
      status: 202,
    };
  }

  await admin.from("payments").update({
    provider_payload: { authorization_url_created: true, authorization_url: result.data.authorization_url, access_code: result.data.access_code ?? null },
  }).eq("id", attempt.payment_id);

  return {
    data: {
      authorization_url: result.data.authorization_url,
      reference,
      order_id: attempt.order_id,
      order_number: attempt.order_number,
    },
    status: 200,
  };
}

async function handleVerify(userId: string, body: Record<string, unknown>) {
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!reference || reference.length > 100) return { error: "A valid payment reference is required.", status: 400 };
  if (!admin || !PAYSTACK_SECRET_KEY) return { error: "Paystack payment verification is not configured yet.", status: 503 };

  const { data: payment, error } = await admin
    .from("payments")
    .select("id,order_id,provider_reference")
    .eq("provider", "paystack")
    .eq("provider_reference", reference)
    .maybeSingle();
  if (error || !payment) return { error: "This payment reference does not exist.", status: 404 };

  const { data: order, error: orderError } = await admin
    .from("orders")
    .select("id,user_id")
    .eq("id", payment.order_id)
    .maybeSingle();
  if (orderError || !order || order.user_id !== userId) return { error: "This payment does not belong to your account.", status: 403 };

  const verified = await paystackVerify(reference);
  if (verified.reference !== reference) return { error: "Paystack returned a different transaction reference.", status: 400 };
  if (verified.status !== "success") {
    if (["failed", "abandoned"].includes(String(verified.status))) {
      await admin.from("payments").update({
        status: "failed",
        provider_payload: { status: verified.status, gateway_response: verified.gateway_response ?? null },
      }).eq("id", payment.id).eq("status", "pending");
    }
    return { data: { paid: false, status: verified.status, order_id: order.id }, status: 200 };
  }

  const settled = await settleVerifiedTransaction(reference, verified);
  return { data: settled, status: 200 };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") return json({ ok: true }, 200, origin);
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);

  let rawBody = "";
  try { rawBody = await request.text(); } catch { return json({ error: "Invalid request body." }, 400, origin); }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch { return json({ error: "Invalid JSON payload." }, 400, origin); }

  // Paystack webhooks have no customer session. Verify their signature and then
  // independently verify the transaction with Paystack before settling anything.
  if (typeof body.event === "string") {
    if (!await verifyWebhookSignature(rawBody, request)) return json({ error: "Invalid webhook signature." }, 401, origin);
    if (body.event !== "charge.success") return json({ received: true, ignored: true }, 200, origin);
    const data = body.data as Record<string, unknown> | undefined;
    const reference = typeof data?.reference === "string" ? data.reference : "";
    if (!reference) return json({ error: "Webhook transaction reference is missing." }, 400, origin);
    try {
      const verified = await paystackVerify(reference);
      if (verified.status !== "success" || verified.reference !== reference) return json({ received: true, ignored: true }, 200, origin);
      await settleVerifiedTransaction(reference, verified);
      return json({ received: true }, 200, origin);
    } catch {
      // A non-2xx response asks Paystack to retry the event.
      return json({ error: "Webhook could not be settled; Paystack may retry." }, 500, origin);
    }
  }

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || !SUPABASE_URL || !PUBLISHABLE_KEY) return json({ error: "Sign in to continue." }, 401, origin);

  const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401, origin);

  const action = body.action;
  if (action === "status") {
    return json({
      data: {
        configured: Boolean(PAYSTACK_SECRET_KEY && admin),
        mode: PAYSTACK_SECRET_KEY.startsWith("sk_test_") ? "test" : PAYSTACK_SECRET_KEY.startsWith("sk_live_") ? "live" : "not_configured",
        webhook_signing_secret_configured: Boolean(PAYSTACK_WEBHOOK_SECRET),
      },
    }, 200, origin);
  }

  try {
    if (action === "initialize") {
      const result = await handleInitialize(userData.user.id, body, origin);
      return json(result.data ?? { error: result.error }, result.status, origin);
    }
    if (action === "verify") {
      const result = await handleVerify(userData.user.id, body);
      return json(result.data ?? { error: result.error }, result.status, origin);
    }
    return json({ error: "Unknown payment action." }, 400, origin);
  } catch {
    return json({ error: "The payment request could not be completed. Please try again." }, 500, origin);
  }
});
