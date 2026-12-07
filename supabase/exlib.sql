-- Libreria esercizi del coach (step 16): categorie e sottocategorie modificabili,
-- filtri (tipologia, gruppo muscolare, schema motorio, attrezzo, livello, tag),
-- link con anteprima, video aggiuntivi, import da una cartella Google Drive.
-- Nessun DROP: si può rieseguire.

create table if not exists public.exercise_cats (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  parent_id bigint references public.exercise_cats(id) on delete cascade,
  name text not null,
  pos int not null default 0,
  src text,                       -- id cartella Drive da cui arriva (import)
  created_at timestamptz not null default now()
);
create index if not exists exercise_cats_pro on public.exercise_cats(pro_id);
create unique index if not exists exercise_cats_src on public.exercise_cats(pro_id, src) where src is not null;
alter table public.exercise_cats enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename = 'exercise_cats' and policyname = 'categorie esercizi: coach') then
  create policy "categorie esercizi: coach" on public.exercise_cats for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
end if; end $$;
do $$ begin if not exists (select 1 from pg_policies where tablename = 'exercise_cats' and policyname = 'categorie esercizi: clienti') then
  create policy "categorie esercizi: clienti" on public.exercise_cats for select to authenticated using (pro_id = public.my_pro());
end if; end $$;
grant select, insert, update, delete on public.exercise_cats to authenticated;

alter table public.exercises add column if not exists cat_id bigint references public.exercise_cats(id) on delete set null;
alter table public.exercises add column if not exists kind text not null default '';      -- tipologia (Forza, Cardio, Stretching…)
alter table public.exercises add column if not exists pattern text not null default '';   -- schema motorio (Tirata verticale…)
alter table public.exercises add column if not exists level text not null default '';     -- Base / Intermedio / Avanzato
alter table public.exercises add column if not exists tags text[] not null default '{}';
alter table public.exercises add column if not exists links jsonb not null default '[]';   -- [{url,title,image,site}]
alter table public.exercises add column if not exists videos text[] not null default '{}'; -- video in più (link)
alter table public.exercises add column if not exists src text;                             -- id cartella Drive (import)
create index if not exists exercises_cat on public.exercises(cat_id);
create unique index if not exists exercises_src on public.exercises(pro_id, src) where src is not null;

-- Stato degli import da Drive (li scrive la funzione server, il coach li legge)
create table if not exists public.exlib_jobs (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  root text not null,
  status text not null default 'run',  -- run | done | error
  queue jsonb not null default '[]',   -- cartelle da leggere [{id,name,parent}]
  cats jsonb not null default '{}',    -- id cartella -> id categoria
  folders jsonb not null default '{}', -- id cartella -> {name,parent}
  done int not null default 0,         -- esercizi importati
  seen int not null default 0,         -- cartelle lette
  log text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.exlib_jobs enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename = 'exlib_jobs' and policyname = 'import esercizi: coach legge') then
  create policy "import esercizi: coach legge" on public.exlib_jobs for select to authenticated using (pro_id = auth.uid());
end if; end $$;
grant select on public.exlib_jobs to authenticated;

