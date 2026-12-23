-- Migração 039 (Etapa 3 — 23/12/2026): serviços novos.
-- Só aditiva: novas tabelas/colunas e ampliação dos tipos aceitos.
-- - Briefings/projetos de redes sociais, gestão de anúncios, robô e curso.
-- - Preço configurável no painel para robô/curso (vazio = "valor a definir", não cobra).
-- - Calendário de publicação (redes sociais) e registro de acessos autorizados
--   (gerente/editor/gestor — SEM campo de senha, de propósito).
-- - Estado honesto do robô: configurado/conectado/testado, com registro do teste.

alter table public.service_briefs drop constraint if exists service_briefs_kind_check;
alter table public.service_briefs add constraint service_briefs_kind_check
  check (kind in ('loja','site','imagens','videos','redes-sociais','gestao-anuncios','robo','curso'));

alter table public.service_projects drop constraint if exists service_projects_kind_check;
alter table public.service_projects add constraint service_projects_kind_check
  check (kind in ('loja','site','imagens','videos','redes-sociais','gestao-anuncios','robo','curso'));

-- Estado do robô no projeto (só usado quando kind = 'robo').
alter table public.service_projects
  add column if not exists robot_state text not null default 'nao_configurado'
    check (robot_state in ('nao_configurado','configurado','conectado','testado')),
  add column if not exists robot_interval_minutes integer
    check (robot_interval_minutes is null or (robot_interval_minutes >= 1 and robot_interval_minutes <= 10080)),
  add column if not exists robot_tested_at timestamptz,
  add column if not exists robot_test_note text
    check (robot_test_note is null or char_length(robot_test_note) <= 500);

-- Preço mensal configurável no painel (robô/curso; app entra na Etapa 5).
create table if not exists public.platform_service_prices (
  service_kind text primary key check (service_kind in ('robo','curso','app')),
  monthly_amount_cents integer check (monthly_amount_cents is null or monthly_amount_cents > 0),
  updated_at timestamptz not null default now()
);
alter table public.platform_service_prices enable row level security;
-- Preço é público quando definido (aparece nas páginas de vendas).
drop policy if exists platform_service_prices_public_read on public.platform_service_prices;
create policy platform_service_prices_public_read on public.platform_service_prices for select to public using (true);
drop policy if exists platform_service_prices_platform_admin_all on public.platform_service_prices;
create policy platform_service_prices_platform_admin_all on public.platform_service_prices for all to public
  using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Calendário do que será publicado (redes sociais), visível no card do cliente.
create table if not exists public.service_calendar_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.service_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_for date not null,
  item_type text not null default 'post' check (item_type in ('story','post','reel','outro')),
  channel text check (channel is null or char_length(channel) <= 60),
  title text not null check (char_length(title) between 2 and 160),
  status text not null default 'planejado' check (status in ('planejado','agendado','publicado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_calendar_items_project_idx
  on public.service_calendar_items (project_id, scheduled_for);
alter table public.service_calendar_items enable row level security;
drop policy if exists service_calendar_items_owner_read on public.service_calendar_items;
create policy service_calendar_items_owner_read on public.service_calendar_items
  for select to authenticated using (user_id = auth.uid());
drop policy if exists service_calendar_items_platform_admin_all on public.service_calendar_items;
create policy service_calendar_items_platform_admin_all on public.service_calendar_items
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Acessos autorizados pelo dono (Business Suite/YouTube/Google Ads etc.).
-- Não existe coluna de senha: a Vecorion nunca pede nem guarda senha de cliente.
create table if not exists public.service_access_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.service_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('meta_business','youtube','google_maps','google_ads','meta_ads','instagram','whatsapp')),
  account_label text not null check (char_length(account_label) between 2 and 160),
  access_role text check (access_role is null or char_length(access_role) <= 60),
  status text not null default 'pendente' check (status in ('pendente','autorizado','revogado')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_access_records_project_idx
  on public.service_access_records (project_id, created_at);
alter table public.service_access_records enable row level security;
drop policy if exists service_access_records_owner_read on public.service_access_records;
create policy service_access_records_owner_read on public.service_access_records
  for select to authenticated using (user_id = auth.uid());
drop policy if exists service_access_records_platform_admin_all on public.service_access_records;
create policy service_access_records_platform_admin_all on public.service_access_records
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
