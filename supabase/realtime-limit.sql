-- AS · Realtime: limitare la pubblicazione alle sole tabelle ascoltate dall'app (2026-12-11).
-- Evidenza: la lettura WAL di Realtime pesa il 46,6% del tempo DB (441.397 chiamate/24 h).
-- L'app usa davvero Realtime (postgres_changes), ma solo su queste tabelle (grep completo web/):
--   exercise_notes, workouts, workout_logs (train.js)
--   form_assign, posts (extra.js)
--   messages (chat.js)
--   com_access, com_posts, com_comments (community.js)
--   feedback, feedback_msgs, feedback_pub, feedback_pub_comments (feedback.js)
--   maps, map_notes, points (mapsync.js)
--   notifications (notif.js)
-- Ogni altra tabella nella publication supabase_realtime (es. meal_plans, health_days, profiles,
-- wearable_*) viene decodificata dal WAL senza che nessuno la ascolti: rimuoverla riduce il lavoro
-- di decodifica e le valutazioni RLS per evento. Reversibile: il backup elenca lo stato prima.

-- 1) Backup elenco tabelle pubblicate
create table if not exists public._bak_realtime_pub_20261211as as
select schemaname, tablename, now() as backed_at
from pg_publication_tables where pubname = 'supabase_realtime';

select * from public._bak_realtime_pub_20261211as order by tablename;

-- 2) Rimozione delle tabelle non ascoltate (whitelist = tabelle sopra)
do $$
declare r record; n int := 0;
begin
  for r in
    select schemaname, tablename from pg_publication_tables
    where pubname = 'supabase_realtime'
      and tablename not in ('exercise_notes','workouts','workout_logs','form_assign','posts',
                            'messages','com_access','com_posts','com_comments',
                            'feedback','feedback_msgs','feedback_pub','feedback_pub_comments',
                            'maps','map_notes','points','notifications')
  loop
    execute format('alter publication supabase_realtime drop table %I.%I', r.schemaname, r.tablename);
    n := n + 1;
  end loop;
  raise notice 'Tabelle rimosse dalla publication: %', n;
end $$;

-- 3) Verifica: restano solo le tabelle ascoltate
select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by tablename;
-- Ripristino: alter publication supabase_realtime add table public.<tabella>; (elenco nel backup)
-- Nota: se in futuro il frontend ascolta una nuova tabella, va aggiunta qui e alla whitelist.
