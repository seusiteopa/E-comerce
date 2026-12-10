-- Migração 036: projetos de serviço com briefing permanente e histórico de versões.
-- Aditiva: não altera service_briefs nem brief_files existentes (apenas acrescenta colunas opcionais).
create table if not exists public.service_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('loja','site','imagens','videos')),
  title text not null check (char_length(title) between 2 and 120),
  status text not null default 'briefing' check (status in ('briefing','producao','aprovacao','publicado','encerrado')),
  legacy_brief_id uuid references public.service_briefs(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  current_version integer not null default 1 check (current_version >= 1),
  production_version integer check (production_version is null or production_version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_projects_user_idx on public.service_projects (user_id, created_at desc);
create unique index if not exists service_projects_legacy_key on public.service_projects (legacy_brief_id) where legacy_brief_id is not null;

create table if not exists public.briefing_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.service_projects(id) on delete cascade,
  version integer not null check (version >= 1),
  data jsonb not null,
  summary text check (summary is null or char_length(summary) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

alter table public.brief_files
  add column if not exists project_id uuid references public.service_projects(id) on delete cascade,
  add column if not exists briefing_version integer,
  add column if not exists tag text check (tag is null or char_length(tag) <= 40);

alter table public.service_projects enable row level security;
alter table public.briefing_versions enable row level security;

-- Cliente só LÊ os próprios projetos e versões; toda escrita passa pelo servidor.
drop policy if exists service_projects_owner_read on public.service_projects;
create policy service_projects_owner_read on public.service_projects for select to authenticated using (user_id = auth.uid());
drop policy if exists service_projects_platform_admin_all on public.service_projects;
create policy service_projects_platform_admin_all on public.service_projects for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

drop policy if exists briefing_versions_owner_read on public.briefing_versions;
create policy briefing_versions_owner_read on public.briefing_versions for select to authenticated using (exists (select 1 from public.service_projects p where p.id = project_id and p.user_id = auth.uid()));
drop policy if exists briefing_versions_platform_admin_all on public.briefing_versions;
create policy briefing_versions_platform_admin_all on public.briefing_versions for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
