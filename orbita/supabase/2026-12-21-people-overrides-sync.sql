-- Orbita: override persone + audit + eventi sync WhatsApp/SQUAD.
-- Eseguire una volta nel SQL Editor del progetto Orbita rmlwgkcnaypvxyeolmkx.
-- Nessuna DELETE/DROP. RLS deny-all: accesso solo via RPC SECURITY DEFINER con chiave azienda.
begin;
create table if not exists public.people_overrides(
 company_id uuid not null references public.companies(id) on delete cascade,
 person_key text not null, area text, name text, contact_id text,
 fields jsonb not null default '{}'::jsonb, source text not null default 'locale',
 actor text, updated_at timestamptz not null default now(),
 primary key(company_id,person_key));
create table if not exists public.people_override_audit(
 id bigint generated always as identity primary key,
 company_id uuid not null references public.companies(id) on delete cascade,
 person_key text not null, area text, name text, contact_id text,
 old_fields jsonb, new_fields jsonb not null, source text not null,
 actor text, created_at timestamptz not null default now());
create table if not exists public.sync_events(
 id bigint generated always as identity primary key,
 company_id uuid not null references public.companies(id) on delete cascade,
 event_key text not null, person_key text, contact_id text, name text,
 kind text not null, status text not null default 'dichiarato',
 amount numeric, due_date date, confidence numeric, evidence jsonb not null default '{}'::jsonb,
 applied_squad boolean not null default false, applied_orbita boolean not null default false,
 needs_davide boolean not null default false, created_at timestamptz not null default now(),
 unique(company_id,event_key));
alter table public.people_overrides enable row level security;
alter table public.people_override_audit enable row level security;
alter table public.sync_events enable row level security;

create or replace function public.orbita_save_people_override(
 p_key text,p_person_key text,p_area text,p_name text,p_contact_id text,
 p_fields jsonb,p_source text default 'locale',p_actor text default 'Davide')
returns boolean language plpgsql security definer set search_path=public as $$
declare cid uuid; old jsonb;
begin
 select id into cid from companies where access_key=p_key; if cid is null then return false; end if;
 if coalesce(trim(p_person_key),'')='' or octet_length(coalesce(p_fields,'{}')::text)>20000 then return false; end if;
 select fields into old from people_overrides where company_id=cid and person_key=left(p_person_key,240);
 insert into people_overrides(company_id,person_key,area,name,contact_id,fields,source,actor,updated_at)
 values(cid,left(p_person_key,240),left(p_area,80),left(p_name,160),left(p_contact_id,80),coalesce(p_fields,'{}'),left(coalesce(p_source,'locale'),40),left(p_actor,80),now())
 on conflict(company_id,person_key) do update set area=excluded.area,name=excluded.name,contact_id=excluded.contact_id,
   fields=people_overrides.fields||excluded.fields,source=excluded.source,actor=excluded.actor,updated_at=now();
 insert into people_override_audit(company_id,person_key,area,name,contact_id,old_fields,new_fields,source,actor)
 values(cid,left(p_person_key,240),left(p_area,80),left(p_name,160),left(p_contact_id,80),old,coalesce(p_fields,'{}'),left(coalesce(p_source,'locale'),40),left(p_actor,80));
 return true;
end $$;

create or replace function public.orbita_ingest_sync_event(
 p_key text,p_event_key text,p_person_key text,p_contact_id text,p_name text,
 p_kind text,p_status text,p_amount numeric,p_due_date date,p_confidence numeric,
 p_evidence jsonb,p_applied_squad boolean default false,p_needs_davide boolean default false,
 p_fields jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare cid uuid; inserted boolean;
begin
 select id into cid from companies where access_key=p_key; if cid is null then return jsonb_build_object('ok',false,'error','key'); end if;
 insert into sync_events(company_id,event_key,person_key,contact_id,name,kind,status,amount,due_date,confidence,evidence,applied_squad,applied_orbita,needs_davide)
 values(cid,left(p_event_key,240),left(p_person_key,240),left(p_contact_id,80),left(p_name,160),left(p_kind,60),left(coalesce(p_status,'dichiarato'),60),p_amount,p_due_date,p_confidence,coalesce(p_evidence,'{}'),coalesce(p_applied_squad,false),true,coalesce(p_needs_davide,false))
 on conflict(company_id,event_key) do nothing returning true into inserted;
 if inserted is not true then return jsonb_build_object('ok',true,'duplicate',true); end if;
 if coalesce(p_person_key,'')<>'' and coalesce(p_fields,'{}')<>'{}'::jsonb then
   perform orbita_save_people_override(p_key,p_person_key,null,p_name,p_contact_id,p_fields,'sync-whatsapp','presidio');
 end if;
 return jsonb_build_object('ok',true,'duplicate',false);
end $$;

-- Dashboard: stessa forma precedente + overrides, audit recente, sync recente.
create or replace function public.orbita_dashboard(p_key text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare c public.companies;
begin
 select * into c from public.companies where access_key=p_key; if c.id is null then return null; end if;
 return jsonb_build_object(
  'company',jsonb_build_object('name',c.name,'sector',c.sector,'profile',c.profile),
  'sources',coalesce((select jsonb_agg(to_jsonb(s)-'company_id'-'id' order by s.kind) from public.sources s where s.company_id=c.id),'[]'),
  'audit',(select to_jsonb(a)-'company_id' from public.audits a where a.company_id=c.id order by a.created_at desc limit 1),
  'snapshots',coalesce((select jsonb_agg(jsonb_build_object('period',s.period,'metrics',s.metrics) order by s.period) from public.snapshots s where s.company_id=c.id),'[]'),
  'reports',coalesce((select jsonb_agg(to_jsonb(r)-'company_id' order by r.day desc) from (select * from public.daily_reports where company_id=c.id order by day desc limit 30)r),'[]'),
  'done',coalesce((select jsonb_object_agg(action_key,done) from public.action_status where company_id=c.id),'{}'),
  'channels',coalesce((select jsonb_object_agg(ch.platform,jsonb_build_object('handle',ch.handle,'source',ch.source,'data',ch.data,'fetched_at',ch.fetched_at)) from public.channels ch where ch.company_id=c.id),'{}'),
  'overrides',coalesce((select jsonb_agg(jsonb_build_object('person_key',o.person_key,'area',o.area,'name',o.name,'contact_id',o.contact_id,'fields',o.fields,'source',o.source,'actor',o.actor,'updated_at',o.updated_at) order by o.updated_at desc) from public.people_overrides o where o.company_id=c.id),'[]'),
  'override_audit',coalesce((select jsonb_agg(to_jsonb(a)-'company_id' order by a.created_at desc) from (select * from public.people_override_audit where company_id=c.id order by created_at desc limit 50)a),'[]'),
  'sync_events',coalesce((select jsonb_agg(to_jsonb(e)-'company_id' order by e.created_at desc) from (select * from public.sync_events where company_id=c.id order by created_at desc limit 50)e),'[]')
 );
end $$;
commit;
select 'overrides_ready' as stato,
 (select count(*) from public.people_overrides) as override,
 (select count(*) from public.sync_events) as eventi_sync;
