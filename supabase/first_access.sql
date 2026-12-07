-- Primo accesso con link personale: solo chi ha il link (mandato dal coach) può scegliere la password.
-- Chiude il vecchio primo accesso "solo email".
create table if not exists public.first_access_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pro_id uuid not null,
  token_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.first_access_tokens enable row level security;
revoke all on public.first_access_tokens from anon, authenticated;

-- il coach prepara (o rigenera) i link dei suoi clienti che non hanno ancora scelto la password
create or replace function public.first_access_links(p_clients uuid[] default null)
returns table (client_id uuid, name text, email text, token text)
language plpgsql security definer set search_path = public, extensions as $$
declare r record; t text;
begin
  if auth.uid() is null then raise exception 'non autorizzato'; end if;
  for r in
    select u.id, p.name, u.email from auth.users u join public.profiles p on p.id = u.id
    where p.pro_id = auth.uid() and coalesce(u.raw_user_meta_data->>'preimport','') = 'true'
      and (p_clients is null or u.id = any(p_clients))
    order by p.name
  loop
    t := encode(gen_random_bytes(18), 'hex');
    insert into public.first_access_tokens (user_id, pro_id, token_hash, created_at, used_at)
    values (r.id, auth.uid(), encode(digest(t, 'sha256'), 'hex'), now(), null)
    on conflict (user_id) do update set token_hash = excluded.token_hash, pro_id = excluded.pro_id, created_at = now(), used_at = null;
    client_id := r.id; name := r.name; email := r.email; token := t; return next;
  end loop;
end $$;

-- chi apre il link vede solo la sua email
create or replace function public.first_access_info(p_token text)
returns text language sql security definer set search_path = public, extensions stable as $$
  select u.email from public.first_access_tokens f join auth.users u on u.id = f.user_id
  where f.token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex') and f.used_at is null
    and f.created_at > now() - interval '60 days' and coalesce(u.raw_user_meta_data->>'preimport','') = 'true'
$$;

create or replace function public.first_access_claim(p_token text, p_pwd text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; em text;
begin
  if length(coalesce(p_pwd,'')) < 8 then raise exception 'La password deve avere almeno 8 caratteri'; end if;
  select f.user_id, u.email into uid, em from public.first_access_tokens f join auth.users u on u.id = f.user_id
  where f.token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex') and f.used_at is null
    and f.created_at > now() - interval '60 days' and coalesce(u.raw_user_meta_data->>'preimport','') = 'true'
  for update of f;
  if uid is null then return null; end if;
  update auth.users set encrypted_password = crypt(p_pwd, gen_salt('bf')),
    raw_user_meta_data = raw_user_meta_data - 'preimport', updated_at = now() where id = uid;
  update public.first_access_tokens set used_at = now() where user_id = uid;
  return em;
end $$;

revoke all on function public.first_access_links(uuid[]) from public, anon;
grant execute on function public.first_access_links(uuid[]) to authenticated;
revoke all on function public.first_access_info(text) from public;
revoke all on function public.first_access_claim(text, text) from public;
grant execute on function public.first_access_info(text) to anon, authenticated;
grant execute on function public.first_access_claim(text, text) to anon, authenticated;

-- elenco dei clienti che non hanno ancora scelto la password (per il pannello Inviti del coach)
create or replace function public.first_access_pending()
returns table (client_id uuid, name text, email text, link_at timestamptz)
language sql security definer set search_path = public stable as $$
  select u.id, p.name, u.email, f.created_at from auth.users u join public.profiles p on p.id = u.id
  left join public.first_access_tokens f on f.user_id = u.id and f.used_at is null
  where p.pro_id = auth.uid() and coalesce(u.raw_user_meta_data->>'preimport','') = 'true'
  order by p.name
$$;
revoke all on function public.first_access_pending() from public, anon;
grant execute on function public.first_access_pending() to authenticated;

-- vecchio primo accesso con la sola email: non più usabile
revoke all on function public.first_access_status(text) from public, anon, authenticated;
revoke all on function public.first_access_set(text, text) from public, anon, authenticated;
