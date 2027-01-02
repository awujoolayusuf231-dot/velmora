# Stage 21 — Production readiness and security hardening

## Scope
This stage hardens existing production configuration without changing the current marketplace payment model. Velmora does not hold vendor funds, and this stage does not introduce wallets, escrow, vendor payouts, or commissions.

## Completed in this stage
- Removed direct execution grants for `PUBLIC`, `anon`, and `authenticated` from four zero-argument `SECURITY DEFINER` trigger handlers: `create_vendor_fulfilments_for_paid_order`, `notify_return_request_changes`, `notify_vendor_of_paid_order`, and `retry_vendor_fulfilment_after_order_item`.
- The functions remain attached to their existing database triggers. Trigger invocation does not require API callers to have direct function execution permission.
- The existing payment Edge Function performs server-side Paystack verification, checks transaction reference, amount and NGN currency, and verifies webhook signatures before settlement.
- The existing refund Edge Function requires an authenticated admin for refund initiation and validates Paystack webhook signatures for refund status updates.
- The notification outbox is intentionally restricted to the service role; it is not a client-facing table.
- The public `vendor_storefronts` view exposes only approved, active storefront display fields. Its security-barrier setting and public read are intentional for public shop discovery; do not replace it with a security-invoker view without first adding a safe public vendor-read policy.

## Remaining launch checks
- Complete a real end-to-end test with a controlled low-value Paystack test transaction and confirm payment, order, stock and vendor fulfilment records reconcile.
- Test customer, vendor and admin journeys with separate authenticated accounts.
- Review the 27 unindexed foreign-key notices and add indexes only where query and delete/update workload justify the extra write/storage cost.
- Review the Auth leaked-password protection setting in Supabase Dashboard and enable it if compatible with the desired sign-in policy.
- Confirm notification provider delivery using a real device and an approved email sender before relying on email/push as operational alerts.

## Verification
After migration, confirm all four trigger handlers remain attached and enabled, while `anon` and `authenticated` no longer have direct EXECUTE permission.
