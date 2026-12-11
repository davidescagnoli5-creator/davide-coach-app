-- Check-in periodico configurabile dal coach (r36, patch L2) — SOLO aggiunte, nessun DROP/DELETE di dati.
-- Scelte Davide (2026-12-11): cambio voci/cadenza vale dal periodo successivo (snapshot per periodo);
-- cambio cadenza apre subito il nuovo periodo (chiave diversa); disattivazione con messaggio chiaro al cliente.
-- PRIMA DI ESEGUIRE: copia di sicurezza delle tabelle toccate (regola Davide 2026-12-11):
--   create table public._bak_forms_20261211l2 as select * from public.forms;
--   create table public._bak_form_assign_20261211l2 as select * from public.form_assign;
-- (le copie _bak_ restano finché Davide non ne autorizza la rimozione)

-- 1) Configurazione check-in per coach: questionario scelto (forms.kind='check') + cadenza.
create table if not exists public.checkin_config (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  form_id bigint references public.forms(id) on delete set null,
  cadence text not null default 'weekly' check (cadence in ('daily','weekly','monthly')),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.checkin_config enable row level security;

drop policy if exists checkin_config_pro_all on public.checkin_config;
create policy checkin_config_pro_all on public.checkin_config
  for all using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()));

drop policy if exists checkin_config_client_read on public.checkin_config;
create policy checkin_config_client_read on public.checkin_config
  for select using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.pro_id = checkin_config.pro_id));

-- 2) Periodo sulle assegnazioni: le righe storiche restano con period_key null (intatte e leggibili).
alter table public.form_assign add column if not exists period_key text;
alter table public.form_assign add column if not exists cadence text;
create unique index if not exists form_assign_checkin_period_uidx
  on public.form_assign (client_id, period_key) where period_key is not null;

-- 3) Creazione idempotente del check-in del periodo corrente (chiamata dal cliente all'apertura di #checkin).
--    La cadenza effettiva viene dalla configurazione del coach (o default settimanale): il parametro
--    p_cadence del client è accettato solo se coerente, così un client non può forzare periodi arbitrari.
--    La chiave periodo è validata per formato e prefisso coerente con la cadenza.
--    Snapshot di titolo/intro/domande dal form scelto, come per le assegnazioni manuali:
--    cambiare voci o cadenza vale dal periodo successivo, lo storico conserva le voci di allora.
--    Cambio cadenza: la chiave del nuovo periodo è diversa → il nuovo periodo si apre subito.
--    Senza configurazione o senza form: default storico (settimanale, 5 scale 1-10 + testo libero).
create or replace function public.ensure_checkin(p_period_key text, p_cadence text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client uuid := auth.uid();
  v_pro uuid;
  v_cfg public.checkin_config%rowtype;
  v_form public.forms%rowtype;
  v_id bigint;
  v_cadence text;
  v_title text := 'Check-in settimanale';
  v_intro text := 'Due minuti. Il coach lo legge insieme ai dati dei dispositivi.';
  v_questions jsonb := '[
    {"id":"ck_energia","t":"rating","q":"Energia durante la settimana","min":1,"max":10,"disp":"slider","req":1},
    {"id":"ck_sonno","t":"rating","q":"Qualità del sonno","min":1,"max":10,"disp":"slider","req":1},
    {"id":"ck_fame","t":"rating","q":"Fame","min":1,"max":10,"disp":"slider","req":1},
    {"id":"ck_stress","t":"rating","q":"Stress","min":1,"max":10,"disp":"slider","req":1},
    {"id":"ck_aderenza","t":"rating","q":"Aderenza al piano alimentare","min":1,"max":10,"disp":"slider","req":1},
    {"id":"ck_note","t":"long","q":"Cosa è andato storto o cosa vuoi cambiare?"}
  ]'::jsonb;
begin
  if v_client is null then raise exception 'Non autenticato'; end if;
  select pro_id into v_pro from public.profiles where id = v_client;
  if v_pro is null then v_pro := v_client; end if; -- cliente autonomo: check-in base su se stesso
  select * into v_cfg from public.checkin_config where pro_id = v_pro;
  if found and not v_cfg.active then return null; end if;
  v_cadence := coalesce(v_cfg.cadence, 'weekly');
  if p_cadence is distinct from v_cadence then raise exception 'Cadenza non coerente con la configurazione'; end if;
  if v_cadence = 'daily'   and p_period_key !~ '^D:[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Chiave periodo non valida'; end if;
  if v_cadence = 'weekly'  and p_period_key !~ '^W:[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Chiave periodo non valida'; end if;
  if v_cadence = 'monthly' and p_period_key !~ '^M:[0-9]{4}-[0-9]{2}$' then raise exception 'Chiave periodo non valida'; end if;
  if found and v_cfg.form_id is not null then
    select * into v_form from public.forms where id = v_cfg.form_id and pro_id = v_pro;
    if found then
      v_title := v_form.title; v_intro := coalesce(v_form.intro, v_intro); v_questions := coalesce(v_form.questions, v_questions);
    end if;
  end if;
  insert into public.form_assign (form_id, pro_id, client_id, title, kind, intro, questions, period_key, cadence)
  values (v_cfg.form_id, v_pro, v_client, v_title, 'check', v_intro, v_questions, p_period_key, v_cadence)
  on conflict (client_id, period_key) where period_key is not null do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.form_assign where client_id = v_client and period_key = p_period_key;
  end if;
  return v_id;
end;
$$;
revoke all on function public.ensure_checkin(text, text) from public;
grant execute on function public.ensure_checkin(text, text) to authenticated;

-- Verifiche post-esecuzione (sola lettura):
--   select count(*) from public.checkin_config;                                  -- 0 finché nessun coach configura
--   select column_name from information_schema.columns
--     where table_name='form_assign' and column_name in ('period_key','cadence'); -- 2 righe
--   select public.ensure_checkin('W:2026-12-07','weekly');                        -- da sessione cliente: id riga periodo
