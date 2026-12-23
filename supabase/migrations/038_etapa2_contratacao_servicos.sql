-- Migração 038 (Etapa 2 — 23/12/2026): contratação de serviços completa.
-- Só aditiva: novas tabelas/colunas, nenhum dado apagado ou renomeado.
-- - Assinatura por serviço (loja/site hoje; redes/anúncios/curso/robô/app nas próximas etapas),
--   com 1º mês 90% OFF e estado honesto da autorização do Pix Automático.
-- - Pagamento da contratação (1º mês ou pacote de imagens/vídeos) via Pix da plataforma.
-- - Entrega registrada no projeto (link, ícone/OG, observação) e decisão do cliente
--   (confirmar ou pedir ajuste) para imagens/vídeos.
-- - Briefing de loja: service_briefs passa a aceitar o tipo 'loja'.

-- Briefing de loja no registro que a equipe já usa.
alter table public.service_briefs drop constraint if exists service_briefs_kind_check;
alter table public.service_briefs add constraint service_briefs_kind_check
  check (kind in ('loja','site','imagens','videos'));

-- Orçamento do pacote, entrega e decisão do cliente no projeto.
alter table public.service_projects
  add column if not exists package_amount_cents integer check (package_amount_cents is null or package_amount_cents > 0),
  add column if not exists quote_note text check (quote_note is null or char_length(quote_note) <= 300),
  add column if not exists delivery_url text check (delivery_url is null or char_length(delivery_url) <= 600),
  add column if not exists delivery_og_image_url text check (delivery_og_image_url is null or char_length(delivery_og_image_url) <= 600),
  add column if not exists delivery_note text check (delivery_note is null or char_length(delivery_note) <= 1000),
  add column if not exists client_decision text check (client_decision is null or client_decision in ('confirmado','ajuste_solicitado')),
  add column if not exists client_decision_note text check (client_decision_note is null or char_length(client_decision_note) <= 1000),
  add column if not exists client_decision_at timestamptz;

-- Assinatura de um serviço contratado (uma por projeto/loja/site).
create table if not exists public.service_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.service_projects(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  service_kind text not null check (service_kind in ('loja','site','redes-sociais','gestao-anuncios','curso','robo','app')),
  status text not null default 'aguardando_pagamento'
    check (status in ('aguardando_pagamento','primeiro_mes','ativa','atrasada','suspensa','cancelada')),
  monthly_amount_cents integer not null check (monthly_amount_cents >= 0),
  first_month_amount_cents integer not null check (first_month_amount_cents >= 0),
  first_month_paid_at timestamptz,
  current_period_end date,
  next_charge_at date,
  -- Pix Automático: nasce 'pendente_configuracao' enquanto o provedor não
  -- confirmar a autorização; nunca marcar 'autorizado' sem confirmação real.
  pix_automatico_status text not null default 'pendente_configuracao'
    check (pix_automatico_status in ('pendente_configuracao','aguardando_autorizacao','autorizado','recusado','cancelado','nao_aplicavel')),
  pix_automatico_provider text check (pix_automatico_provider is null or char_length(pix_automatico_provider) <= 60),
  pix_automatico_authorization_id text check (pix_automatico_authorization_id is null or char_length(pix_automatico_authorization_id) <= 120),
  consent_at timestamptz,
  payer_email text check (payer_email is null or char_length(payer_email) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_subscriptions_user_idx on public.service_subscriptions (user_id, created_at desc);
create unique index if not exists service_subscriptions_project_key on public.service_subscriptions (project_id) where project_id is not null;
alter table public.service_subscriptions enable row level security;
drop policy if exists service_subscriptions_owner_read on public.service_subscriptions;
create policy service_subscriptions_owner_read on public.service_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists service_subscriptions_platform_admin_all on public.service_subscriptions;
create policy service_subscriptions_platform_admin_all on public.service_subscriptions for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Pagamento da contratação: 1º mês com 90% OFF ou pacote fechado (sem recorrência).
create table if not exists public.service_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.service_projects(id) on delete set null,
  subscription_id uuid references public.service_subscriptions(id) on delete set null,
  kind text not null check (kind in ('primeiro_mes','pacote','mensalidade')),
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'pendente' check (status in ('pendente','pago','recusado','cancelado','expirado')),
  pix_payment_id text,
  pix_qr_code text,
  pix_qr_code_base64 text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_payments_user_idx on public.service_payments (user_id, created_at desc);
create index if not exists service_payments_project_idx on public.service_payments (project_id, created_at desc);
alter table public.service_payments enable row level security;
drop policy if exists service_payments_owner_read on public.service_payments;
create policy service_payments_owner_read on public.service_payments for select to authenticated using (user_id = auth.uid());
drop policy if exists service_payments_platform_admin_all on public.service_payments;
create policy service_payments_platform_admin_all on public.service_payments for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
