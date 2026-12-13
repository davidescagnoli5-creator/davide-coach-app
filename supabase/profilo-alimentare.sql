-- Step 44 · Screening del profilo alimentare.
-- Solo aggiunte: due tabelle nuove, nessuna cancellazione di tabelle, policy o dati. Si può rieseguire.
--   food_profiles   una riga per cliente, solo per il professionista: punteggi dell'ultimo screening,
--                   bozza dell'AI e bozza del coach in lavorazione (il cliente non la vede)
--   food_prof_sent  ogni versione che il coach invia al cliente: il cliente vede l'ultima nel suo profilo,
--                   lo storico resta per seguire come cambia nel tempo
-- Il questionario compilato resta in form_assign (kind 'profilo_alim'), come tutti i questionari.
-- Export GDPR e cancellazione account: coperti da my_export() (colonna client_id) e da "on delete cascade".

create table if not exists public.food_profiles (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  asg_id bigint,                                   -- questionario (form_assign) da cui vengono i punteggi
  scores jsonb not null default '{}'::jsonb,       -- punteggi calcolati dall'app
  ai jsonb not null default '{}'::jsonb,           -- esito generato dall'AI
  draft jsonb not null default '{}'::jsonb,        -- esito modificato dal coach, non ancora inviato
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.food_prof_sent (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  asg_id bigint,
  result jsonb not null default '{}'::jsonb,       -- titolo, testo, tipi, consistenze, strategie visibili al cliente
  scores jsonb not null default '{}'::jsonb,       -- punteggi al momento dell'invio (per lo storico del coach)
  at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists food_prof_sent_client on public.food_prof_sent (client_id, at desc);

alter table public.food_profiles enable row level security;
alter table public.food_prof_sent enable row level security;

do $p$ begin
  -- lavorazione: solo il professionista del cliente
  if not exists (select 1 from pg_policies where tablename = 'food_profiles' and policyname = 'profilo alim: coach') then
    create policy "profilo alim: coach" on public.food_profiles for all to authenticated
      using (public.is_my_client(client_id)) with check (public.is_my_client(client_id) and pro_id = auth.uid());
  end if;
  -- versioni inviate: il coach le gestisce, il cliente legge le sue e segna "visto"
  if not exists (select 1 from pg_policies where tablename = 'food_prof_sent' and policyname = 'profilo alim inviato: coach') then
    create policy "profilo alim inviato: coach" on public.food_prof_sent for all to authenticated
      using (public.is_my_client(client_id)) with check (public.is_my_client(client_id) and pro_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'food_prof_sent' and policyname = 'profilo alim inviato: cliente legge') then
    create policy "profilo alim inviato: cliente legge" on public.food_prof_sent for select to authenticated
      using (client_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'food_prof_sent' and policyname = 'profilo alim inviato: cliente segna visto') then
    create policy "profilo alim inviato: cliente segna visto" on public.food_prof_sent for update to authenticated
      using (client_id = auth.uid()) with check (client_id = auth.uid());
  end if;
end $p$;

grant select, insert, update, delete on public.food_profiles to authenticated;
grant select, insert, delete on public.food_prof_sent to authenticated;
revoke update on public.food_prof_sent from authenticated;
grant update (seen_at) on public.food_prof_sent to authenticated; -- il cliente può cambiare solo "visto"

-- verifica: deve restituire 2
select count(*) as tabelle_profilo_alimentare from information_schema.tables where table_schema = 'public' and table_name in ('food_profiles','food_prof_sent');
