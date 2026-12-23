-- Migração 043: cadastra no sistema os sites já feitos fora dele (Doces da Marga,
-- Jonathan Carvalho eletricista e jardinagem do Fabricio), como pedidos de site
-- entregues lançados pela plataforma/agência. Sem conta do cliente (user_id nulo),
-- sem pagamento inventado: cobrança combinada por fora. Idempotente.
insert into public.service_briefs (kind, name, whatsapp, email, business, description, references_text, status)
select 'site', 'Doces da Marga', '5519982488823', null, 'Doces da Marga',
  'Site já feito e entregue, cadastrado pela plataforma. Site no ar: https://docesdamarga.netlify.app/ . Cobrança combinada por fora do sistema.',
  'https://docesdamarga.netlify.app/', 'concluido'
where not exists (select 1 from public.service_briefs where business = 'Doces da Marga' and kind = 'site');

insert into public.service_briefs (kind, name, whatsapp, email, business, description, references_text, status)
select 'site', 'Jonathan Carvalho', '5519982620973', 'jonnycarvalho25@gmail.com', 'Jonathan Carvalho Eletricista',
  'Site de eletricista já feito e entregue, cadastrado pela plataforma. Site no ar: https://eletricaja.netlify.app/ . Cobrança combinada por fora do sistema.',
  'https://eletricaja.netlify.app/', 'concluido'
where not exists (select 1 from public.service_briefs where business = 'Jonathan Carvalho Eletricista' and kind = 'site');

insert into public.service_briefs (kind, name, whatsapp, email, business, description, references_text, status)
select 'site', 'Fabricio', '5519991892801', null, 'Fabricio Jardinagem',
  'Site de jardinagem já feito e entregue, cadastrado pela plataforma. Site no ar: https://jardinagemfabricio.netlify.app/ .',
  'https://jardinagemfabricio.netlify.app/', 'concluido'
where not exists (select 1 from public.service_briefs where business = 'Fabricio Jardinagem' and kind = 'site');
