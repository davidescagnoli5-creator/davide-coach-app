-- Mini video omino al posto dei YouTube esterni in libreria esercizi (Davide 2026-12-17).
-- Backup delle righe toccate, poi sostituisce SOLO i link YouTube con 'omino:<pattern>'.
-- Nessuna cancellazione di esercizi/dati. Il frontend (web/omino.js) mostra l'animazione
-- anche prima di eseguire questo SQL; eseguirlo pulisce i link alla radice.
create table if not exists public._bak_exercises_omino_20261217 as
  select id, pro_id, name, video_url, videos, now() as backed_up_at
  from public.exercises
  where video_url ~* '(youtube\.com|youtu\.be)'
     or exists (select 1 from unnest(coalesce(videos,'{}')) v where v ~* '(youtube\.com|youtu\.be)');

update public.exercises
set video_url = 'omino:generico'
where video_url ~* '(youtube\.com|youtu\.be)';

update public.exercises
set videos = coalesce((select array_agg(v) from unnest(videos) v
                       where v !~* '(youtube\.com|youtu\.be)'), '{}')
where exists (select 1 from unnest(coalesce(videos,'{}')) v where v ~* '(youtube\.com|youtu\.be)');

-- Verifica: deve restituire 0
select count(*) as youtube_rimasti from public.exercises
where video_url ~* '(youtube\.com|youtu\.be)'
   or exists (select 1 from unnest(coalesce(videos,'{}')) v where v ~* '(youtube\.com|youtu\.be)');
