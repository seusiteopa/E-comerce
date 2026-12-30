-- 049 — Serviço de restaurante/lanchonete à parte da loja (pedido 30/12/2026).
-- NÃO APLICADA em produção ainda: aplicar só com ok de Fabricio, junto do
-- deploy de 15/01/2027, depois de ele definir o preço do serviço.
--
-- O tenant continua em public.stores com store_type='restaurante' (já existe
-- desde a 016; Pama Kakis já usa). O que muda é a cobrança: restaurante vira
-- serviço próprio, com preço configurável no painel (platform_service_prices)
-- e assinatura própria (service_subscriptions.service_kind='restaurante'),
-- separada da assinatura de loja. Enquanto o preço estiver vazio, o sistema
-- mostra "valor a definir" e não cria/cobra restaurante nenhum.

alter table public.platform_service_prices
  drop constraint if exists platform_service_prices_service_kind_check;
alter table public.platform_service_prices
  add constraint platform_service_prices_service_kind_check
  check (service_kind in ('robo','curso','app','restaurante'));

alter table public.service_subscriptions
  drop constraint if exists service_subscriptions_service_kind_check;
alter table public.service_subscriptions
  add constraint service_subscriptions_service_kind_check
  check (service_kind in ('loja','site','redes-sociais','gestao-anuncios','curso','robo','app','restaurante'));
