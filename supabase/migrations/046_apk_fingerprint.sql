-- Fingerprint SHA-256 da chave que assinou o APK gerado automaticamente.
-- Alimenta /.well-known/assetlinks.json para o aplicativo abrir em tela
-- cheia (TWA verificado), sem barra do navegador. Preenchida sozinha pelo
-- callback da geração (GitHub Actions); ninguém digita isso na mão.
alter table public.client_apps
  add column if not exists apk_fingerprint text
  check (apk_fingerprint is null or char_length(apk_fingerprint) <= 100);
