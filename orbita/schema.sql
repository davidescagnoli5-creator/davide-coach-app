-- Orbita: schema del database Supabase "orbita" (ref rmlwgkcnaypvxyeolmkx), estratto dal DB di produzione il 20/12/2026.
-- Serve come riferimento e per ricreare un ambiente di prova. NON eseguirlo sul DB di produzione: esiste già.
-- RLS attiva senza policy su tutte le tabelle: il client usa solo le RPC SECURITY DEFINER qui sotto (ruolo anon).
create extension if not exists pgcrypto;
create sequence if not exists public.audits_id_seq;
create sequence if not exists public.daily_reports_id_seq;
create sequence if not exists public.snapshots_id_seq;

create table public.companies (
  id uuid not null default gen_random_uuid(),
  name text not null,
  sector text,
  access_key text not null default encode(gen_random_bytes(18), 'hex'::text),
  owner_email text,
  profile jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone not null default now(),
  short_code text
);
create table public.action_status (
  company_id uuid not null,
  action_key text not null,
  done boolean not null default false,
  updated_at timestamp with time zone not null default now()
);
create table public.audits (
  id bigint not null default nextval('audits_id_seq'::regclass),
  company_id uuid not null,
  created_at timestamp with time zone not null default now(),
  health_score integer,
  weak_point jsonb not null,
  areas jsonb not null,
  actions jsonb not null,
  funnel jsonb,
  notes jsonb
);
create table public.channels (
  company_id uuid not null,
  platform text not null,
  handle text,
  source text,
  data jsonb not null default '{}'::jsonb,
  fetched_at timestamp with time zone not null default now()
);
create table public.daily_reports (
  id bigint not null default nextval('daily_reports_id_seq'::regclass),
  company_id uuid not null,
  day date not null,
  headline text not null,
  today_action text,
  changes jsonb not null default '[]'::jsonb,
  alerts jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone not null default now()
);
create table public.snapshots (
  id bigint not null default nextval('snapshots_id_seq'::regclass),
  company_id uuid not null,
  period text not null,
  metrics jsonb not null,
  created_at timestamp with time zone not null default now()
);
create table public.sources (
  id uuid not null default gen_random_uuid(),
  company_id uuid not null,
  kind text not null,
  label text not null,
  status text not null default 'da_collegare'::text,
  last_sync timestamp with time zone,
  note text
);

alter table public.companies add constraint companies_pkey PRIMARY KEY (id);
alter table public.companies add constraint companies_access_key_key UNIQUE (access_key);
alter table public.companies add constraint companies_short_code_key UNIQUE (short_code);
alter table public.action_status add constraint action_status_pkey PRIMARY KEY (company_id, action_key);
alter table public.action_status add constraint action_status_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.audits add constraint audits_pkey PRIMARY KEY (id);
alter table public.audits add constraint audits_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.channels add constraint channels_pkey PRIMARY KEY (company_id, platform);
alter table public.channels add constraint channels_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.daily_reports add constraint daily_reports_pkey PRIMARY KEY (id);
alter table public.daily_reports add constraint daily_reports_company_id_day_key UNIQUE (company_id, day);
alter table public.daily_reports add constraint daily_reports_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.snapshots add constraint snapshots_pkey PRIMARY KEY (id);
alter table public.snapshots add constraint snapshots_company_id_period_key UNIQUE (company_id, period);
alter table public.snapshots add constraint snapshots_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.sources add constraint sources_pkey PRIMARY KEY (id);
alter table public.sources add constraint sources_company_id_kind_key UNIQUE (company_id, kind);
alter table public.sources add constraint sources_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

alter table public.action_status enable row level security;
alter table public.audits enable row level security;
alter table public.channels enable row level security;
alter table public.companies enable row level security;
alter table public.daily_reports enable row level security;
alter table public.snapshots enable row level security;
alter table public.sources enable row level security;

CREATE OR REPLACE FUNCTION public.orbita_code_login(p_code text)
 RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select access_key from public.companies
  where short_code = upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'))
$function$;

