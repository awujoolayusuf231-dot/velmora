-- Automated payment finalization can record a stock movement for an order
-- whose customer account was deleted or whose legacy order has no user_id.
-- NULL created_by explicitly represents a system-generated stock movement.
alter table public.inventory_movements
  alter column created_by drop not null;

comment on column public.inventory_movements.created_by is
  'Authenticated user who initiated a manual stock movement, or NULL for system-generated movements such as verified paid-order stock deductions.';
