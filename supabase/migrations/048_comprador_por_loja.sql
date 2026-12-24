-- 048 — Comprador com conta só daquela loja (decisão de 24/12/2026).
--
-- Quem compra numa loja tem cadastro de comprador DAQUELA loja
-- (store_customers), separado do login do sistema Vecorion: comprar não
-- concede acesso ao painel/sistema. O acesso ao sistema passa a ser
-- explícito (profiles.platform_access) ou decorre de papel real
-- (dono/membro de loja, pedido de serviço, assinatura, agência, admin).
-- Aditiva: não apaga nem altera dados existentes além de preencher
-- vínculos novos a partir dos pedidos atuais.

-- ---------------------------------------------------------------------------
-- Acesso ao sistema (explícito)
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists platform_access boolean not null default false;

-- Quem já é cliente do sistema de verdade mantém o acesso.
update public.profiles p set platform_access = true
where p.role = 'administrador'
   or exists (select 1 from public.platform_admins a where a.user_id = p.id)
   or exists (select 1 from public.store_members m where m.user_id = p.id)
   or exists (select 1 from public.stores s where s.owner_id = p.id)
   or exists (select 1 from public.service_briefs b where b.user_id = p.id)
   or exists (select 1 from public.service_subscriptions ss where ss.user_id = p.id)
   or exists (select 1 from public.partners pa where pa.owner_user_id = p.id)
   or exists (select 1 from public.partner_clients pc where pc.client_user_id = p.id);

-- ---------------------------------------------------------------------------
-- Cadastro de comprador por loja
-- ---------------------------------------------------------------------------
create table if not exists public.store_customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  full_name text,
  phone text,
  marketing_consent boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, profile_id)
);
create index if not exists store_customers_profile_idx on public.store_customers(profile_id);
create index if not exists store_customers_store_idx on public.store_customers(store_id);

alter table public.store_customers enable row level security;

drop policy if exists store_customers_select_own_or_member on public.store_customers;
create policy store_customers_select_own_or_member on public.store_customers
  for select to authenticated
  using (profile_id = auth.uid() or private.is_store_member(store_id));

drop policy if exists store_customers_insert_own on public.store_customers;
create policy store_customers_insert_own on public.store_customers
  for insert to authenticated
  with check (profile_id = auth.uid());

drop policy if exists store_customers_update_own_or_member on public.store_customers;
create policy store_customers_update_own_or_member on public.store_customers
  for update to authenticated
  using (profile_id = auth.uid() or private.is_store_member(store_id))
  with check (profile_id = auth.uid() or private.is_store_member(store_id));

-- Excluir o cadastro daquela loja não apaga pedidos (obrigação fiscal):
-- orders.store_customer_id é "on delete set null" abaixo.
drop policy if exists store_customers_delete_own on public.store_customers;
create policy store_customers_delete_own on public.store_customers
  for delete to authenticated
  using (profile_id = auth.uid());

grant select, insert, update, delete on public.store_customers to authenticated;
grant all on public.store_customers to service_role;

-- ---------------------------------------------------------------------------
-- Pedido ligado ao comprador da loja + rastreio do físico
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists store_customer_id uuid references public.store_customers(id) on delete set null,
  add column if not exists tracking_code text,
  add column if not exists carrier text,
  add column if not exists shipped_at timestamptz,
  add column if not exists delivered_at timestamptz;
create index if not exists orders_store_customer_idx on public.orders(store_customer_id);

-- Endereços e favoritos passam a poder pertencer ao cadastro daquela loja.
-- Linhas antigas ficam com store_customer_id nulo (legado global da pessoa).
alter table public.addresses
  add column if not exists store_customer_id uuid references public.store_customers(id) on delete cascade;
create index if not exists addresses_store_customer_idx on public.addresses(store_customer_id);

alter table public.favorites
  add column if not exists store_customer_id uuid references public.store_customers(id) on delete cascade;
create unique index if not exists favorites_store_customer_product_idx
  on public.favorites(store_customer_id, product_id)
  where store_customer_id is not null;

-- ---------------------------------------------------------------------------
-- Resgate de pedido de visitante: token de uso único, só o hash fica no banco.
-- Sem policies: somente o backend (service role) lê/grava.
-- ---------------------------------------------------------------------------
create table if not exists public.order_claim_tokens (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists order_claim_tokens_order_idx on public.order_claim_tokens(order_id);
alter table public.order_claim_tokens enable row level security;
grant all on public.order_claim_tokens to service_role;

-- ---------------------------------------------------------------------------
-- Backfill: comprador de cada loja a partir dos pedidos atuais
-- ---------------------------------------------------------------------------
insert into public.store_customers (store_id, profile_id, full_name, terms_accepted_at)
select distinct o.store_id, o.profile_id, p.full_name, now()
from public.orders o
join public.profiles p on p.id = o.profile_id
where o.profile_id is not null
on conflict (store_id, profile_id) do nothing;

update public.orders o
set store_customer_id = sc.id
from public.store_customers sc
where sc.store_id = o.store_id
  and sc.profile_id = o.profile_id
  and o.store_customer_id is null;

-- ---------------------------------------------------------------------------
-- RLS: comprador lê o pedido pelo cadastro daquela loja.
-- O caminho legado por profile_id só vale enquanto o pedido não tem
-- store_customer_id (pedido antigo ainda não vinculado).
-- ---------------------------------------------------------------------------
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders for select using (
  public.is_admin()
  or exists (
    select 1 from public.store_customers sc
    where sc.id = orders.store_customer_id and sc.profile_id = auth.uid()
  )
  or (orders.store_customer_id is null and auth.uid() = orders.profile_id)
);

drop policy if exists "order_items_select_own_or_admin" on public.order_items;
create policy "order_items_select_own_or_admin" on public.order_items for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (
        public.is_admin()
        or exists (
          select 1 from public.store_customers sc
          where sc.id = o.store_customer_id and sc.profile_id = auth.uid()
        )
        or (o.store_customer_id is null and o.profile_id = auth.uid())
      )
  )
);

drop policy if exists "payments_select_own_or_admin" on public.payments;
create policy "payments_select_own_or_admin" on public.payments for select using (
  exists (
    select 1 from public.orders o
    where o.id = payments.order_id
      and (
        public.is_admin()
        or exists (
          select 1 from public.store_customers sc
          where sc.id = o.store_customer_id and sc.profile_id = auth.uid()
        )
        or (o.store_customer_id is null and o.profile_id = auth.uid())
      )
  )
);

notify pgrst, 'reload schema';
