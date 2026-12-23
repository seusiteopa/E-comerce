-- Migração 042 (Etapa 6 — 23/12/2026): agência com carteira de clientes +
-- comissão recorrente configurável. Só aditiva: novas tabelas/colunas,
-- nenhum dado apagado ou renomeado, RLS com isolamento (agência só vê a
-- carteira dela; cliente só vê os dados dele; admin vê tudo).
-- Modelo: o cliente se registra sozinho, com a conta dele; a plataforma
-- distribui manualmente cada cliente para uma agência (nada automático
-- por link); a agência só acessa lojas/serviços depois da autorização
-- registrada do cliente. Comissão: percentual configurável no painel
-- (geral, com valor próprio por agência quando definido); vazio = sem
-- cálculo ("a definir"). Sem pagamento automático: só registro/extrato.

-- Percentual próprio da agência (opcional; vazio usa o geral).
alter table public.partners
  add column if not exists commission_percent numeric(5,2)
    check (commission_percent is null or (commission_percent >= 0 and commission_percent <= 100));

-- Percentual geral da comissão (linha única; nasce vazio = "a definir").
create table if not exists public.partner_commission_settings (
  id integer primary key check (id = 1),
  commission_percent numeric(5,2)
    check (commission_percent is null or (commission_percent >= 0 and commission_percent <= 100)),
  updated_at timestamptz not null default now()
);
insert into public.partner_commission_settings (id) values (1) on conflict (id) do nothing;
alter table public.partner_commission_settings enable row level security;
drop policy if exists partner_commission_settings_admin_all on public.partner_commission_settings;
create policy partner_commission_settings_admin_all on public.partner_commission_settings
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Carteira: um cliente pertence a no máximo uma agência por vez.
-- status: aguardando_autorizacao (distribuído, cliente ainda não autorizou)
--         autorizado (acesso liberado) | revogado (cliente retirou o acesso)
create table if not exists public.partner_clients (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  client_user_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'aguardando_autorizacao'
    check (status in ('aguardando_autorizacao','autorizado','revogado')),
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  authorized_at timestamptz,
  revoked_at timestamptz,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists partner_clients_partner_idx
  on public.partner_clients (partner_id, status);
alter table public.partner_clients enable row level security;
-- Cliente vê o próprio vínculo; agência vê só a carteira dela.
drop policy if exists partner_clients_client_read on public.partner_clients;
create policy partner_clients_client_read on public.partner_clients
  for select to authenticated using (client_user_id = auth.uid());
drop policy if exists partner_clients_partner_read on public.partner_clients;
create policy partner_clients_partner_read on public.partner_clients
  for select to authenticated using (exists (
    select 1 from public.partners p
    where p.id = partner_id and p.owner_user_id = auth.uid()
  ));
drop policy if exists partner_clients_admin_all on public.partner_clients;
create policy partner_clients_admin_all on public.partner_clients
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Extrato de comissão: um lançamento por pagamento/venda que gerou comissão
-- (assinatura/pacote, venda na loja do cliente ou cobrança da loja), com o
-- percentual aplicado registrado. Status: pendente (a pagar), pago (a
-- plataforma pagou por fora e marcou aqui), cancelado.
create table if not exists public.partner_commission_entries (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  client_user_id uuid not null references auth.users(id) on delete cascade,
  source_kind text not null
    check (source_kind in ('assinatura','pacote','play_store','venda_loja','cobranca_loja')),
  source_id text not null check (char_length(source_id) between 1 and 120),
  description text not null check (char_length(description) between 2 and 200),
  base_amount_cents integer not null check (base_amount_cents > 0),
  commission_percent numeric(5,2) not null
    check (commission_percent >= 0 and commission_percent <= 100),
  commission_cents integer not null check (commission_cents >= 0),
  reference_at timestamptz not null,
  status text not null default 'pendente'
    check (status in ('pendente','pago','cancelado')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partner_id, source_kind, source_id)
);
create index if not exists partner_commission_entries_partner_idx
  on public.partner_commission_entries (partner_id, reference_at desc);
create index if not exists partner_commission_entries_client_idx
  on public.partner_commission_entries (client_user_id, reference_at desc);
alter table public.partner_commission_entries enable row level security;
-- Agência lê só o extrato dela; escrita só pela plataforma (backend/admin).
drop policy if exists partner_commission_entries_partner_read on public.partner_commission_entries;
create policy partner_commission_entries_partner_read on public.partner_commission_entries
  for select to authenticated using (exists (
    select 1 from public.partners p
    where p.id = partner_id and p.owner_user_id = auth.uid()
  ));
drop policy if exists partner_commission_entries_admin_all on public.partner_commission_entries;
create policy partner_commission_entries_admin_all on public.partner_commission_entries
  for all to public using (private.is_platform_admin()) with check (private.is_platform_admin());

-- Papel "agencia" em store_members: o código antigo já tentava gravar esse
-- papel, mas a constraint da 016 só aceitava dono/gerente/equipe (a criação
-- de loja pela agência falhava e desfazia). Amplia sem apagar nada.
alter table public.store_members drop constraint if exists store_members_role_check;
alter table public.store_members add constraint store_members_role_check
  check (role in ('dono','gerente','equipe','agencia'));

-- Vínculos antigos loja→agência viram carteira aguardando autorização do
-- cliente dono da loja (a conta continua do cliente; nada é liberado sem o
-- "autorizo" dele). Lojas cuja dona é a própria agência ficam de fora.
insert into public.partner_clients (partner_id, client_user_id, status)
select distinct s.partner_id, s.owner_id, 'aguardando_autorizacao'
from public.stores s
join public.partners p on p.id = s.partner_id
where s.partner_id is not null
  and s.owner_id is not null
  and s.owner_id <> p.owner_user_id
on conflict (client_user_id) do nothing;
