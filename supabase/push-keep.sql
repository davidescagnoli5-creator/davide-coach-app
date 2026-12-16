-- Step 63 (16/12): telefono del professionista sempre legato al profilo pro.
-- Una riga lega il token push di un telefono (FCM/Expo dell'app Android) all'account professionista anche quando
-- sull'app si entra con un altro account (per esempio un account cliente di prova) o si esce dal profilo pro.
-- La funzione "push" (e "notify") manda gli avvisi del pro anche a questi token. Solo aggiunte: nessun DROP, nessun dato toccato.
create table if not exists public.push_keep (
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  kind text not null default 'fcm',
  ua text,
  platform text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);
alter table public.push_keep enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'push_keep' and policyname = 'push keep: miei') then
    create policy "push keep: miei" on public.push_keep for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
grant select, insert, update, delete on public.push_keep to authenticated;
