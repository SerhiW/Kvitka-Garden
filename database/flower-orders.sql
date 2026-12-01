create table if not exists public.flower_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  details jsonb not null default '{}',
  stage text not null default 'new' check (stage in ('draft','new','confirmed','completed','cancelled')),
  channel text not null default 'unknown',
  customer_type text not null default 'unknown',
  payment text not null default 'unpaid' check (payment in ('unpaid','partial','paid')),
  advance numeric(12,2),
  seen boolean not null default false,
  archived boolean not null default false,
  share_token uuid unique,
  revision integer not null default 0,
  check ((payment = 'partial' and advance is not null and advance > 0) or (payment <> 'partial' and advance is null))
);
alter table public.flower_orders enable row level security;
revoke all on public.flower_orders from anon, authenticated;
grant select, insert, update, delete on public.flower_orders to service_role;
create or replace view public.flower_order_stats with (security_invoker = true) as
select channel, customer_type, count(*) as orders from public.flower_orders
where stage in ('new','confirmed','completed') group by channel, customer_type;
revoke all on public.flower_order_stats from anon, authenticated;
grant select on public.flower_order_stats to service_role;
create or replace function public.bump_flower_order_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
drop trigger if exists flower_order_revision on public.flower_orders;
create trigger flower_order_revision before update on public.flower_orders
for each row execute function public.bump_flower_order_revision();
