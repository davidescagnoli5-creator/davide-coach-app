-- Step 37: Idee e segnalazioni come bacheca pubblica con voti, commenti e classifica.
-- Nessun DROP, nessun dato cancellato. Richiede feedback.sql e feedback2.sql (step 13-14) e push.sql.
--
-- Come resta privato quello che deve restare privato:
-- * la tabella feedback (con user_id, nome, dispositivo, sezione, allegati) resta leggibile solo da chi l'ha scritta e dall'amministratore;
-- * tutti leggono feedback_pub, una copia ridotta tenuta aggiornata dal database: titolo, testo, categoria, area, stato, lato
--   (cliente o professionista), voti e numero di commenti. Il nome c'è solo se l'autore ha scelto "pubblico"; user_id non c'è mai;
-- * i voti (feedback_votes) li legge solo chi li ha dati: gli altri vedono solo i totali;
-- * i commenti stanno in feedback_comments (privata: autore e amministratore) e tutti leggono la copia feedback_pub_comments,
--   con il nome solo se chi commenta non ha scelto l'anonimato;
-- * le segnalazioni già mandate prima di questo aggiornamento restano private (shared = false): l'amministratore può
--   pubblicarle una per una, e partono anonime.

alter table public.feedback add column if not exists shared boolean not null default false;
alter table public.feedback add column if not exists anon boolean not null default true;
alter table public.feedback add column if not exists area text;
alter table public.feedback add column if not exists dup_of bigint references public.feedback(id) on delete set null;

