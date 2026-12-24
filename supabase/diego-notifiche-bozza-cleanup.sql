-- Diego Fumagalli: notifiche generate importando sedute in un mesociclo BOZZA.
-- NON eseguire la parte DELETE senza sì esplicito di Davide.
-- 1) CONTEGGIO E DETTAGLIO (sola lettura): eseguire prima solo questa query.
with diego as (
  select id from public.profiles where lower(name) = 'diego fumagalli'
), candidate as (
  select n.id, n.user_id, n.type, n.title, n.body, n.ref, n.read_at, n.created_at,
         w.id as workout_id, w.name as workout_name, w.archived, w.cycle ->> 'st' as cycle_st,
         w.start_date, w.weeks, w.created_at as workout_created_at
  from public.notifications n
  join diego d on d.id = n.user_id
  join public.workouts w
    on w.client_id = n.user_id
   and n.ref like 'wk:' || w.id::text || ':%'
  where n.type = 'workout_new'
    and coalesce(w.cycle ->> 'st', '') in ('draft', 'ok')
    and coalesce(w.cycle ->> 'sentAt', '') = ''
)
select count(*) as notifiche_bozza_da_pulire,
       count(*) filter (where read_at is null) as non_lette,
       min(created_at) as prima, max(created_at) as ultima
from candidate;

-- Dettaglio righe candidate (sola lettura):
-- select n.id, n.created_at, n.read_at, n.ref, n.title, w.id workout_id, w.name, w.cycle->>'st' st
-- from public.notifications n
-- join public.profiles p on p.id=n.user_id and lower(p.name)='diego fumagalli'
-- join public.workouts w on w.client_id=n.user_id and n.ref like 'wk:'||w.id::text||':%'
-- where n.type='workout_new' and coalesce(w.cycle->>'st','') in ('draft','ok') and coalesce(w.cycle->>'sentAt','')=''
-- order by n.created_at;

-- 2) CLEANUP SOLO DOPO SÌ DAVIDE: backup, delete mirata, riallineamento badge.
-- begin;
-- create table if not exists public._bak_notifications_diego_bozza_20261223 as
-- select n.* from public.notifications n
-- join public.profiles p on p.id=n.user_id and lower(p.name)='diego fumagalli'
-- join public.workouts w on w.client_id=n.user_id and n.ref like 'wk:'||w.id::text||':%'
-- where n.type='workout_new' and coalesce(w.cycle->>'st','') in ('draft','ok') and coalesce(w.cycle->>'sentAt','')='';
-- alter table public._bak_notifications_diego_bozza_20261223 enable row level security;
-- delete from public.notifications n
-- using public.profiles p, public.workouts w
-- where p.id=n.user_id and lower(p.name)='diego fumagalli'
--   and w.client_id=n.user_id and n.ref like 'wk:'||w.id::text||':%'
--   and n.type='workout_new' and coalesce(w.cycle->>'st','') in ('draft','ok') and coalesce(w.cycle->>'sentAt','')='';
-- update public.push_state ps
-- set unread=(select count(*) from public.notifications n where n.user_id=ps.user_id and n.read_at is null),
--     updated_at=now()
-- where ps.user_id in (select id from public.profiles where lower(name)='diego fumagalli');
-- commit;
