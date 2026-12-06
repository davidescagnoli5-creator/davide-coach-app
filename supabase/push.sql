-- Step 10: notifiche push (Web Push VAPID; FCM per l'app Android se attivato). Nessun DROP.
create extension if not exists pg_net;

create table if not exists public.push_subs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'web' check (kind in ('web', 'fcm')),
  endpoint text not null unique,
  p256dh text, auth text, ua text default '',
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'push_subs' and policyname = 'push: miei') then
    create policy "push: miei" on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
grant select, insert, update, delete on public.push_subs to authenticated;

-- configurazione privata (chiavi VAPID, FCM): nessun permesso per gli utenti, la legge solo la funzione con la service role
create table if not exists public.push_cfg (k text primary key, v text not null);
alter table public.push_cfg enable row level security;
revoke all on public.push_cfg from anon, authenticated;

-- notifiche non ancora viste (numero sull'icona) e registro anti doppioni
create table if not exists public.push_state (user_id uuid primary key references public.profiles(id) on delete cascade, unread int not null default 0, updated_at timestamptz not null default now());
alter table public.push_state enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'push_state' and policyname = 'push stato: mio') then
    create policy "push stato: mio" on public.push_state for select to authenticated using (user_id = auth.uid());
  end if;
end $$;
grant select on public.push_state to authenticated;
create table if not exists public.push_log (k text primary key, at timestamptz not null default now());
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

create or replace function public.push_seen() returns void language sql security definer set search_path = public as $$
  update public.push_state set unread = 0, updated_at = now() where user_id = auth.uid();
$$;
grant execute on function public.push_seen() to authenticated;

-- ogni evento chiama la funzione "push" (Supabase Edge Function), che decide chi avvisare
create or replace function public.push_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
    body := jsonb_build_object('t', TG_TABLE_NAME, 'op', TG_OP, 'id', to_jsonb(new) -> 'id', 'row', to_jsonb(new) - 'questions' - 'answers' - 'data' - 'items'),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  return new;
exception when others then return new; -- una notifica fallita non blocca mai il salvataggio
end $$;

create or replace trigger push_messages after insert on public.messages for each row execute function public.push_event();
create or replace trigger push_map_notes after insert or update of status, reply on public.map_notes for each row execute function public.push_event();
create or replace trigger push_com_posts after insert on public.com_posts for each row execute function public.push_event();
create or replace trigger push_com_comments after insert on public.com_comments for each row execute function public.push_event();
create or replace trigger push_posts after insert on public.posts for each row execute function public.push_event();
create or replace trigger push_form_assign after insert on public.form_assign for each row execute function public.push_event();
create or replace trigger push_workout_logs after insert on public.workout_logs for each row execute function public.push_event();
create or replace trigger push_points after insert on public.points for each row when (new.kind = 'bonus') execute function public.push_event();
create or replace trigger push_workouts after insert on public.workouts for each row execute function public.push_event();
