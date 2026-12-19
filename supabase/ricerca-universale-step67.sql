-- Step 67 · Ricerca universale (19/12). Solo funzioni nuove: nessun dato modificato o cancellato.
-- SECURITY INVOKER: ognuno trova solo ciò che le regole RLS gli fanno già vedere (coach, collaboratore, cliente).
create or replace function public.us_fold(t text) returns text language sql immutable parallel safe as $$
  select translate(lower(coalesce(t,'')), 'àáâäãèéêëìíîïòóôöõùúûüçñ', 'aaaaaeeeeiiiiooooouuuucn')
$$;

-- parola → espressione che trova anche le lettere accentate (pollo, perche → perché), senza maiuscole/minuscole
create or replace function public.us_pat(w text) returns text language sql immutable parallel safe as $$
  select replace(replace(replace(replace(replace(regexp_replace(public.us_fold(w), '([.^$*+?()\[\]{}|\\])', '\\\1', 'g'),
    'a','[aàáâä]'),'e','[eèéêë]'),'i','[iìíîï]'),'o','[oòóôö]'),'u','[uùúûü]')
$$;

create or replace function public.us_hit(hay text, words text[]) returns boolean language sql immutable parallel safe as $$
  select coalesce(bool_and(coalesce(hay,'') ~* public.us_pat(p)), false) from unnest(words) p
$$;

-- pezzo di testo leggibile intorno alla prima parola trovata (toglie la punteggiatura del JSON)
create or replace function public.us_snip(hay text, words text[]) returns text language sql immutable parallel safe as $$
  select btrim(regexp_replace(regexp_replace(coalesce(substring(coalesce(hay,'') from '(?i).{0,70}' || public.us_pat(words[1]) || '.{0,150}'), left(coalesce(hay,''), 200)),
    '"[a-zA-Z_]{1,12}"\s*:\s*', ' ', 'g'), '[\[\]{}"\\]+|\s{2,}', ' ', 'g'))
$$;

