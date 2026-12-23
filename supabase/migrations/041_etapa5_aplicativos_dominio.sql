-- Migração 041 (Etapa 5 — 23/12/2026): aplicativos + domínio próprio.
-- Só aditiva (novas tabelas/colunas e ampliação de valores aceitos), com um
-- ajuste necessário de índice: a assinatura do aplicativo é UMA A MAIS por
-- loja/site, então a unicidade passa a ser por (loja, tipo) e (projeto, tipo)
-- em vez de uma única assinatura por loja/projeto. Nenhum dado é apagado.
-- - App do sistema e app da Loja Vecorion (modelo): PWA no código, sem banco.
-- - "Transformar em aplicativo": client_apps guarda o app de cada loja/site
--   (nome, ícone, destino), ligado à assinatura mensal adicional (service_kind
--   'app', 90% OFF no 1º mês, régua da Etapa 4). Valor configurável no painel
--   (platform_service_prices 'app'); vazio = "valor a definir", nada cobrado.
-- - APK para baixar pelo navegador: pedido registrado (apk_status) para a
--   Vecorion gerar e publicar o link (apk_url). Sem fingir que o APK existe.
-- - Play Store opcional: taxa única configurável (one_time_amount_cents da
--   linha 'app'), paga à parte via service_payments kind 'play_store'; pedido
--   registrado para publicação manual na conta de desenvolvedor da Vecorion.
--   Sem transferência de loja/site/app em nenhum caso.
-- - Domínio próprio: cliente informa o domínio (custom_domain_requested) e
--   segue as instruções DNS; o endereço atual NÃO muda até a Vecorion ativar
--   (custom_domain), depois do apontamento no Netlify/Cloudflare.

-- Taxa única da Play Store na mesma linha configurável do app.
alter table public.platform_service_prices
  add column if not exists one_time_amount_cents integer
    check (one_time_amount_cents is null or one_time_amount_cents > 0);

-- Origem da assinatura do aplicativo.
alter table public.service_subscriptions drop constraint if exists service_subscriptions_origin_check;
alter table public.service_subscriptions add constraint service_subscriptions_origin_check
  check (origin in ('contratacao','cadastro_loja','legado','transformar_app'));

-- Uma assinatura por loja/projeto E tipo: loja + app da loja coexistem;
-- site + app do site coexistem. Quem tem 3 lojas pode assinar o app de cada uma.
drop index if exists public.service_subscriptions_store_key;
create unique index if not exists service_subscriptions_store_kind_key
  on public.service_subscriptions (store_id, service_kind) where store_id is not null;
drop index if exists public.service_subscriptions_project_key;
create unique index if not exists service_subscriptions_project_kind_key
  on public.service_subscriptions (project_id, service_kind) where project_id is not null;

-- Aplicativo de uma loja ou site do cliente (um por loja/site).
create table if not exists public.client_apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references public.stores(id) on delete cascade,
  project_id uuid references public.service_projects(id) on delete cascade,
  subscription_id uuid references public.service_subscriptions(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
  name text not null check (char_length(name) between 2 and 60),
  icon_url text check (icon_url is null or char_length(icon_url) <= 600),
  target_path text not null check (char_length(target_path) between 1 and 300),
  -- APK (baixar direto pelo navegador, sem Play Store): pedido p/ a Vecorion gerar.
  apk_status text not null default 'nao_solicitado'
    check (apk_status in ('nao_solicitado','solicitado','em_geracao','pronto')),
  apk_url text check (apk_url is null or char_length(apk_url) <= 600),
  apk_requested_at timestamptz,
  -- Play Store opcional: taxa única à parte + publicação manual pela Vecorion.
  play_store_status text not null default 'nao_solicitado'
    check (play_store_status in ('nao_solicitado','aguardando_valor','aguardando_pagamento','solicitado','em_publicacao','publicado')),
  play_store_fee_cents integer check (play_store_fee_cents is null or play_store_fee_cents > 0),
  play_store_paid_at timestamptz,
  play_store_url text check (play_store_url is null or char_length(play_store_url) <= 600),
  play_store_requested_at timestamptz,
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((store_id is not null) <> (project_id is not null))
);
create unique index if not exists client_apps_store_key
  on public.client_apps (store_id) where store_id is not null;
create unique index if not exists client_apps_project_key
  on public.client_apps (project_id) where project_id is not null;
create index if not exists client_apps_user_idx on public.client_apps (user_id, created_at desc);
alter table public.client_apps enable row level security;
drop policy if exists client_apps_owner_read on public.client_apps;
create policy client_apps_owner_read on public.client_apps
  for select to authenticated using (user_id = auth.uid());
drop policy if exists client_apps_platform_admin_all on public.client_apps;
create policy client_apps_platform_admin_all on public.client_apps
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Pagamento da taxa única da Play Store, ligado ao aplicativo.
alter table public.service_payments drop constraint if exists service_payments_kind_check;
alter table public.service_payments add constraint service_payments_kind_check
  check (kind in ('primeiro_mes','pacote','mensalidade','play_store'));
alter table public.service_payments
  add column if not exists client_app_id uuid references public.client_apps(id) on delete set null;
create index if not exists service_payments_client_app_idx
  on public.service_payments (client_app_id, created_at desc) where client_app_id is not null;

-- Domínio próprio da loja: pedido do cliente sem quebrar o endereço atual.
alter table public.stores
  add column if not exists custom_domain_requested text
    check (custom_domain_requested is null or char_length(custom_domain_requested) <= 253),
  add column if not exists custom_domain_status text
    check (custom_domain_status is null or custom_domain_status in ('aguardando_dns','aguardando_configuracao','ativo','recusado')),
  add column if not exists custom_domain_requested_at timestamptz;

-- Domínio próprio do site (projeto): mesmo modelo; custom_domain só é
-- preenchido na ativação, depois do apontamento DNS/Netlify confirmado.
alter table public.service_projects
  add column if not exists custom_domain text
    check (custom_domain is null or char_length(custom_domain) <= 253),
  add column if not exists custom_domain_requested text
    check (custom_domain_requested is null or char_length(custom_domain_requested) <= 253),
  add column if not exists custom_domain_status text
    check (custom_domain_status is null or custom_domain_status in ('aguardando_dns','aguardando_configuracao','ativo','recusado')),
  add column if not exists custom_domain_requested_at timestamptz;
create unique index if not exists service_projects_custom_domain_key
  on public.service_projects (custom_domain) where custom_domain is not null;