CREATE OR REPLACE FUNCTION public.orbita_dashboard(p_key text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare c public.companies;
begin
  select * into c from public.companies where access_key = p_key;
  if c.id is null then return null; end if;
  return jsonb_build_object(
    'company', jsonb_build_object('name', c.name, 'sector', c.sector, 'profile', c.profile),
    'sources', coalesce((select jsonb_agg(to_jsonb(s) - 'company_id' - 'id' order by s.kind) from public.sources s where s.company_id = c.id), '[]'),
    'audit', (select to_jsonb(a) - 'company_id' from public.audits a where a.company_id = c.id order by a.created_at desc limit 1),
    'snapshots', coalesce((select jsonb_agg(jsonb_build_object('period', s.period, 'metrics', s.metrics) order by s.period) from public.snapshots s where s.company_id = c.id), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) - 'company_id' order by r.day desc) from (select * from public.daily_reports where company_id = c.id order by day desc limit 30) r), '[]'),
    'done', coalesce((select jsonb_object_agg(action_key, done) from public.action_status where company_id = c.id), '{}'),
    'channels', coalesce((select jsonb_object_agg(ch.platform, jsonb_build_object('handle', ch.handle, 'source', ch.source, 'data', ch.data, 'fetched_at', ch.fetched_at)) from public.channels ch where ch.company_id = c.id), '{}')
  );
end $function$;

CREATE OR REPLACE FUNCTION public.orbita_gen_code()
 RETURNS text LANGUAGE plpgsql
AS $function$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..8 loop c := c || substr(a, 1 + floor(random()*32)::int, 1); end loop;
    exit when not exists (select 1 from public.companies where short_code = c);
  end loop;
  return c;
end $function$;

CREATE OR REPLACE FUNCTION public.orbita_my_code(p_key text)
 RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select short_code from public.companies where access_key = p_key
$function$;

CREATE OR REPLACE FUNCTION public.orbita_new_company(p_name text, p_sector text, p_email text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare k text; cid uuid;
begin
  if coalesce(trim(p_name),'') = '' then raise exception 'nome mancante'; end if;
  insert into public.companies(name, sector, owner_email) values (left(p_name,120), left(p_sector,120), left(p_email,200)) returning id, access_key into cid, k;
  insert into public.sources(company_id, kind, label)
    select cid, x.kind, x.label from (values ('crm','CRM e vendite'),('calendar','Calendario'),('email','Email'),('sheets','Fogli e KPI'),('docs','Documenti e processi'),('social','Social e contenuti'),('ads','Pubblicità')) as x(kind,label);
  return k;
end $function$;

CREATE OR REPLACE FUNCTION public.orbita_save_channel(p_key text, p_platform text, p_handle text, p_source text, p_data jsonb)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare cid uuid;
begin
  select id into cid from companies where access_key = p_key;
  if cid is null then return false; end if;
  if p_platform not in ('youtube','instagram','tiktok','facebook','linkedin','x','threads','google') then return false; end if;
  if octet_length(p_data::text) > 900000 then return false; end if;
  insert into channels(company_id, platform, handle, source, data, fetched_at) values (cid, p_platform, p_handle, p_source, p_data, now())
  on conflict (company_id, platform) do update set handle = excluded.handle, source = excluded.source, data = excluded.data, fetched_at = now();
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.orbita_set_code()
 RETURNS trigger LANGUAGE plpgsql
AS $function$
begin
  if new.short_code is null then new.short_code := public.orbita_gen_code(); end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.orbita_toggle_action(p_key text, p_action text, p_done boolean)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare cid uuid;
begin
  select id into cid from public.companies where access_key = p_key;
  if cid is null then return false; end if;
  insert into public.action_status(company_id, action_key, done, updated_at) values (cid, left(p_action,80), p_done, now())
  on conflict (company_id, action_key) do update set done = excluded.done, updated_at = now();
  return true;
end $function$;

CREATE TRIGGER orbita_set_code BEFORE INSERT ON public.companies FOR EACH ROW EXECUTE FUNCTION orbita_set_code();
