-- Migração 035: cobrança avulsa (valor e descrição definidos pelo dono da plataforma no momento do envio).
-- Permite várias cobranças avulsas no mesmo dia para a mesma loja; as demais continuam únicas por período.
alter table public.billing_invoices drop constraint if exists billing_invoices_kind_check;
alter table public.billing_invoices add constraint billing_invoices_kind_check check (kind in ('mensalidade','destaque','implantacao','cobranca'));
alter table public.billing_invoices drop constraint if exists billing_invoices_store_period_kind_key;
create unique index if not exists billing_invoices_period_unique on public.billing_invoices (store_id, period_start, kind) where kind <> 'cobranca';
alter table public.billing_invoices add column if not exists description text check (description is null or char_length(description) <= 120);
