-- Migração 040 (Etapa 4 — 23/12/2026): aba de assinaturas, área do cliente
-- completa e Analytics/dados. Só aditiva: novas tabelas/colunas/índices,
-- nenhum dado apagado ou renomeado, RLS com isolamento por cliente/loja.
-- - Assinatura unificada: loja criada direto pelo cadastro (/criar-loja) e
--   lojas existentes ganham assinatura em service_subscriptions (origem
--   registrada; loja antiga entra como 'legado', sem cobrança retroativa).
-- - Régua de cobrança configurável (textos/prazos/canais), DESLIGADA por
--   padrão: nada é enviado sem o dono ligar no painel.
-- - Eventos da plataforma (visita→cadastro→login→briefing→criação→
--   compra/assinatura, incluindo quem não compra) e IDs do GA4 por
--   loja/site (credencial do GA4 só em variável de ambiente).

-- Origem/rótulo e marcos de suspensão/cancelamento da assinatura.
alter table public.service_subscriptions
  add column if not exists origin text not null default 'contratacao'
    check (origin in ('contratacao','cadastro_loja','legado')),
  add column if not exists label text check (label is null or char_length(label) <= 120),
  add column if not exists suspended_at timestamptz,
  add column if not exists cancelled_at timestamptz;
-- Uma assinatura por loja (loja do cadastro e loja antiga unificadas aqui).
create unique index if not exists service_subscriptions_store_key
  on public.service_subscriptions (store_id) where store_id is not null;
create index if not exists service_subscriptions_next_charge_idx
  on public.service_subscriptions (next_charge_at)
  where status in ('aguardando_pagamento','primeiro_mes','ativa','atrasada');

-- Vencimento/período do pagamento de mensalidade (régua e reativação).
alter table public.service_payments
  add column if not exists due_date date;

-- Régua de cobrança: configuração geral (linha única, desligada por padrão).
create table if not exists public.billing_dunning_settings (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  email_enabled boolean not null default true,
  whatsapp_enabled boolean not null default true,
  grace_days integer not null default 3 check (grace_days between 0 and 30),
  suspend_after_days integer not null default 7 check (suspend_after_days between 1 and 90),
  updated_at timestamptz not null default now()
);
insert into public.billing_dunning_settings (id) values (1) on conflict (id) do nothing;
alter table public.billing_dunning_settings enable row level security;
drop policy if exists billing_dunning_settings_admin_all on public.billing_dunning_settings;
create policy billing_dunning_settings_admin_all on public.billing_dunning_settings
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Passos da régua: prazo em dias em relação ao vencimento (negativo = antes)
-- e textos editáveis no painel. Placeholders: {nome} {servico} {valor}
-- {vencimento} {link}.
create table if not exists public.billing_dunning_steps (
  key text primary key check (key in ('aviso_antes','fim_primeiro_mes','vencimento','atraso','suspensao','reativacao')),
  label text not null check (char_length(label) between 2 and 80),
  offset_days integer not null check (offset_days between -30 and 90),
  enabled boolean not null default true,
  email_subject text not null check (char_length(email_subject) between 2 and 160),
  email_template text not null check (char_length(email_template) between 2 and 2000),
  whatsapp_template text not null check (char_length(whatsapp_template) between 2 and 1000),
  updated_at timestamptz not null default now()
);
insert into public.billing_dunning_steps (key, label, offset_days, email_subject, email_template, whatsapp_template) values
  ('aviso_antes', 'Aviso antes do vencimento', -3,
   'Sua assinatura Vecorion vence em breve',
   'Olá, {nome}! A assinatura de {servico} vence em {vencimento}, no valor de {valor}. Para manter tudo ativo, pague ou confira a autorização do Pix Automático em {link}.',
   'Olá, {nome}! Sua assinatura Vecorion de {servico} vence em {vencimento} ({valor}). Confira em {link}.'),
  ('fim_primeiro_mes', 'Fim do 1º mês com 90% OFF', -3,
   'Seu 1º mês com 90% OFF está acabando — Vecorion',
   'Olá, {nome}! O 1º mês com 90% OFF de {servico} termina em {vencimento}. A partir daí a assinatura fica em {valor}/mês. Confira em {link}.',
   'Olá, {nome}! Seu 1º mês com 90% OFF de {servico} termina em {vencimento}. Depois fica {valor}/mês. Confira em {link}.'),
  ('vencimento', 'No dia do vencimento', 0,
   'Hoje vence sua assinatura Vecorion',
   'Olá, {nome}! Hoje ({vencimento}) vence a assinatura de {servico}, no valor de {valor}. Pague ou confira o Pix Automático em {link}.',
   'Olá, {nome}! Hoje vence sua assinatura Vecorion de {servico} ({valor}). Pague em {link}.'),
  ('atraso', 'Em atraso', 1,
   'Assinatura Vecorion em atraso',
   'Olá, {nome}! A assinatura de {servico} venceu em {vencimento} e ainda não foi paga ({valor}). Pague para reativar e evitar a suspensão: {link}.',
   'Olá, {nome}! Sua assinatura Vecorion de {servico} está em atraso ({valor}, venceu em {vencimento}). Pague para reativar: {link}.'),
  ('suspensao', 'Suspensão por atraso', 7,
   'Assinatura Vecorion suspensa por atraso',
   'Olá, {nome}! A assinatura de {servico} foi suspensa por atraso no pagamento de {valor} (vencimento {vencimento}). Pague em {link} para reativar.',
   'Olá, {nome}! Sua assinatura Vecorion de {servico} foi suspensa por atraso ({valor}). Pague para reativar: {link}.'),
  ('reativacao', 'Reativação após pagamento', 0,
   'Assinatura Vecorion reativada',
   'Olá, {nome}! Pagamento confirmado: a assinatura de {servico} está reativada. Próxima cobrança em {vencimento}, no valor de {valor}. Detalhes em {link}.',
   'Olá, {nome}! Pagamento confirmado e assinatura Vecorion de {servico} reativada. Próxima cobrança em {vencimento} ({valor}).')
