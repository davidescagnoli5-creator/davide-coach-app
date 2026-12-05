-- Chat cliente <-> professionista. Eseguire una volta nel progetto Supabase.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('client','pro')),
  name text not null default '',
  code text unique,                       -- codice invito del professionista
  pro_id uuid references public.profiles(id) on delete set null, -- coach del cliente
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  sender uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_pair_idx on public.messages (client_id, pro_id, created_at);

alter table public.profiles enable row level security;
alter table public.messages enable row level security;

-- helper senza ricorsione RLS
create or replace function public.my_pro() returns uuid
language sql stable security definer set search_path = public as
$$ select pro_id from public.profiles where id = auth.uid() $$;

drop policy if exists "profili visibili" on public.profiles;
create policy "profili visibili" on public.profiles for select to authenticated
  using (id = auth.uid() or pro_id = auth.uid() or id = public.my_pro());

drop policy if exists "modifico il mio nome" on public.profiles;
create policy "modifico il mio nome" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "leggo i miei messaggi" on public.messages;
create policy "leggo i miei messaggi" on public.messages for select to authenticated
  using (auth.uid() in (client_id, pro_id));

drop policy if exists "scrivo nella mia conversazione" on public.messages;
create policy "scrivo nella mia conversazione" on public.messages for insert to authenticated
  with check (
    sender = auth.uid() and (
      (client_id = auth.uid() and pro_id = public.my_pro())
      or (pro_id = auth.uid() and exists (select 1 from public.profiles p where p.id = client_id and p.pro_id = auth.uid()))
    ));

drop policy if exists "segno come letto" on public.messages;
create policy "segno come letto" on public.messages for update to authenticated
  using (auth.uid() in (client_id, pro_id) and sender <> auth.uid())
  with check (auth.uid() in (client_id, pro_id));

-- ruolo e nome non modificabili dal client oltre al nome
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- profilo creato alla registrazione, dai metadati: role, name, coach (codice invito)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','client');
        c text; p uuid;
begin
  if r not in ('client','pro') then r := 'client'; end if;
  if r = 'pro' then
    loop
      c := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where code = c);
    end loop;
  else
    select id into p from public.profiles
      where role = 'pro' and code = upper(trim(coalesce(new.raw_user_meta_data->>'coach','')));
  end if;
  insert into public.profiles (id, role, name, code, pro_id)
  values (new.id, r, coalesce(new.raw_user_meta_data->>'name',''), c, p);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- un cliente già registrato può collegarsi a un coach col codice
create or replace function public.join_coach(code_in text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p uuid;
begin
  select id into p from public.profiles where role = 'pro' and code = upper(trim(code_in));
  if p is null then raise exception 'Codice non valido'; end if;
  update public.profiles set pro_id = p where id = auth.uid() and role = 'client';
  return p;
end $$;
revoke execute on function public.join_coach(text) from public, anon;
grant execute on function public.join_coach(text) to authenticated;
revoke execute on function public.my_pro() from public, anon;
grant execute on function public.my_pro() to authenticated;

-- messaggi in tempo reale
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
