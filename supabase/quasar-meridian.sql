-- Meridian → sezione Quasar: richiesta di un livello (Nova, Pulsar, Magnetar) e attivazione da parte del titolare.
-- Nessun pagamento online: la richiesta resta 'pending' finché Davide non la attiva (30 giorni). Solo funzioni nuove, nessuna tabella toccata nella struttura.
create or replace function public.quasar_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; mine jsonb; reqs jsonb;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return null; end if;
  select jsonb_build_object('livello', replace(a.addon_key, 'quasar_', ''), 'stato', a.status, 'richiesto', a.requested_at, 'scade', a.current_end)
    into mine from public.user_addons a where a.user_id = me.id and a.addon_key like 'quasar\_%' and a.status in ('pending', 'active')
    order by (a.status = 'active') desc, a.updated_at desc limit 1;
  if coalesce(me.is_owner, false) then
    select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'nome', coalesce(nullif(p.name, ''), 'Utente'), 'ruolo', p.role,
      'livello', replace(a.addon_key, 'quasar_', ''), 'stato', a.status, 'richiesto', a.requested_at, 'scade', a.current_end) order by a.requested_at desc), '[]'::jsonb)
      into reqs from public.user_addons a join public.profiles p on p.id = a.user_id
      where a.addon_key like 'quasar\_%' and a.status in ('pending', 'active');
  end if;
  return jsonb_build_object('titolare', coalesce(me.is_owner, false), 'ruolo', me.role, 'mio', mine, 'richieste', reqs);
end $$;

create or replace function public.quasar_request(p_level text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; k text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'accesso richiesto'; end if;
  if p_level not in ('nova', 'pulsar', 'magnetar') then raise exception 'livello non valido'; end if;
  k := 'quasar_' || p_level;
  update public.user_addons set status = 'canceled', updated_at = now()
    where user_id = me.id and addon_key like 'quasar\_%' and addon_key <> k and status = 'pending';
  insert into public.user_addons (user_id, addon_key, status, period, requested_at, updated_at)
    values (me.id, k, 'pending', 'mese', now(), now())
    on conflict (user_id, addon_key) do update set status = case when public.user_addons.status = 'active' then 'active' else 'pending' end,
      requested_at = now(), updated_at = now();
  return public.quasar_status();
end $$;

create or replace function public.quasar_activate(p_user uuid, p_level text, p_on boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_owner) then raise exception 'solo il titolare'; end if;
  if p_level not in ('nova', 'pulsar', 'magnetar') then raise exception 'livello non valido'; end if;
  if p_on then
    update public.user_addons set status = 'canceled', updated_at = now()
      where user_id = p_user and addon_key like 'quasar\_%' and addon_key <> 'quasar_' || p_level and status in ('pending', 'active');
    insert into public.user_addons (user_id, addon_key, status, period, requested_at, current_end, updated_at)
      values (p_user, 'quasar_' || p_level, 'active', 'mese', now(), now() + interval '30 days', now())
      on conflict (user_id, addon_key) do update set status = 'active', current_end = greatest(coalesce(public.user_addons.current_end, now()), now()) + interval '30 days', updated_at = now();
  else
    update public.user_addons set status = 'canceled', updated_at = now() where user_id = p_user and addon_key = 'quasar_' || p_level;
  end if;
  return public.quasar_status();
end $$;

revoke all on function public.quasar_status() from public, anon;
revoke all on function public.quasar_request(text) from public, anon;
revoke all on function public.quasar_activate(uuid, text, boolean) from public, anon;
grant execute on function public.quasar_status() to authenticated;
grant execute on function public.quasar_request(text) to authenticated;
grant execute on function public.quasar_activate(uuid, text, boolean) to authenticated;
