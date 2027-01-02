-- Stage 20: vendor sales analytics and business insights.
-- No wallet, payout, commission, escrow, or vendor-funds functionality is introduced.

create or replace function public.get_my_vendor_analytics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vendor_id uuid;
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in required';
  end if;

  select v.id into v_vendor_id
  from public.vendors v
  where v.user_id = (select auth.uid())
    and v.account_status = 'approved'
    and v.is_active = true;

  if v_vendor_id is null then
    raise exception 'An approved and active vendor account is required';
  end if;

  with paid_items as (
    select oi.id as item_id, oi.order_id, oi.product_id, oi.product_name,
           oi.quantity, oi.line_total, o.created_at
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.products p on p.id = oi.product_id
    where p.vendor_id = v_vendor_id
      and o.payment_status = 'paid'
      and o.status <> 'cancelled'
  ),
  summary as (
    select
      count(distinct order_id)::integer as paid_orders,
      coalesce(sum(quantity),0)::bigint as units_sold,
      coalesce(sum(line_total),0)::numeric(14,2) as gross_paid_sales,
      count(distinct order_id) filter (
        where created_at >= date_trunc('month', now())
      )::integer as month_orders,
      coalesce(sum(line_total) filter (
        where created_at >= date_trunc('month', now())
      ),0)::numeric(14,2) as month_gross_sales,
      coalesce(sum(quantity) filter (
        where created_at >= date_trunc('month', now())
      ),0)::bigint as month_units_sold
    from paid_items
  ),
  daily as (
    select d.day::date as day,
      coalesce(sum(pi.line_total),0)::numeric(14,2) as sales
    from generate_series(current_date - 13, current_date, interval '1 day') d(day)
    left join paid_items pi on pi.created_at >= d.day
      and pi.created_at < d.day + interval '1 day'
    group by d.day
    order by d.day
  ),
  monthly as (
    select m.month_start::date as month,
      coalesce(sum(pi.line_total),0)::numeric(14,2) as sales
    from generate_series(
      date_trunc('month', current_date) - interval '5 months',
      date_trunc('month', current_date),
      interval '1 month'
    ) m(month_start)
    left join paid_items pi on pi.created_at >= m.month_start
      and pi.created_at < m.month_start + interval '1 month'
    group by m.month_start
    order by m.month_start
  ),
  best_sellers as (
    select product_id, product_name,
      sum(quantity)::bigint as units_sold,
      sum(line_total)::numeric(14,2) as gross_sales
    from paid_items
    group by product_id, product_name
    order by sum(quantity) desc, sum(line_total) desc
    limit 5
  ),
  inventory as (
    select count(*) filter (where stock_quantity <= 5 and stock_quantity > 0)::integer as low_stock,
      count(*) filter (where stock_quantity = 0)::integer as out_of_stock,
      count(*)::integer as total_products
    from public.products
    where vendor_id = v_vendor_id and is_published = true
  ),
  fulfilment as (
    select
      count(*)::integer as total_fulfilments,
      count(*) filter (where status = 'delivered')::integer as delivered,
      count(*) filter (where status in ('pending','accepted','packing','ready_for_dispatch','dispatched'))::integer as in_progress
    from public.vendor_order_fulfilments
    where vendor_id = v_vendor_id
  )
  select jsonb_build_object(
    'summary', (select to_jsonb(summary) from summary),
    'daily_sales', coalesce((select jsonb_agg(to_jsonb(daily) order by day) from daily),'[]'::jsonb),
    'monthly_sales', coalesce((select jsonb_agg(to_jsonb(monthly) order by month) from monthly),'[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(to_jsonb(best_sellers)) from best_sellers),'[]'::jsonb),
    'inventory', (select to_jsonb(inventory) from inventory),
    'fulfilment', (select to_jsonb(fulfilment) from fulfilment),
    'generated_at', now()
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_my_vendor_analytics() from public, anon;
grant execute on function public.get_my_vendor_analytics() to authenticated;

comment on function public.get_my_vendor_analytics() is
'Returns sales and operational analytics for the authenticated approved vendor only. Gross paid sales are informational and are not a wallet balance or payout amount.';
