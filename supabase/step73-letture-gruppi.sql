-- Step 73: chi ha ricevuto e letto ogni messaggio di gruppo (com_posts), e quando. Solo aggiunte, nessun DROP.
-- com_reads: una riga per messaggio e persona. Si scrive e si legge solo con le funzioni qui sotto (RLS attiva, nessuna policy).
create table if not exists public.com_reads (
  post_id bigint not null references public.com_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz not null default now(),
  read_at timestamptz,
  primary key (post_id, user_id)
);
create index if not exists com_reads_user on public.com_reads (user_id);
alter table public.com_reads enable row level security;
revoke all on public.com_reads from public, anon, authenticated;

-- Il cliente segna consegnati (p_read=false) o letti (p_read=true) i messaggi altrui che può vedere davvero.
-- La prima lettura resta: riaprire il gruppo non cambia l'ora. "Vedi come il cliente" (viewas_ro) non segna nulla.
create or replace function public.com_mark(p_ids bigint[], p_read boolean default false) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; u uuid := auth.uid();
begin
  if u is null or public.viewas_ro() or coalesce(array_length(p_ids, 1), 0) = 0 or array_length(p_ids, 1) > 500 then return 0; end if;
  insert into public.com_reads as r (post_id, user_id, delivered_at, read_at)
    select x.id, u, now(), case when p_read then now() end
      from public.com_posts x
     where x.id = any (p_ids) and x.author <> u and x.pro_id = public.my_pro()
       and not exists (select 1 from public.com_reads o where o.post_id = x.id and o.user_id = u and (o.read_at is not null or not p_read))
       and public.can_see_post(x.id) and public.post_see(x.id)
  on conflict (post_id, user_id) do update set read_at = excluded.read_at
    where r.read_at is null and excluded.read_at is not null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Interna: i clienti di un professionista che fanno parte di uno spazio o gruppo. on_ = partecipa alla community (quindi vede i messaggi).
-- Per non duplicare le regole di accesso agli spazi, le richiama per ciascun cliente impostando l'identità solo dentro la funzione.
create or replace function public.com_audience(p_pro uuid, p_space bigint, p_group bigint) returns table (client_id uuid, on_ boolean)
language plpgsql security definer set search_path = public as $$
declare c record; ok boolean; o1 text := current_setting('request.jwt.claims', true); o2 text := current_setting('request.jwt.claim.sub', true);
begin
  for c in select p.id, coalesce((p.prefs->>'community')::boolean, false) as com from public.profiles p where p.pro_id = p_pro and p.role = 'client' loop
    perform set_config('request.jwt.claims', json_build_object('sub', c.id, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', c.id::text, true);
    select public.in_group(p_group) and (p_space is null
      or not exists (select 1 from public.space_chain(p_space) s where not s.visible or not public.space_access(s.id))) into ok;
    if ok then client_id := c.id; on_ := c.com; return next; end if;
  end loop;
  perform set_config('request.jwt.claims', coalesce(o1, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(o2, ''), true);
end $$;

-- Info di un messaggio: solo il professionista del gruppo. Una riga per persona.
create or replace function public.com_msg_info(p_id bigint) returns table (user_id uuid, name text, delivered_at timestamptz, read_at timestamptz, on_ boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare x public.com_posts;
begin
  select * into x from public.com_posts where id = p_id and pro_id = auth.uid();
  if not found then return; end if;
  return query
    with a as materialized (select * from public.com_audience(x.pro_id, x.space_id, x.group_id)),
         r as (select * from public.com_reads where post_id = x.id)
    select p.id, p.name, r.delivered_at, r.read_at, coalesce(a.on_, true)
      from a full join r on r.user_id = a.client_id
      join public.profiles p on p.id = coalesce(a.client_id, r.user_id)
     where p.id <> x.author
     order by r.read_at desc nulls last, r.delivered_at desc nulls last, p.name;
end $$;

-- Conteggi per l'etichetta sotto i propri messaggi ("Letto da 12 di 33").
create or replace function public.com_msg_counts(p_ids bigint[]) returns table (post_id bigint, delivered integer, seen integer, total integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := auth.uid();
begin
  if u is null or coalesce(array_length(p_ids, 1), 0) = 0 or array_length(p_ids, 1) > 500 then return; end if;
  return query
    with x as materialized (select id, space_id, group_id, author from public.com_posts where id = any (p_ids) and pro_id = u),
         k as materialized (select distinct space_id, group_id from x),
         a as materialized (select k.space_id, k.group_id, t.client_id from k cross join lateral public.com_audience(u, k.space_id, k.group_id) t where t.on_),
         m as (select x.id, a.client_id as uid from x join a on a.space_id is not distinct from x.space_id and a.group_id is not distinct from x.group_id where a.client_id <> x.author
               union select x.id, r.user_id from x join public.com_reads r on r.post_id = x.id where r.user_id <> x.author)
    select x.id, count(r.user_id)::int, count(r.read_at)::int, count(m.uid)::int
      from x left join m on m.id = x.id left join public.com_reads r on r.post_id = x.id and r.user_id = m.uid
     group by x.id;
end $$;

revoke all on function public.com_mark(bigint[], boolean) from public, anon;
revoke all on function public.com_audience(uuid, bigint, bigint) from public, anon, authenticated;
revoke all on function public.com_msg_info(bigint) from public, anon;
revoke all on function public.com_msg_counts(bigint[]) from public, anon;
grant execute on function public.com_mark(bigint[], boolean) to authenticated;
grant execute on function public.com_msg_info(bigint) to authenticated;
grant execute on function public.com_msg_counts(bigint[]) to authenticated;
