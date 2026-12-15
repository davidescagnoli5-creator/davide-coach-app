-- Step 58 · Gamification: ogni cliente sceglie cosa mostrare alla community (15/12/2026)
-- profiles.prefs.gami        = mi mostro in community (come prima, interruttore generale)
-- profiles.prefs.gami_hide   = {"lvl":true,"xp":true,"rank":true} per nascondere livello/categoria/crescita, punteggio, posizione in classifica
-- Tu e il tuo coach vedete sempre tutto. Solo aggiunte e "create or replace" / "alter policy": nessun DROP, nessun dato cancellato.

create or replace function public.gami_shows(u uuid, k text) returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce((select (prefs->'gami_hide'->>k)::boolean from public.profiles where id = u), false) $$;
grant execute on function public.gami_shows(uuid, text) to authenticated;

-- un traguardo è visibile se lo era prima e, per livelli/categorie/partenza, se la persona mostra il livello
create or replace function public.gami_ev_vis(u uuid, pro uuid, k text) returns boolean language sql stable security definer set search_path = public as $$
  select public.gami_can_see(u, pro) and (k not in ('level', 'tier', 'start') or u = auth.uid() or pro = auth.uid() or public.gami_shows(u, 'lvl')) $$;
grant execute on function public.gami_ev_vis(uuid, uuid, text) to authenticated;

alter policy "gami: traguardi visibili" on public.gami_events using (public.gami_ev_vis(user_id, pro_id, kind));

create or replace function public.gami_ev_ok(e bigint, writing boolean) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.gami_events g where g.id = e and public.gami_ev_vis(g.user_id, g.pro_id, g.kind))
    and (not writing or not exists (select 1 from public.coach_clients c where c.client_id = auth.uid() and c.com_ban)) $$;

-- classifica: chi nasconde la posizione non compare agli altri; livello e punteggio nascosti arrivano vuoti
create or replace function public.gami_board() returns table (user_id uuid, name text, avatar text, lvl int, start_lvl int, xp int, week_xp int, badges int, visible boolean, me boolean)
language sql stable security definer set search_path = public as $$
  with m as (select auth.uid() id, (select role from public.profiles where id = auth.uid()) role, public.my_pro() pro, public.community_on() con),
  b as (
    select s.*, p.name, p.avatar_url, (s.user_id = m.id or (m.role = 'pro' and p.pro_id = m.id)) full_view
    from public.gami_scores s join public.profiles p on p.id = s.user_id, m
    where p.deleted_at is null and (s.user_id = m.id or (m.role = 'pro' and p.pro_id = m.id)
      or (m.role <> 'pro' and m.pro is not null and p.pro_id = m.pro and m.con and public.gami_public(s.user_id) and public.gami_shows(s.user_id, 'rank'))))
  select b.user_id, b.name, coalesce(b.avatar_url, ''),
         case when b.full_view or public.gami_shows(b.user_id, 'lvl') then b.lvl end,
         case when b.full_view or public.gami_shows(b.user_id, 'lvl') then b.start_lvl end,
         case when b.full_view or public.gami_shows(b.user_id, 'xp') then b.xp end,
         case when b.full_view or public.gami_shows(b.user_id, 'xp') then b.week_xp end,
         (select count(*)::int from public.gami_events e where e.user_id = b.user_id and e.kind = 'badge'), public.gami_public(b.user_id), b.user_id = (select id from m)
  from b
  order by 4 desc nulls last, 6 desc nulls last $$;
grant execute on function public.gami_board() to authenticated;

create or replace function public.gami_feed(p_user uuid default null, p_limit int default 60)
returns table (id bigint, user_id uuid, name text, avatar text, kind text, code text, title text, emoji text, lvl int, start_lvl int, quiet boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.user_id, p.name, coalesce(p.avatar_url, ''), e.kind, e.code, e.title, e.emoji,
         case when e.user_id = auth.uid() or e.pro_id = auth.uid() or public.gami_shows(e.user_id, 'lvl') then e.lvl end,
         case when e.user_id = auth.uid() or e.pro_id = auth.uid() or public.gami_shows(e.user_id, 'lvl') then s.start_lvl end,
         e.quiet, e.created_at
  from public.gami_events e join public.profiles p on p.id = e.user_id left join public.gami_scores s on s.user_id = e.user_id
  where public.gami_ev_vis(e.user_id, e.pro_id, e.kind) and (p_user is null or e.user_id = p_user) and (p_user is not null or not e.quiet)
  order by e.created_at desc, e.id desc limit least(greatest(coalesce(p_limit, 60), 1), 300) $$;
grant execute on function public.gami_feed(uuid, int) to authenticated;

-- punti dell'app: gli altri li vedono solo se la persona mostra il punteggio
alter policy "punti: lettura" on public.points using (user_id = (select auth.uid()) or pro_id = (select auth.uid())
  or (pro_id = public.my_pro() and public.gami_public(user_id) and public.gami_shows(user_id, 'xp')));

-- avviso del nuovo livello: dice il vero su chi lo vede
create or replace function public.gami_after_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.quiet then perform public.gami_notify(new.user_id, new.emoji || ' ' || case when new.kind = 'badge' then 'Nuovo badge: ' else '' end || new.title,
    case when not public.gami_public(new.user_id) then 'Lo vede la community solo se scegli di mostrare i tuoi traguardi.'
         when new.kind in ('level', 'tier') and not public.gami_shows(new.user_id, 'lvl') then 'Hai scelto di non mostrare il livello: lo vedete solo tu e il coach.'
         else 'Lo vede la community: arriveranno i complimenti.' end, 'gami:' || new.id); end if;
  return null;
end $$;
