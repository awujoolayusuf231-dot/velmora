-- Stage 21 follow-up: cover public-schema foreign keys flagged by Advisor.
-- Existing leading-column indexes were checked first; these cover only gaps.
create index if not exists audit_logs_actor_user_id_idx on public.audit_logs (actor_user_id);
create index if not exists cart_items_product_id_idx on public.cart_items (product_id);
create index if not exists cart_items_variant_id_idx on public.cart_items (variant_id);
create index if not exists customer_wishlists_product_id_idx on public.customer_wishlists (product_id);
create index if not exists inventory_movements_created_by_idx on public.inventory_movements (created_by);
create index if not exists notification_outbox_notification_id_idx on public.notification_outbox (notification_id);
create index if not exists notification_outbox_recipient_user_id_idx on public.notification_outbox (recipient_user_id);
create index if not exists order_delivery_events_created_by_idx on public.order_delivery_events (created_by);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists orders_customer_delivery_confirmed_by_idx on public.orders (customer_delivery_confirmed_by);
create index if not exists product_reviews_order_id_idx on public.product_reviews (order_id);
create index if not exists product_reviews_user_id_idx on public.product_reviews (user_id);
create index if not exists product_suppliers_variant_id_idx on public.product_suppliers (variant_id);
create index if not exists product_variants_product_id_idx on public.product_variants (product_id);
create index if not exists refunds_initiated_by_idx on public.refunds (initiated_by);
create index if not exists return_requests_order_id_idx on public.return_requests (order_id);
create index if not exists return_requests_order_item_id_idx on public.return_requests (order_item_id);
create index if not exists return_requests_refund_id_idx on public.return_requests (refund_id);
create index if not exists return_requests_reviewed_by_idx on public.return_requests (reviewed_by);
create index if not exists supplier_catalogue_items_public_product_id_idx on public.supplier_catalogue_items (public_product_id);
create index if not exists supplier_catalogue_items_reviewed_by_idx on public.supplier_catalogue_items (reviewed_by);
create index if not exists supplier_order_items_product_id_idx on public.supplier_order_items (product_id);
create index if not exists supplier_order_items_product_supplier_id_idx on public.supplier_order_items (product_supplier_id);
create index if not exists supplier_order_items_variant_id_idx on public.supplier_order_items (variant_id);
create index if not exists supplier_orders_created_by_idx on public.supplier_orders (created_by);
create index if not exists support_ticket_messages_sender_id_idx on public.support_ticket_messages (sender_id);
create index if not exists support_tickets_order_id_idx on public.support_tickets (order_id);

-- Retain the constraint-backed unique index and remove its duplicate standalone copy.
drop index if exists public.product_reviews_one_per_order_item_uidx;
