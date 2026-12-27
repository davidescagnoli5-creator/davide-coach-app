-- pro_client_links: ultimo accesso (last_seen), abbonamento terminato (ended) e telefono anche dalla scheda d'archivio non collegata ma con lo stesso nome (Davide 26/12).
-- Sola lettura: nessun dato cambiato.

create or replace function public.pro_client_links()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare v_pro uuid := auth.uid(); v_out jsonb;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.sort_key), '[]'::jsonb) into v_out from (
    select p.id as client_id, null::uuid as placeholder_id, p.name,
           coalesce(i.email, lower(u.email), '') as email,
           coalesce(i.kind, 'esistente') as kind,
           i.link_at, i.expires_at, i.used_at,
           (u.email_confirmed_at is not null) as activated,
           (u.last_sign_in_at is not null) as signed_in,
           greatest(u.last_sign_in_at, (select max(s.updated_at) from auth.sessions s where s.user_id = p.id)) as last_seen,
           (exists (select 1 from public.client_subs s where s.client_id = p.id and s.pro_id = v_pro)
             and not exists (select 1 from public.client_subs s where s.client_id = p.id and s.pro_id = v_pro and s.status <> 'ended')) as ended,
           coalesce(
             (select r.phone from public.client_records r where r.client_id = p.id and r.pro_id = v_pro and coalesce(r.phone,'') <> '' order by r.updated_at desc nulls last limit 1),
             (select min(r.phone) from public.client_records r where r.client_id is null and r.pro_id = v_pro and coalesce(r.phone,'') <> ''
                 and public._am_norm_name(r.name) = public._am_norm_name(p.name) having count(*) = 1)) as phone,
           case when i.used_at is not null then 3 when i.client_id is not null then 1 else 2 end as sort_key
      from public.profiles p
      left join public.client_invites i on i.client_id = p.id
      left join auth.users u on u.id = p.id
     where p.role = 'client'
       and (p.pro_id = v_pro or exists (select 1 from public.coach_links cl
                                         where cl.client_id = p.id and cl.pro_id = v_pro))
    union all
    select null, ph.id, ph.name, '', 'generico', ph.link_at, ph.expires_at, ph.used_at,
           (ph.activated_at is not null), null::boolean, null::timestamptz, null::boolean, null::text,
           case when ph.activated_at is not null then 4 else 0 end
      from public.client_placeholders ph
     where ph.pro_id = v_pro
  ) x;
  return v_out;
end $function$;
revoke all on function public.pro_client_links() from public, anon;
grant execute on function public.pro_client_links() to authenticated;
