-- Step 12: dati salute giornalieri visibili al coach (statistiche del cliente) e alimenti/ricette personalizzati. Nessun DROP.

-- riassunto giornaliero dei dispositivi del cliente (sonno, cuore, attività, corpo), scritto dall'app del cliente
create table if not exists public.health_days (
  client_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (client_id, day)
);
alter table public.health_days enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'health_days' and policyname = 'salute: cliente') then
    create policy "salute: cliente" on public.health_days for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'health_days' and policyname = 'salute: coach legge') then
    create policy "salute: coach legge" on public.health_days for select to authenticated using (public.is_my_client(client_id));
  end if;
end $$;
grant select, insert, update, delete on public.health_days to authenticated;

-- alimenti e ricette creati da zero: del cliente (solo suoi) o del coach (visibili a tutti i suoi clienti)
create table if not exists public.custom_foods (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null default 'food' check (kind in ('food', 'recipe')),
  name text not null check (char_length(name) between 1 and 120),
  brand text not null default '',
  kcal numeric not null default 0, p numeric not null default 0, c numeric not null default 0, f numeric not null default 0, -- per 100 g
  micro jsonb not null default '{}'::jsonb,   -- per 100 g: fiber, sugar, satfat, salt, ca, fe, k, mg, vitc, vitd, b12...
  serving numeric,                            -- grammi di una porzione (ricetta: peso totale / porzioni)
  ingredients jsonb not null default '[]'::jsonb, -- ricetta: [{name, grams, kcal, p, c, f}]
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists custom_foods_owner on public.custom_foods (owner);
alter table public.custom_foods enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'custom_foods' and policyname = 'alimenti: i miei') then
    create policy "alimenti: i miei" on public.custom_foods for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'custom_foods' and policyname = 'alimenti: del mio coach') then
    create policy "alimenti: del mio coach" on public.custom_foods for select to authenticated using (owner = public.my_pro());
  end if;
end $$;
grant select, insert, update, delete on public.custom_foods to authenticated;
