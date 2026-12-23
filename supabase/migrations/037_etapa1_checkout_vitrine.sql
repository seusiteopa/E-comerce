-- ============================================================================
-- Migration 037: Etapa 1 da atualização de 23/12/2026
-- Somente aditiva: novas colunas, sem apagar nem renomear dados.
-- Aplicar no SQL Editor do Supabase ANTES do deploy desta etapa.
-- ============================================================================

-- Ordem da vitrine/destaques definida arrastando no admin.
alter table public.products
  add column if not exists display_order int not null default 0;

-- Frete grátis embutido no preço (eletrônicos internacionais).
alter table public.products
  add column if not exists free_shipping boolean not null default false;

-- Backfill da ordem: mantém a ordem atual da vitrine (cadastro mais recente
-- primeiro) como ponto de partida para o arrastar no admin.
with ordered as (
  select id,
         row_number() over (partition by store_id order by created_at desc) - 1 as rn
  from public.products
)
update public.products p
set display_order = ordered.rn
from ordered
where p.id = ordered.id;

-- Eletrônicos da loja da plataforma já são vendidos com frete embutido.
update public.products p
set free_shipping = true
from public.stores s
where p.store_id = s.id
  and s.is_platform_owned = true
  and p.type = 'fisico';

create index if not exists products_store_display_order_idx
  on public.products (store_id, display_order);

-- Checkout como visitante: endereço de entrega e telefone guardados no
-- próprio pedido (orders.profile_id já é anulável desde a migration 007).
alter table public.orders
  add column if not exists shipping_address jsonb;
alter table public.orders
  add column if not exists guest_phone text;

-- Aceite dos Termos de Uso no cadastro.
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;
