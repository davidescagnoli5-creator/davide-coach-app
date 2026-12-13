-- Step 48: import dello storico completo da Coach Plus (programmi passati, allenamenti svolti,
-- foto progressi, documenti, abitudini giornaliere, mappe).
-- Una sola funzione, usabile solo dal proprietario dell'app (is_admin) e solo sui propri clienti.
-- Durante l'import le notifiche push di schede, allenamenti, messaggi, questionari e giorni restano spente:
-- nessun cliente e nessun telefono riceve avvisi per i dati storici.

create or replace function public.cp_import_hist(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  me uuid := auth.uid();
  cid uuid := (p->>'client_id')::uuid;
  x jsonb; n_w int := 0; n_l int := 0; n_f int := 0; n_d int := 0; n_h int := 0; n_m int := 0; n_q int := 0;
  wid bigint; ids jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  if cid is null or not exists (select 1 from public.profiles where id = cid and role = 'client' and (pro_id = me or coach_id = me)) then
    raise exception 'cliente non tuo';
  end if;

  alter table public.workouts disable trigger push_workouts;
  alter table public.workout_logs disable trigger push_workout_logs;
  alter table public.messages disable trigger push_messages;
  alter table public.form_assign disable trigger push_form_assign;
  alter table public.health_days disable trigger push_health_days;

  -- programmi passati mancanti (una riga per seduta, come l'import del 7/12)
  -- schede importate il 7/12 da correggere (settimane di scarico perse, RPE testuali, durate in secondi)
  for x in select * from jsonb_array_elements(coalesce(p->'fix','[]')) loop
    update public.workouts set name = left(x->>'name',200), note = coalesce(x->>'note',''), items = coalesce(x->'items','[]'),
      weeks = greatest(1, coalesce((x->>'weeks')::int,1)), start_date = nullif(x->>'start_date','')::date,
      archived = coalesce((x->>'archived')::boolean, archived), pos = coalesce((x->>'pos')::int, pos), updated_at = now()
    where id = (x->>'id')::bigint and client_id = cid and pro_id = me and src = 'coachplus';
    if found then n_w := n_w + 1; end if;
    if x ? 'key' then ids := ids || jsonb_build_object(x->>'key', (x->>'id')::bigint); end if;
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p->'workouts','[]')) loop
    wid := null;
    select id into wid from public.workouts
      where client_id = cid and pro_id = me and name = left(x->>'name',200) and start_date is not distinct from nullif(x->>'start_date','')::date limit 1;
    if wid is null then
      insert into public.workouts (pro_id, client_id, name, note, items, pos, archived, weeks, start_date, src, created_at, updated_at)
      values (me, cid, left(x->>'name',200), coalesce(x->>'note',''), coalesce(x->'items','[]'), coalesce((x->>'pos')::int,0),
        coalesce((x->>'archived')::boolean, true), greatest(1, coalesce((x->>'weeks')::int,1)), nullif(x->>'start_date','')::date, 'coachplus',
        coalesce(nullif(x->>'created_at','')::timestamptz, now()), now())
      returning id into wid;
      n_w := n_w + 1;
    end if;
    if x ? 'key' then ids := ids || jsonb_build_object(x->>'key', wid); end if;
  end loop;

  -- allenamenti svolti (con serie, carichi, ripetizioni, sensazioni)
  for x in select * from jsonb_array_elements(coalesce(p->'logs','[]')) loop
    if not exists (select 1 from public.workout_logs where client_id = cid and done_at = (x->>'done_at')::timestamptz) then
      insert into public.workout_logs (workout_id, client_id, pro_id, name, data, feeling, note, done_at, seen_at)
      values (coalesce(nullif(x->>'workout_id','')::bigint, (ids->>(x->>'wkey'))::bigint), cid, me, left(coalesce(x->>'name','Allenamento'),300),
        coalesce(x->'data','[]'), nullif(x->>'feeling','')::int, coalesce(x->>'note',''), (x->>'done_at')::timestamptz, (x->>'done_at')::timestamptz);
      n_l := n_l + 1;
    end if;
  end loop;

  -- foto progressi (file già copiati nel bucket files)
  for x in select * from jsonb_array_elements(coalesce(p->'photos','[]')) loop
    if not exists (select 1 from public.progress_photos where client_id = cid and path = x->>'path') then
      insert into public.progress_photos (client_id, pro_id, path, angle, taken_on, weight, note, seen_at, created_at)
      values (cid, me, x->>'path', coalesce(x->>'angle','fronte'), (x->>'taken_on')::date, nullif(x->>'weight','')::numeric,
        coalesce(x->>'note',''), now(), coalesce(nullif(x->>'created_at','')::timestamptz, now()));
      n_f := n_f + 1;
    end if;
  end loop;

  -- documenti (esami, consigli nutrizionali in PDF): in chat come file del coach, già letti, alla loro data
  for x in select * from jsonb_array_elements(coalesce(p->'docs','[]')) loop
    if not exists (select 1 from public.messages where client_id = cid and pro_id = me and kind = 'file' and file_path = x->>'path') then
      insert into public.messages (client_id, pro_id, sender, body, kind, file_path, file_name, file_type, created_at, read_at)
      values (cid, me, case when x->>'from' = 'client' then cid else me end, coalesce(x->>'body',''), 'file', x->>'path',
        left(coalesce(x->>'name','documento.pdf'),200), coalesce(x->>'type','application/pdf'),
        (x->>'created_at')::timestamptz, (x->>'created_at')::timestamptz);
      n_d := n_d + 1;
    end if;
  end loop;

  -- giorni (abitudini giornaliere, attività): si uniscono ai dati già presenti senza sovrascriverli
  for x in select * from jsonb_array_elements(coalesce(p->'health','[]')) loop
    insert into public.health_days (client_id, day, data, updated_at) values (cid, (x->>'day')::date, x->'data', now())
    on conflict (client_id, day) do update set data = excluded.data || health_days.data, updated_at = now();
    n_h := n_h + 1;
  end loop;

  -- check giornalieri compilati su Coach Plus (abitudini, foto pasti): questionari già completati
  for x in select * from jsonb_array_elements(coalesce(p->'forms','[]')) loop
    if not exists (select 1 from public.form_assign where client_id = cid and period_key = x->>'period_key') then
      insert into public.form_assign (pro_id, client_id, title, kind, intro, questions, answers, status, created_at, done_at, seen_at, period_key, cadence)
      values (me, cid, x->>'title', coalesce(x->>'kind','check'), x->>'intro', x->'questions', x->'answers', 'done',
        (x->>'done_at')::timestamptz, (x->>'done_at')::timestamptz, (x->>'done_at')::timestamptz, x->>'period_key', x->>'cadence');
      n_q := n_q + 1;
    end if;
  end loop;

  -- mappa strategica: la versione precedente resta nello storico versioni
  if jsonb_typeof(p->'map') = 'object' then
    insert into public.map_versions (client_id, pro_id, by_kind, reason, sources, data)
    select client_id, pro_id, 'coach', 'prima della ricostruzione da Coach Plus', array['coachplus'], data from public.maps where client_id = cid;
    insert into public.maps (client_id, pro_id, data, updated_by, updated_at) values (cid, me, p->'map', me, now())
    on conflict (client_id) do update set data = excluded.data, pro_id = excluded.pro_id, updated_by = me, updated_at = now();
    n_m := 1;
  end if;

  alter table public.workouts enable trigger push_workouts;
  alter table public.workout_logs enable trigger push_workout_logs;
  alter table public.messages enable trigger push_messages;
  alter table public.form_assign enable trigger push_form_assign;
  alter table public.health_days enable trigger push_health_days;

  return jsonb_build_object('workouts', n_w, 'logs', n_l, 'photos', n_f, 'docs', n_d, 'days', n_h, 'map', n_m, 'forms', n_q, 'ids', ids);
end $$;

revoke all on function public.cp_import_hist(jsonb) from public, anon;
grant execute on function public.cp_import_hist(jsonb) to authenticated;