create or replace function public.universal_search(q text, lim int default 6)
returns table(kind text, id text, client_id uuid, client_name text, title text, snip text, ts timestamptz)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
declare w text[]; n int := least(greatest(coalesce(lim,6),1),20);
begin
  w := array(select x from unnest(regexp_split_to_array(public.us_fold(btrim(coalesce(q,''))), '\s+')) x where length(x) >= 2);
  if coalesce(array_length(w,1),0) = 0 then return; end if;

  return query select 'client'::text, p.id::text, p.id, p.name, p.name, coalesce(p.role,''), p.created_at
    from profiles p where p.deleted_at is null and public.us_hit(p.name, w) order by p.name limit n;

  return query select 'workout'::text, x.id::text, x.client_id, c.name, x.name, public.us_snip(x.hay, w), x.updated_at from (
      select wk.*, wk.name || ' ' || coalesce(wk.note,'') || ' ' || coalesce(wk.cycle->>'prog','') || ' ' ||
        coalesce((select string_agg(e.name, ' · ') from exercises e where e.id in (
          select (it->>'ex')::bigint from jsonb_array_elements(case when jsonb_typeof(wk.items)='array' then wk.items else '[]'::jsonb end) it
          where (it->>'ex') ~ '^\d+$')), '') || ' ' || coalesce(wk.items::text,'') || ' ' || coalesce(wk.cycle::text,'') hay
      from workouts wk) x
    left join profiles c on c.id = x.client_id
    where public.us_hit(x.hay, w) order by (public.us_hit(x.name, w)) desc, x.archived nulls first, x.updated_at desc nulls last limit n;

  return query select 'meal'::text, m.client_id::text, m.client_id, c.name, coalesce(m.plan->>'name', m.plan->>'title', 'Piano alimentare'), public.us_snip(m.plan::text, w), m.updated_at
    from meal_plans m left join profiles c on c.id = m.client_id
    where public.us_hit(coalesce(c.name,'') || ' ' || m.plan::text, w) order by m.updated_at desc nulls last limit n;

  return query select 'supp'::text, s.client_id::text, s.client_id, c.name, coalesce(s.plan->>'name', s.plan->>'title', 'Integrazione'), public.us_snip(s.plan::text, w), s.updated_at
    from supp_plans s left join profiles c on c.id = s.client_id
    where public.us_hit(coalesce(c.name,'') || ' ' || s.plan::text, w) order by s.updated_at desc nulls last limit n;

  return query select 'draft'::text, d.id::text, d.client_id, c.name, coalesce(d.name, d.kind) || ' (' || coalesce(d.status,'bozza') || ')', d.kind || ' · ' || public.us_snip(d.plan::text, w), d.updated_at
    from plan_drafts d left join profiles c on c.id = d.client_id
    where public.us_hit(coalesce(d.name,'') || ' ' || coalesce(d.plan::text,''), w) order by d.updated_at desc nulls last limit n;

  return query select 'wtpl'::text, t.id::text, null::uuid, null::text, t.name, coalesce(t.folder,'') || ' · ' || public.us_snip(t.data::text, w), t.updated_at
    from workout_templates t where public.us_hit(t.name || ' ' || coalesce(t.folder,'') || ' ' || coalesce(t.data::text,''), w) order by t.updated_at desc nulls last limit n;

  return query select 'ntpl'::text, t.id::text, null::uuid, null::text, t.name, coalesce(t.folder,'') || ' · ' || public.us_snip(t.data::text, w), t.updated_at
    from nutrition_templates t where public.us_hit(t.name || ' ' || coalesce(t.folder,'') || ' ' || coalesce(t.data::text,''), w) order by t.updated_at desc nulls last limit n;

  return query select 'exercise'::text, e.id::text, null::uuid, null::text, e.name, concat_ws(' · ', e.muscle, e.equipment, left(e.notes, 120)), e.created_at
    from exercises e where public.us_hit(concat_ws(' ', e.name, e.muscle, e.equipment, e.pattern, e.notes, array_to_string(e.tags,' ')), w)
    order by (public.us_hit(e.name, w)) desc, e.name limit n;

  return query select 'food'::text, f.id::text, null::uuid, null::text, f.name, concat_ws(' · ', f.kind, f.brand, left(f.note, 100)), f.created_at
    from custom_foods f where public.us_hit(concat_ws(' ', f.name, f.brand, f.note, f.ingredients::text), w) order by f.name limit n;

  return query select 'form'::text, a.id::text, a.client_id, c.name, a.title, coalesce(a.status,'') || ' · ' || public.us_snip(coalesce(a.answers::text,'') || ' ' || coalesce(a.questions::text,''), w), coalesce(a.done_at, a.created_at)
    from form_assign a left join profiles c on c.id = a.client_id
    where public.us_hit(coalesce(a.title,'') || ' ' || coalesce(c.name,'') || ' ' || coalesce(a.answers::text,'') || ' ' || coalesce(a.questions::text,''), w)
    order by coalesce(a.done_at, a.created_at) desc limit n;

  return query select 'formtpl'::text, f.id::text, null::uuid, null::text, f.title, public.us_snip(f.questions::text, w), f.updated_at
    from forms f where public.us_hit(coalesce(f.title,'') || ' ' || coalesce(f.intro,'') || ' ' || coalesce(f.questions::text,''), w) order by f.updated_at desc nulls last limit n;

  return query select 'map'::text, mp.client_id::text, mp.client_id, c.name, 'Mappa di ' || coalesce(c.name,'cliente'), public.us_snip(mp.data::text, w), mp.updated_at
    from maps mp left join profiles c on c.id = mp.client_id where public.us_hit(mp.data::text, w) order by mp.updated_at desc nulls last limit n;

  return query select 'log'::text, l.id::text, l.client_id, c.name, coalesce(l.name,'Allenamento completato'), public.us_snip(coalesce(l.note,'') || ' ' || coalesce(l.data::text,''), w), l.done_at
    from workout_logs l left join profiles c on c.id = l.client_id
    where public.us_hit(coalesce(l.name,'') || ' ' || coalesce(l.note,'') || ' ' || coalesce(l.data::text,''), w) order by l.done_at desc nulls last limit n;

  return query select 'msg'::text, m.id::text, m.client_id, c.name, coalesce(nullif(left(m.body, 90),''), left(m.transcript, 90), m.file_name, 'Messaggio'), public.us_snip(coalesce(m.body,'') || ' ' || coalesce(m.transcript,''), w), m.created_at
    from messages m left join profiles c on c.id = m.client_id
    where public.us_hit(coalesce(m.body,'') || ' ' || coalesce(m.transcript,'') || ' ' || coalesce(m.file_name,''), w) order by m.created_at desc limit n;

  return query select 'space'::text, s.id::text, null::uuid, null::text, s.name, coalesce(s.descr,''), s.updated_at
    from com_spaces s where public.us_hit(coalesce(s.name,'') || ' ' || coalesce(s.descr,''), w) order by s.sort nulls last limit n;

  return query select 'post'::text, p.id::text, null::uuid, p.author_name, left(p.body, 90), coalesce(p.space_id::text, 'g' || p.group_id::text, ''), p.created_at
    from com_posts p where public.us_hit(p.body, w) order by p.created_at desc limit n;

  return query select 'group'::text, g.id::text, null::uuid, null::text, g.name, '', g.created_at
    from client_groups g where public.us_hit(g.name, w) order by g.name limit n;

  return query select 'appt'::text, a.id::text, a.client_id, c.name, coalesce(a.title, a.kind, 'Appuntamento'), concat_ws(' · ', to_char(a.starts_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI'), a.place, a.note), a.starts_at
    from appointments a left join profiles c on c.id = a.client_id
    where public.us_hit(concat_ws(' ', a.title, a.kind, a.place, a.note, c.name), w) order by a.starts_at desc limit n;

  return query select 'note'::text, cc.client_id::text, cc.client_id, c.name, 'Note su ' || coalesce(c.name,'cliente'), public.us_snip(coalesce(cc.notes,'') || ' ' || coalesce(cc.fields::text,''), w), cc.updated_at
    from coach_clients cc left join profiles c on c.id = cc.client_id
    where public.us_hit(coalesce(cc.notes,'') || ' ' || coalesce(cc.fields::text,''), w) order by cc.updated_at desc nulls last limit n;
end $$;

revoke execute on function public.universal_search(text, int) from public, anon;
grant execute on function public.universal_search(text, int) to authenticated;
grant execute on function public.us_fold(text), public.us_pat(text), public.us_hit(text, text[]), public.us_snip(text, text[]) to authenticated;
