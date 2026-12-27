-- Step 77: menzioni con @ nei gruppi e in Community (Davide 27/12). Solo aggiunte: nessun dato toccato, nessun DROP.
-- mentions: chi è stato taggato in un messaggio o commento, [{id, n}] (n = nome com'era scritto, per evidenziarlo).
alter table public.com_posts add column if not exists mentions jsonb;
alter table public.com_comments add column if not exists mentions jsonb;

-- Chi si può taggare in uno spazio o gruppo: solo chi ne fa parte e partecipa alla Community, più il coach. Mai sé stessi.
-- Risponde solo a chi vede quello spazio o gruppo; restituisce il nome e nient'altro.
create or replace function public.com_members(p_space bigint default null, p_group bigint default null)
returns table (id uuid, name text, coach boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := auth.uid(); pro uuid;
begin
  if u is null then return; end if;
  select case when x.role = 'pro' then x.id else x.pro_id end into pro from public.profiles x where x.id = u;
  if pro is null then return; end if;
  if p_space is not null and not exists (select 1 from public.com_spaces s where s.id = p_space and s.pro_id = pro) then return; end if;
  if p_group is not null and not exists (select 1 from public.client_groups g where g.id = p_group and g.pro_id = pro and (g.visible or pro = u)) then return; end if;
  if u <> pro and not (public.community_on() and public.in_group(p_group) and (p_space is null or public.space_see(p_space))) then return; end if;
  return query
    with a as materialized (select t.client_id from public.com_audience(pro, p_space, p_group) t where t.on_)
    select p.id, btrim(regexp_replace(p.name, '\s+', ' ', 'g')), p.id = pro
      from public.profiles p
     where (p.id = pro or (p.id in (select client_id from a) and p.deleted_at is null)) and p.id <> u and coalesce(btrim(p.name), '') <> ''
     order by (p.id = pro) desc, lower(p.name);
end $$;
revoke all on function public.com_members(bigint, bigint) from public, anon;
grant execute on function public.com_members(bigint, bigint) to authenticated, service_role;
