-- Step 31: avvisi del coach fuori dall'app (push, email, Telegram, WhatsApp) su segnali ed eventi,
-- subito o con riepilogo alle ore scelte. Le scelte sono in profiles.prefs.notify (le salva l'app).
-- Il motore è la Edge Function "notify", chiamata da pg_cron ogni 10 minuti con una chiave in push_cfg (k = 'notify_key').
-- Nessun DROP, nessun dato toccato: si può rilanciare.
-- Comprende anche lo step 28 (push_seen con il numero), che serve al numero sull'icona.

create or replace function public.push_seen(n int) returns void language sql security definer set search_path = public as $$
  update public.push_state set unread = greatest(0, least(coalesce(n, 0), 999)), updated_at = now() where user_id = auth.uid();
$$;
grant execute on function public.push_seen(int) to authenticated;

-- stato per persona: chat Telegram collegata, ultimo controllo degli eventi, ultimo riepilogo
create table if not exists public.notify_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tg_chat text,
  ev_since timestamptz,
  last_digest text,
  primed boolean not null default false,
  updated_at timestamptz not null default now()
);
-- avvisi già mandati (anti-doppioni: un segnale si manda una volta finché non cambia)
create table if not exists public.notify_sent (
  user_id uuid not null references public.profiles(id) on delete cascade,
  k text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, k)
);
create index if not exists notify_sent_at on public.notify_sent (sent_at);
-- solo la Edge Function (service role) legge e scrive: RLS attiva senza policy per gli utenti
alter table public.notify_state enable row level security;
alter table public.notify_sent enable row level security;
revoke all on public.notify_state from anon, authenticated;
revoke all on public.notify_sent from anon, authenticated;

insert into public.push_cfg (k, v) values ('notify_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (k) do nothing;

create or replace function public.notify_tick() returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/notify',
    body := '{"action":"tick"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-key', (select v from public.push_cfg where k = 'notify_key')),
    timeout_milliseconds := 55000);
end $$;
revoke execute on function public.notify_tick() from public, anon, authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'notify_tick') then
    perform cron.schedule('notify_tick', '*/10 * * * *', 'select public.notify_tick()');
  end if;
end $$;

-- canali da collegare (li incolla l'amministratore, mai nel codice):
--   insert into public.push_cfg (k, v) values ('resend_key', 're_...'), ('mail_from', 'Davide Coach <onboarding@resend.dev>') on conflict (k) do update set v = excluded.v;
--   insert into public.push_cfg (k, v) values ('tg_token', '123456:ABC...'), ('tg_bot', 'NomeDelBot') on conflict (k) do update set v = excluded.v;
--   insert into public.push_cfg (k, v) values ('wa_token', 'EAAG...'), ('wa_phone_id', '1234567890'), ('wa_template', 'avviso_coach') on conflict (k) do update set v = excluded.v;