-- copia pubblica
create table if not exists public.feedback_pub (
  id bigint primary key references public.feedback(id) on delete cascade,
  kind text not null,
  area text,
  title text not null,
  body text,
  side text not null default 'client' check (side in ('client', 'pro')),
  author text,                -- null = anonimo
  status text not null,
  up int not null default 0,
  down int not null default 0,
  score int not null default 0,
  comments int not null default 0,
  created_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists feedback_pub_rank on public.feedback_pub (score desc, up desc, created_at);
alter table public.feedback_pub enable row level security;
grant select on public.feedback_pub to authenticated;
do $$ begin
  create policy "bacheca: tutti leggono" on public.feedback_pub for select to authenticated using (true);
exception when duplicate_object then null; end $$;

-- voti: +1 o -1, uno per persona per richiesta
create table if not exists public.feedback_votes (
  feedback_id bigint not null references public.feedback(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  v smallint not null check (v in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (feedback_id, user_id)
);
alter table public.feedback_votes enable row level security;
grant select, insert, update, delete on public.feedback_votes to authenticated;
do $$ begin
  create policy "voti: i miei" on public.feedback_votes for select to authenticated using (user_id = auth.uid());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "voti: voto se la vedo" on public.feedback_votes for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.feedback_pub p where p.id = feedback_id));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "voti: cambio il mio" on public.feedback_votes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "voti: tolgo il mio" on public.feedback_votes for delete to authenticated using (user_id = auth.uid());
exception when duplicate_object then null; end $$;

-- commenti pubblici (diversi dalla conversazione privata con l'amministratore, che resta in feedback_msgs)
create table if not exists public.feedback_comments (
  id bigint generated always as identity primary key,
  feedback_id bigint not null references public.feedback(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  side text,
  name text,
  anon boolean not null default false,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists feedback_comments_fb on public.feedback_comments (feedback_id, created_at);
alter table public.feedback_comments enable row level security;
grant select, insert, delete on public.feedback_comments to authenticated;
do $$ begin
  create policy "commenti: i miei o admin" on public.feedback_comments for select to authenticated using (user_id = auth.uid() or public.is_admin());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "commenti: scrivo se la vedo" on public.feedback_comments for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.feedback_pub p where p.id = feedback_id));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "commenti: cancello i miei o admin" on public.feedback_comments for delete to authenticated using (user_id = auth.uid() or public.is_admin());
exception when duplicate_object then null; end $$;

create table if not exists public.feedback_pub_comments (
  id bigint primary key references public.feedback_comments(id) on delete cascade,
  feedback_id bigint not null references public.feedback_pub(id) on delete cascade,
  side text,
  author text,                -- null = anonimo
  body text not null,
  created_at timestamptz not null
);
create index if not exists feedback_pub_comments_fb on public.feedback_pub_comments (feedback_id, created_at);
alter table public.feedback_pub_comments enable row level security;
grant select on public.feedback_pub_comments to authenticated;
do $$ begin
  create policy "commenti pubblici: tutti leggono" on public.feedback_pub_comments for select to authenticated using (true);
exception when duplicate_object then null; end $$;

-- ricalcola la copia pubblica di una richiesta (voti, commenti, visibilità)
create or replace function public.fb_pub_sync(f bigint) returns void language plpgsql security definer set search_path = public as $$
declare x public.feedback; u int; d int; c int; pr text; nm text;
begin
  select * into x from public.feedback where id = f;
  if not found or not x.shared or x.dup_of is not null then
    delete from public.feedback_pub where id = f; return;
  end if;
  -- lato e nome presi dal profilo, non da quello che manda il telefono
  select role, name into pr, nm from public.profiles where id = x.user_id;
  select coalesce(sum((v = 1)::int), 0), coalesce(sum((v = -1)::int), 0) into u, d from public.feedback_votes where feedback_id = f;
  insert into public.feedback_pub as p (id, kind, area, title, body, side, author, status, up, down, score, comments, created_at, updated_at)
  values (f, x.kind, x.area, x.title, x.body, case when coalesce(pr, x.role) = 'pro' then 'pro' else 'client' end,
          case when x.anon then null else nullif(trim(coalesce(nm, x.name)), '') end, x.status, u, d, u - d, 0, x.created_at, now())
  on conflict (id) do update set kind = excluded.kind, area = excluded.area, title = excluded.title, body = excluded.body, side = excluded.side,
    author = excluded.author, status = excluded.status, up = excluded.up, down = excluded.down, score = excluded.score, updated_at = now();
  -- commenti già scritti (anche prima che la richiesta fosse pubblica)
  insert into public.feedback_pub_comments (id, feedback_id, side, author, body, created_at)
  select k.id, k.feedback_id, k.side, case when k.anon then null else nullif(trim(k.name), '') end, k.body, k.created_at
  from public.feedback_comments k where k.feedback_id = f on conflict (id) do nothing;
  select count(*) into c from public.feedback_pub_comments where feedback_id = f;
  update public.feedback_pub set comments = c where id = f and comments is distinct from c;
end $$;
revoke all on function public.fb_pub_sync(bigint) from public, anon, authenticated;

create or replace function public.fb_trg_feedback() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then delete from public.feedback_pub where id = old.id; return old; end if;
  perform public.fb_pub_sync(new.id); return new;
end $$;
create or replace trigger fb_pub_feedback after insert or update or delete on public.feedback for each row execute function public.fb_trg_feedback();

create or replace function public.fb_trg_vote() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.fb_pub_sync(coalesce(new.feedback_id, old.feedback_id));
  return null;
end $$;
create or replace trigger fb_pub_votes after insert or update or delete on public.feedback_votes for each row execute function public.fb_trg_vote();

create or replace function public.fb_trg_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from public.feedback_pub_comments where id = old.id;
    update public.feedback_pub set comments = (select count(*) from public.feedback_pub_comments where feedback_id = old.feedback_id) where id = old.feedback_id;
    return old;
  end if;
  -- lato e nome li mette il database, non il telefono
  select case when role = 'pro' then 'pro' else 'client' end, name into new.side, new.name from public.profiles where id = new.user_id;
  return new;
end $$;
create or replace trigger fb_comment_before before insert on public.feedback_comments for each row execute function public.fb_trg_comment();
create or replace trigger fb_comment_delete after delete on public.feedback_comments for each row execute function public.fb_trg_comment();

create or replace function public.fb_trg_comment_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.fb_pub_sync(new.feedback_id); return null;
end $$;
create or replace trigger fb_comment_after after insert on public.feedback_comments for each row execute function public.fb_trg_comment_after();

-- l'autore cambia quando vuole la propria scelta nome pubblico / anonimo (anche dopo che Davide l'ha presa in carico)
create or replace function public.feedback_set_anon(f bigint, a boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.feedback set anon = a, updated_at = now() where id = f and user_id = auth.uid();
  if not found then raise exception 'Non è una tua richiesta'; end if;
end $$;
grant execute on function public.feedback_set_anon(bigint, boolean) to authenticated;

-- l'amministratore unisce un doppione a un'altra richiesta: i voti passano all'originale (senza contare due volte la stessa persona)
create or replace function public.feedback_merge(dup bigint, orig bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo l''amministratore'; end if;
  if dup = orig then raise exception 'Scegli un''altra richiesta'; end if;
  insert into public.feedback_votes (feedback_id, user_id, v, created_at)
  select orig, user_id, v, created_at from public.feedback_votes where feedback_id = dup on conflict do nothing;
  update public.feedback set dup_of = orig, updated_at = now() where id = dup;
  perform public.fb_pub_sync(orig);
end $$;
grant execute on function public.feedback_merge(bigint, bigint) to authenticated;

-- classifica: totale, per categoria (kind), per area, per lato. La usano l'app e l'assistente AI.
-- p_kind: idea | feature | bug; p_area: allenamento, nutrizione, ...; p_side: client | pro; p_open: solo quelle non ancora fatte o scartate
create or replace function public.feedback_ranking(p_kind text default null, p_area text default null, p_side text default null, p_open boolean default false, p_limit int default 50)
returns table (pos bigint, id bigint, kind text, area text, title text, body text, side text, author text, status text, up int, down int, score int, comments int, created_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select row_number() over (order by p.score desc, p.up desc, p.comments desc, p.created_at), p.id, p.kind, p.area, p.title, p.body, p.side, p.author, p.status, p.up, p.down, p.score, p.comments, p.created_at
  from public.feedback_pub p
  where (p_kind is null or p.kind = p_kind) and (p_area is null or p.area = p_area) and (p_side is null or p.side = p_side)
    and (not p_open or p.status not in ('done', 'rejected'))
  order by 1 limit greatest(1, least(coalesce(p_limit, 50), 500))
$$;
grant execute on function public.feedback_ranking(text, text, text, boolean, int) to authenticated;

-- tempo reale per tutti
do $$ begin alter publication supabase_realtime add table public.feedback_pub; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.feedback_pub_comments; exception when duplicate_object then null; end $$;

-- le segnalazioni già pubbliche (nessuna al primo giro) vengono ricopiate; quelle vecchie restano private
select public.fb_pub_sync(id) from public.feedback where shared;
