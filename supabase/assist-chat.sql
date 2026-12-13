-- Step 46: chat dell'assistente AI (Dave) salvate nel database, per ritrovarle su ogni dispositivo.
-- Una riga per chat; client_id = cliente a cui la chat si riferisce (null = generale). Solo il professionista che l'ha scritta la vede.
create table if not exists public.assist_chats (
  id text primary key,
  pro_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references auth.users(id) on delete set null,
  title text not null default 'Chat',
  msgs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assist_chats_pro on public.assist_chats (pro_id, updated_at desc);
create index if not exists assist_chats_client on public.assist_chats (pro_id, client_id);
alter table public.assist_chats enable row level security;
do $p$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='assist_chats' and policyname='assist_chats: solo il proprietario') then
    create policy "assist_chats: solo il proprietario" on public.assist_chats for all using (pro_id = auth.uid()) with check (pro_id = auth.uid());
  end if;
end $p$;
grant select, insert, update, delete on public.assist_chats to authenticated;
