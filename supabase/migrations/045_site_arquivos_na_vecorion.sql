-- Migração 045 (23/12/2026): hospedagem do site do cliente DENTRO da
-- Vecorion. O código gerado NÃO vai para o Git: admin/agência autorizada
-- sobe os arquivos (HTML/CSS/JS/imagens) pelo painel no pedido de site, o
-- sistema guarda aqui e serve em /sites/<slug>/<arquivo>, sem deploy e sem
-- GitHub. Atualizar = subir arquivos novos pelo painel. Só aditiva.
-- content: texto puro (html/css/js/json/txt/svg) ou base64 (imagens/fontes).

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
-- Leitura pública é feita pelo servidor (service role) só com entrega
-- liberada; direto no banco, só admin.
drop policy if exists site_files_admin_all on public.site_files;
create policy site_files_admin_all on public.site_files
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
