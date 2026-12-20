-- Step 69 · Calendario del cliente nei due sensi (coach e AI possono aggiungere e spostare impegni).
-- Solo aggiunte: due colonne nuove, una tabella nuova, una funzione aggiornata con la stessa logica di prima più le regole nuove.
-- Nessuna tabella o dato cancellato. Si può rieseguire.
--
--   client_cal.coach_edit   il cliente permette al coach (e alle proposte AI che il coach conferma) di aggiungere,
--                           spostare e cancellare impegni nel suo calendario. Parte spento, vale solo con "Orari e titoli".
--   client_cal_adds         gli impegni messi da Meridian nel calendario del cliente (dal coach, dall'AI o dal cliente stesso
--                           con "Metti in calendario"). Con Google collegato vivono anche su Google (gcal_id);
--                           senza Google arrivano nel calendario del cliente dal link iCal dell'app e dall'app Android.
--   cal_feed_adds(token)    stessi impegni per il link iCal (Apple, Outlook, Google via link).
--   Avviso al cliente       ogni impegno aggiunto o spostato dal coach/AI crea una notifica (centro notifiche + push).

alter table public.client_cal add column if not exists coach_edit boolean not null default false;

create or replace function public.client_cal_clean() returns trigger language plpgsql set search_path = public as $$
begin
  if new.level = 'off' then new.events := '[]'::jsonb; new.ai := false; end if;
  if new.level = 'busy' then
    new.events := coalesce((select jsonb_agg(e - 't' - 'loc' - 'cal') from jsonb_array_elements(new.events) e), '[]'::jsonb);
  end if;
  if new.level <> 'full' then new.coach_edit := false; end if; -- modificare senza vedere i titoli non ha senso
  if tg_op = 'INSERT' or new.level is distinct from old.level or new.ai is distinct from old.ai or new.coach_edit is distinct from old.coach_edit then new.consent_at := now(); end if;
  new.updated_at := now();
  return new;
end $$;

create table if not exists public.client_cal_adds (
  id bigserial primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  made_by text not null default 'coach' check (made_by in ('coach', 'ai', 'client')),
  kind text not null default 'other' check (kind in ('train', 'meal', 'supp', 'shop', 'info', 'other')),
  title text not null check (length(title) between 1 and 200),
  note text not null default '' check (length(note) <= 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  gcal_id text,
  gcal_cal text,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at - starts_at <= interval '24 hours')
);
create index if not exists client_cal_adds_idx on public.client_cal_adds (client_id, starts_at);
alter table public.client_cal_adds enable row level security;
do $p$ begin
  if not exists (select 1 from pg_policies where tablename = 'client_cal_adds' and policyname = 'agg cal: cliente') then
    create policy "agg cal: cliente" on public.client_cal_adds for all to authenticated
      using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_cal_adds' and policyname = 'agg cal: coach legge') then
    create policy "agg cal: coach legge" on public.client_cal_adds for select to authenticated
      using (public.is_my_client(client_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_cal_adds' and policyname = 'agg cal: coach scrive') then
    create policy "agg cal: coach scrive" on public.client_cal_adds for insert to authenticated
      with check (pro_id = (select auth.uid()) and made_by in ('coach', 'ai') and public.is_my_client(client_id)
        and exists (select 1 from public.client_cal c where c.client_id = client_cal_adds.client_id and c.coach_edit));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_cal_adds' and policyname = 'agg cal: coach modifica') then
    create policy "agg cal: coach modifica" on public.client_cal_adds for update to authenticated
      using (public.is_my_client(client_id) and exists (select 1 from public.client_cal c where c.client_id = client_cal_adds.client_id and c.coach_edit))
      with check (public.is_my_client(client_id));
  end if;
end $p$;
grant select, insert, update, delete on public.client_cal_adds to authenticated;
grant usage, select on sequence public.client_cal_adds_id_seq to authenticated;

-- avviso al cliente quando il coach o l'AI aggiungono, spostano o tolgono un impegno senza Google
-- (con Google l'avviso lo manda la funzione gcal, che fa la modifica)
create or replace function public.client_cal_adds_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare nid bigint; v_who text; v_body text; v_ref text;
begin
  if new.made_by = 'client' or new.gcal_id is not null then return new; end if;
  if tg_op = 'UPDATE' and new.starts_at = old.starts_at and new.ends_at = old.ends_at and new.status = old.status and new.title = old.title then return new; end if;
  select coalesce(nullif(name, ''), 'Il coach') into v_who from public.profiles where id = new.pro_id;
  v_body := case when new.status = 'cancelled' then v_who || ' ha tolto «' || new.title || '» dal tuo calendario'
               when tg_op = 'INSERT' then v_who || case when new.made_by = 'ai' then ' (con l''AI)' else '' end || ' ha aggiunto «' || new.title || '» '
               else v_who || ' ha spostato «' || new.title || '» a ' end
          || case when new.status = 'cancelled' then '' else to_char(new.starts_at at time zone 'Europe/Rome', 'DD/MM "alle" HH24:MI') end;
  v_ref := 'caladd-' || new.id || '-' || lower(tg_op) || '-' || (extract(epoch from clock_timestamp()) * 1000)::bigint;
  insert into public.notifications (user_id, category, type, title, body, url, ref)
  values (new.client_id, 'promemoria', 'cal_edit', 'Calendario aggiornato', v_body, '/#agenda', v_ref)
  on conflict (user_id, ref) where ref is not null do nothing returning id into nid;
  if nid is not null then
    begin
      perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
        body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid),
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
    exception when others then null; end;
  end if;
  return new;
exception when others then return new; -- un avviso fallito non blocca mai il salvataggio
end $$;
do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'client_cal_adds_notify' and tgrelid = 'public.client_cal_adds'::regclass) then
    create trigger client_cal_adds_notify after insert or update on public.client_cal_adds for each row execute function public.client_cal_adds_notify();
  end if;
end $t$;

-- impegni Meridian per il link iCal personale (stesso token segreto di cal_feed)
create or replace function public.cal_feed_adds(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f public.cal_feeds;
begin
  if p_token is null or length(p_token) < 20 then return null; end if;
  select * into f from public.cal_feeds where token = p_token; if not found then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'note', a.note, 'start', a.starts_at, 'end', a.ends_at, 'by', a.made_by) order by a.starts_at)
    from public.client_cal_adds a where a.client_id = f.user_id and a.status = 'active' and a.gcal_id is null
      and a.ends_at > now() - interval '7 days' and a.starts_at < now() + interval '90 days'), '[]'::jsonb);
end $$;
revoke execute on function public.cal_feed_adds(text) from public;
grant execute on function public.cal_feed_adds(text) to anon, authenticated;

-- verifica: deve restituire colonna 1, tabella 1, regole 4, trigger 1
select (select count(*) from information_schema.columns where table_name = 'client_cal' and column_name = 'coach_edit') as colonna,
       (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'client_cal_adds') as tabella,
       (select count(*) from pg_policies where tablename = 'client_cal_adds') as regole,
       (select count(*) from pg_trigger where tgname = 'client_cal_adds_notify') as trigger_avviso;
