-- Migração 044 (23/12/2026): convite de cliente cadastrado pela agência/admin.
-- Modelo definido pelo Fabricio: a agência cadastra o site/loja com o e-mail
-- do cliente e manda convite; o cliente cria a PRÓPRIA senha (agência nunca
-- cria senha pelo cliente); ao aceitar, pedidos/sites lançados com aquele
-- e-mail (service_briefs sem user_id) são vinculados à conta dele; no perfil
-- dele fica a opção "Permitir agência Vecorion gerenciar meus negócios
-- dentro da Vecorion" (autorizar/revogar, com registro). Só aditiva.

create table if not exists public.client_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 5 and 160),
  name text check (name is null or char_length(name) <= 120),
  partner_id uuid references public.partners(id) on delete set null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists client_invites_email_idx
  on public.client_invites (lower(email), created_at desc);
alter table public.client_invites enable row level security;
drop policy if exists client_invites_admin_all on public.client_invites;
create policy client_invites_admin_all on public.client_invites
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Histórico de autorizações/revogações da agência (registro completo, além
-- de authorized_at/revoked_at em partner_clients).
create table if not exists public.partner_authorization_log (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  client_user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('autorizou','revogou')),
  created_at timestamptz not null default now()
);
create index if not exists partner_authorization_log_client_idx
  on public.partner_authorization_log (client_user_id, created_at desc);
alter table public.partner_authorization_log enable row level security;
drop policy if exists partner_authorization_log_client_read on public.partner_authorization_log;
create policy partner_authorization_log_client_read on public.partner_authorization_log
  for select to authenticated using (client_user_id = auth.uid());
drop policy if exists partner_authorization_log_admin_all on public.partner_authorization_log;
create policy partner_authorization_log_admin_all on public.partner_authorization_log
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());
