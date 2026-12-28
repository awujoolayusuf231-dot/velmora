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
- Checkout and payment capture must remain disabled until server-side Paystack verification, order persistence, inventory reservation and webhook handling are implemented and tested.
- Never expose Supabase secret/service-role keys or Paystack secret keys to the browser.
- Every exposed Supabase table must have Row Level Security enabled and reviewed.
- Admin access must be based on trusted server-side role data, never user-editable profile metadata.

## Delivery disclosure

The delivery fee is not included in the product price or online checkout total. Velmora will contact the buyer to confirm the delivery arrangement, and the applicable delivery fee will be communicated separately by the delivery partner before dispatch. Orders must not be dispatched until the buyer has accepted the delivery arrangement.

## Current status

The repository starts with the responsive storefront experience. Database-backed catalogue, customer authentication, checkout, payment verification, admin operations and live deployment configuration are to be connected in subsequent implementation steps.