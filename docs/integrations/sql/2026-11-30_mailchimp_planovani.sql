-- Mailchimp: pravidelné spouštění Edge Function mailchimp-sync.
--
-- Proč: v projektu chybí pg_cron i pg_net, takže mailchimp-sync nikdo
-- nevolá a nic se do Mailchimpu nedostane, ani když se zapne sync_mode.
--
-- Spouští Lukáš v Supabase → SQL Editor, po krocích. Hodnotu tajemství
-- vkládá jen sem do editoru, nikam jinam.

-- 1) Rozšíření (Database → Extensions to umí i proklikem)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2) Stejná hodnota jako Edge Function secret MAILCHIMP_CRON_SECRET (min. 32 znaků)
select vault.create_secret('SEM_VLOZTE_MAILCHIMP_CRON_SECRET', 'mailchimp_cron_secret');

-- 3) Volání každou minutu (funkce zpracuje 3 kontakty na jedno volání)
select cron.schedule(
  'mailchimp-sync',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://pyszyifahjyibazkmzzm.supabase.co/functions/v1/mailchimp-sync',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'mailchimp_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  );
  $$
);

-- 4) Nejdřív jen pozorovat: čte Mailchimp, nic tam nezapisuje, žádné e-maily
update mail_integration_health set sync_mode = 'observe' where id;

-- 5) AŽ PO KONTROLE a s GO: ostrý provoz. Novým kontaktům se souhlasem
--    odejde z Mailchimpu potvrzovací e-mail (double opt-in).
-- update mail_integration_health set sync_mode = 'live' where id;

-- Kontrola
-- select sync_mode, last_run_at, last_result from mail_integration_health;
-- select status_code, left(content::text, 200), created from net._http_response order by created desc limit 5;

-- Zastavení kdykoli
-- update mail_integration_health set sync_mode = 'off' where id;
-- select cron.unschedule('mailchimp-sync');
