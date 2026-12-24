-- Migração 047 (23/12/2026): reforço da 045. O upload do ZIP do site
-- falhava ao salvar em site_files; garante a tabela, as permissões do
-- service_role (usado pelo servidor) e recarrega o cache de schema do
-- PostgREST. Só aditiva/idempotente.

create table if not exists public.site_files (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references public.service_briefs(id) on delete cascade,
  path text not null check (char_length(path) between 1 and 200),
  content_type text not null check (char_length(content_type) <= 80),
  content text not null,
  is_base64 boolean not null default false,
  size_bytes integer not null check (size_bytes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brief_id, path)
);
create index if not exists site_files_brief_idx on public.site_files (brief_id);
alter table public.site_files enable row level security;
drop policy if exists site_files_admin_all on public.site_files;
create policy site_files_admin_all on public.site_files
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
grant all on public.site_files to service_role;
grant select, insert, update, delete on public.site_files to authenticated;
notify pgrst, 'reload schema';
