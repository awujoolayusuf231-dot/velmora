# Velmora

Velmora is a single-owner retail ecommerce store for physical and digital products. It is not a multi-vendor marketplace.

## Product direction

- Brand: Velmora
- Primary market: Nigeria
- Brand colours: red and white, with charcoal and warm neutral supporting tones
- Stack: Next.js App Router, TypeScript, Tailwind CSS, Supabase, Paystack and Vercel
- Fulfilment: Velmora manages stock and order fulfilment centrally
- Delivery: delivery is arranged locally between Velmora, the buyer and the delivery partner. Delivery fees are not included in product prices or checkout totals. The applicable fee is communicated separately before dispatch.

## Local development

1. Install Node.js 20.9 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in credentials after the dedicated Supabase project is approved.
4. Run `npm run dev`.

## Important launch safeguards

- The initial storefront catalogue is demonstration content. Replace it with verified Velmora stock and prices before accepting live orders.
- Paystack payment initialization, server-side verification and signed webhook settlement are implemented in the `velmora-payments` Supabase Edge Function. Keep checkout in test mode until sandbox payments and webhook delivery have been verified end to end.
- Add `PAYSTACK_SECRET_KEY` (test key first), `PAYSTACK_WEBHOOK_SECRET` and `VELMORA_SITE_URL` to Supabase Edge Function Secrets. Never add these to Vercel `NEXT_PUBLIC_` variables or source control.
- Configure the Paystack webhook URL as `https://szcpcthvhxlwasvmkvie.supabase.co/functions/v1/velmora-payments`.
- Successful payments are independently verified against Paystack before the order is marked paid. Inventory is deducted once, after verification. Stock mismatches and duplicate successful charges are flagged for admin review.
- Never expose Supabase secret/service-role keys or Paystack secret keys to the browser.
- Every exposed Supabase table must have Row Level Security enabled and reviewed.
- Admin access must be based on trusted server-side role data, never user-editable profile metadata.

## Delivery disclosure

Within Ibadan, delivery is free. Other Oyo State locations are estimated at ₦3,000–₦6,000 depending on parcel weight and location, with the exact fee confirmed before dispatch. Inter-state delivery is quoted with a logistics/dispatch partner and communicated to the buyer for approval. Delivery fees are not included in the product price or online checkout total. Orders must not be dispatched until the buyer has accepted the delivery arrangement.

## Current status

The repository includes the responsive storefront, Supabase-backed catalogue and authentication, admin product management, five-photo product galleries, product variants, customer checkout, order confirmation, admin order management and the Paystack payment integration. Paystack credentials and the sandbox end-to-end test remain the final setup steps before enabling payments in production.