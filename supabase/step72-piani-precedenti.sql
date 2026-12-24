-- Vista a tabella dei piani (24/12): piani alimentari e di integrazione precedenti, uno per periodo (ultima versione prima del cambio).
-- Solo lettura e solo aggiunta: nessuna tabella, riga o policy esistente viene toccata.
-- Il coach vede tutti i periodi del suo cliente. Il cliente vede solo i suoi piani davvero avuti: mai bozze (stanno in plan_drafts,
-- che qui non si legge), mai piani sostituiti prima dell'inizio, mai versioni rimaste meno di un giorno.
-- Senza p_id torna l'elenco leggero (plan nullo); con p_id anche il contenuto di quel piano.
create or replace function public.plan_past(p_client uuid, p_kind text, p_id bigint default null)
returns table (id bigint, name text, from_at timestamptz, ended_at timestamptz, start_on text, nweeks int, kcal text, p text, c text, f text, why text, plan jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); coach boolean;
begin
  if me is null or p_client is null or p_kind not in ('meal', 'supp') then return; end if;
  coach := exists (select 1 from public.profiles x where x.id = p_client and x.pro_id = me);
  if not coach and me <> p_client then return; end if;
  return query
  with h as (
    select y.id hid, y.created_at at, y.plan pl, coalesce(y.plan ->> 'deleted', '') = 'true' del,
      lower(btrim(regexp_replace(coalesce(y.plan ->> 'name', ''), '\s+', ' ', 'g'))) k,
      case when y.plan ->> 'start' ~ '^\d{4}-\d{2}-\d{2}$' then y.plan ->> 'start' end st,
      md5(coalesce(y.plan -> 'days', 'null')::text || coalesce(y.plan -> 'meals', 'null')::text || coalesce(y.plan -> 'items', 'null')::text) body
    from public.plan_history y where y.client_id = p_client and y.kind = p_kind),
  s as (select h.*, case when lag(h.k) over w is distinct from h.k or lag(h.del) over w is distinct from h.del then 1 else 0 end chg,
      lead(h.at) over w nat, lead(h.k) over w nk, lead(h.del) over w nd, lead(h.body) over w nb from h window w as (order by h.hid)),
  g as (select s.*, sum(s.chg) over (order by s.hid) grp from s),
  t as (select g.*, min(g.at) over (partition by g.grp) at0, min(coalesce(g.st, '0000')) over (partition by g.grp) st0 from g)
  select t.hid, t.pl ->> 'name', t.at0, t.nat, t.st, case when t.pl ->> 'nweeks' ~ '^\d{1,3}$' then (t.pl ->> 'nweeks')::int else 1 end,
    t.pl ->> 'kcal', t.pl ->> 'p', t.pl ->> 'c', t.pl ->> 'f', case when t.nd then 'eliminato' else 'sostituito' end,
    case when p_id is not null then t.pl end
  from t
  where not t.del and t.nat is not null and (t.nd or t.nk <> t.k)
    and (t.nd or t.nb <> t.body) -- cambiato solo il nome: è lo stesso piano
    and (p_id is null or t.hid = p_id)
    and (coach or (t.st0 <= to_char(t.nat, 'YYYY-MM-DD') and t.nat - t.at0 >= interval '1 day'))
  order by t.hid desc;
end $$;
revoke all on function public.plan_past(uuid, text, bigint) from public, anon;
grant execute on function public.plan_past(uuid, text, bigint) to authenticated;