on conflict (key) do nothing;
alter table public.billing_dunning_steps enable row level security;
drop policy if exists billing_dunning_steps_admin_all on public.billing_dunning_steps;
create policy billing_dunning_steps_admin_all on public.billing_dunning_steps
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Registro de cada aviso da régua (nunca enviar duas vezes o mesmo passo
-- do mesmo período; WhatsApp sem provedor fica 'pendente_configuracao').
create table if not exists public.billing_notice_log (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.service_subscriptions(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  step_key text not null,
  channel text not null check (channel in ('email','whatsapp')),
  period_key text not null check (char_length(period_key) <= 40),
  status text not null check (status in ('enviado','pendente_configuracao','falhou')),
  detail text check (detail is null or char_length(detail) <= 300),
  created_at timestamptz not null default now(),
  unique (subscription_id, step_key, channel, period_key)
);
create index if not exists billing_notice_log_created_idx
  on public.billing_notice_log (created_at desc);
alter table public.billing_notice_log enable row level security;
drop policy if exists billing_notice_log_admin_all on public.billing_notice_log;
create policy billing_notice_log_admin_all on public.billing_notice_log
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- GA4: uma propriedade por loja/site na conta da Vecorion. Só os IDs ficam
-- no banco (configuráveis no painel); a credencial fica em env.
alter table public.stores
  add column if not exists ga4_measurement_id text check (ga4_measurement_id is null or char_length(ga4_measurement_id) <= 40),
  add column if not exists ga4_property_id text check (ga4_property_id is null or char_length(ga4_property_id) <= 40);
alter table public.service_projects
  add column if not exists ga4_measurement_id text check (ga4_measurement_id is null or char_length(ga4_measurement_id) <= 40),
  add column if not exists ga4_property_id text check (ga4_property_id is null or char_length(ga4_property_id) <= 40);

-- Eventos da plataforma para o funil e a aba de dados (inclui quem não
-- compra). Sem dado pessoal além do vínculo opcional com a conta/loja.
create table if not exists public.platform_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (event_name in
    ('visita','clique','cadastro','login','briefing','criacao','compra','assinatura')),
  user_id uuid references auth.users(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  project_id uuid references public.service_projects(id) on delete set null,
  session_id text check (session_id is null or char_length(session_id) <= 80),
  path text check (path is null or char_length(path) <= 300),
  referrer text check (referrer is null or char_length(referrer) <= 300),
  utm_source text check (utm_source is null or char_length(utm_source) <= 80),
  utm_medium text check (utm_medium is null or char_length(utm_medium) <= 80),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 80),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists platform_events_name_created_idx
  on public.platform_events (event_name, created_at desc);
create index if not exists platform_events_store_created_idx
  on public.platform_events (store_id, created_at desc) where store_id is not null;
create index if not exists platform_events_user_created_idx
  on public.platform_events (user_id, created_at desc) where user_id is not null;
alter table public.platform_events enable row level security;
-- Cliente só lê os eventos dele (conta ou loja da qual é membro); escrita só
-- pelo backend (chave de serviço), sem policy de insert para o navegador.
drop policy if exists platform_events_owner_read on public.platform_events;
create policy platform_events_owner_read on public.platform_events for select to authenticated
  using (user_id = auth.uid() or (store_id is not null and private.is_store_member(store_id)));
drop policy if exists platform_events_admin_all on public.platform_events;
create policy platform_events_admin_all on public.platform_events
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
