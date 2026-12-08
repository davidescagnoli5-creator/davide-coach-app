-- Step 6: profilo cliente (foto, dati, avatar 3D), anamnesi e questionari, bacheca.
-- Si può rieseguire senza danni.

-- PROFILO: foto, avatar 3D e dati personali
alter table public.profiles add column if not exists avatar_path text;   -- foto profilo (bucket files per i clienti, media per il coach)
alter table public.profiles add column if not exists glb_path text;      -- avatar 3D .glb (bucket files)
alter table public.profiles add column if not exists info jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists prefs jsonb not null default '{}'::jsonb;  -- aspetto: tema e colori

-- Chi modifica il proprio profilo non può cambiarsi il ruolo
create or replace function public.keep_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.id = auth.uid() then
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists keep_role on public.profiles;
create trigger keep_role before update on public.profiles for each row execute function public.keep_role();
-- L'utente modifica solo queste colonne della propria riga (RLS: id = auth.uid()); role, pro_id e code restano bloccati
grant update (avatar_path, glb_path, info, prefs) on public.profiles to authenticated;

-- QUESTIONARI (modelli del coach) e ASSEGNAZIONI (una copia per cliente, con le risposte)
create table if not exists public.forms (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null,
  kind text not null default 'questionario',     -- anamnesi | questionario | check
  intro text default '',
  questions jsonb not null default '[]'::jsonb,   -- [{id, t:'text|long|number|choice|multi|scale|yesno|date', q, opts[], req, cond?:{qid,op,val}}] cond = domanda condizionale: visibile solo se la risposta alla domanda qid (precedente) soddisfa op/val (eq|neq|has|hasnt|gt|gte|lt|lte|txt). Senza cond = sempre visibile.
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.form_assign (
  id bigint generated always as identity primary key,
  form_id bigint references public.forms(id) on delete set null,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  kind text not null default 'questionario',
  intro text default '',
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'todo',            -- todo | draft | done
  due_date date,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  seen_at timestamptz
);
alter table public.forms enable row level security;
alter table public.form_assign enable row level security;
drop policy if exists "forms: coach" on public.forms;
create policy "forms: coach" on public.forms for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
drop policy if exists "assegnati: coach" on public.form_assign;
create policy "assegnati: coach" on public.form_assign for all to authenticated
  using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "assegnati: cliente legge" on public.form_assign;
create policy "assegnati: cliente legge" on public.form_assign for select to authenticated using (client_id = auth.uid());
drop policy if exists "assegnati: cliente risponde" on public.form_assign;
create policy "assegnati: cliente risponde" on public.form_assign for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
-- il cliente può cambiare solo risposte e stato
create or replace function public.form_client_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.client_id and auth.uid() <> old.pro_id then
    new.form_id := old.form_id; new.pro_id := old.pro_id; new.client_id := old.client_id; new.title := old.title; new.kind := old.kind;
    new.intro := old.intro; new.questions := old.questions; new.due_date := old.due_date; new.created_at := old.created_at; new.seen_at := null;
    if new.status = 'done' and old.status <> 'done' then new.done_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists form_client_guard on public.form_assign;
create trigger form_client_guard before update on public.form_assign for each row execute function public.form_client_guard();
grant select, insert, update, delete on public.forms, public.form_assign to authenticated;

-- BACHECA: annunci del coach a tutti i clienti o a gruppi
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null,
  body text default '',
  files jsonb not null default '[]'::jsonb,       -- [{path,name,type}] nel bucket media
  groups bigint[],                                -- null = tutti i clienti
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.posts enable row level security;
drop policy if exists "bacheca: coach" on public.posts;
create policy "bacheca: coach" on public.posts for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
drop policy if exists "bacheca: clienti leggono" on public.posts;
create policy "bacheca: clienti leggono" on public.posts for select to authenticated using (
  pro_id = public.my_pro() and (groups is null or cardinality(groups) = 0 or exists (
    select 1 from public.group_members m join public.client_groups g on g.id = m.group_id
    where m.client_id = auth.uid() and (m.group_id = any(groups) or g.parent_id = any(groups)))));
grant select, insert, update, delete on public.posts to authenticated;

-- il cliente vede i gruppi di cui fa parte (serve per la bacheca)
drop policy if exists "membri: cliente vede i suoi" on public.group_members;
create policy "membri: cliente vede i suoi" on public.group_members for select to authenticated using (client_id = auth.uid());

-- notifiche in tempo reale
do $$ begin alter publication supabase_realtime add table public.form_assign; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.posts; exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
