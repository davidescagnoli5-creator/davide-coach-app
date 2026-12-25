-- Step 75 (Davide 25/12): rispondere e reagire dalla notifica push, senza aprire l'app.
-- Solo aggiunte: una tabella di codici usa e scade, due funzioni e due trigger che mancavano. Nessun dato esistente viene toccato.
-- Ogni push a cui si può rispondere porta un codice casuale che arriva solo sul telefono di chi la riceve. Il codice vale 7 giorni,
-- per quella persona e per quell'elemento (messaggio, allenamento, attività, nota…), e permette solo di scrivere una risposta.

create table if not exists public.push_actions (
  tok uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,   -- chi ha ricevuto la push e può rispondere
  client_id uuid references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('msg', 'att', 'en', 'fb', 'com')),     -- dove finisce la risposta
  ref text not null,                                                        -- elemento: msg-12, wl-34, act-56, en-7…
  nref text,                                                                -- ref della riga in notifications, da segnare letta
  label text,                                                               -- citazione che si legge sopra la risposta
  keys uuid[] not null default '{}',                                        -- risposte già salvate: un ritento non crea doppioni
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index if not exists push_actions_exp on public.push_actions(expires_at);
alter table public.push_actions enable row level security;                  -- nessuna policy: ci arrivano solo la funzione push e push_reply
revoke all on public.push_actions from anon, authenticated;

create or replace function public.push_reply(p_tok uuid, p_text text default null, p_key uuid default null, p_read boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.push_actions; t text := btrim(coalesce(p_text, '')); n bigint; e public.exercise_notes; nm text;
begin
  select * into a from public.push_actions where tok = p_tok for update;
  if not found or a.expires_at < now() then return jsonb_build_object('ok', false, 'err', 'scaduto'); end if;
  n := nullif(regexp_replace(a.ref, '^[a-z]+-(\d+).*$|^.*$', '\1'), '')::bigint;
  -- la risposta vale come se la scrivesse quella persona dall'app: stesse regole e stessi trigger
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a.user_id, 'role', 'authenticated')::text, true);
  if a.kind in ('msg', 'att', 'en') and not exists (select 1 from public.profiles where id = a.client_id and pro_id = a.pro_id and deleted_at is null and a.user_id in (id, pro_id)) then
    return jsonb_build_object('ok', false, 'err', 'scollegato');
  end if;

  if not p_read then
    if t = '' then return jsonb_build_object('ok', false, 'err', 'vuoto'); end if;
    if p_key is null then return jsonb_build_object('ok', false, 'err', 'chiave'); end if;
    if p_key = any(a.keys) then return jsonb_build_object('ok', true, 'gia', true); end if;
    if cardinality(a.keys) >= 20 then return jsonb_build_object('ok', false, 'err', 'troppe'); end if;
    t := left(t, 2000);
    if a.kind = 'msg' then
      insert into public.messages(client_id, pro_id, sender, body) values (a.client_id, a.pro_id, a.user_id, t);
    elsif a.kind = 'att' then
      insert into public.messages(client_id, pro_id, sender, body, file_type, file_name) values (a.client_id, a.pro_id, a.user_id, t, 're/' || a.ref, a.label);
    elsif a.kind = 'en' then
      select * into e from public.exercise_notes where id = n;
      if not found then return jsonb_build_object('ok', false, 'err', 'eliminato'); end if;
      insert into public.exercise_notes(client_id, pro_id, exercise_id, workout_id, sender, body) values (e.client_id, e.pro_id, e.exercise_id, e.workout_id, a.user_id, t);
    elsif a.kind = 'fb' then
      if not public.can_feedback(n) then return jsonb_build_object('ok', false, 'err', 'eliminato'); end if;
      select name into nm from public.profiles where id = a.user_id;
      insert into public.feedback_msgs(feedback_id, sender, name, body) values (n, a.user_id, nm, t);
    else
      if not (public.can_see_post(n) and public.post_comment_ok(n)) then return jsonb_build_object('ok', false, 'err', 'eliminato'); end if;
      select name into nm from public.profiles where id = a.user_id;
      insert into public.com_comments(post_id, author, author_name, body) values (n, a.user_id, coalesce(nm, ''), t);
    end if;
    update public.push_actions set keys = keys || p_key where tok = p_tok;
  end if;

  -- chi risponde (o tocca «Segna letto») ha visto l'elemento: lo stesso che succede aprendolo nell'app
  if a.kind = 'msg' then
    update public.messages set read_at = now() where client_id = a.client_id and pro_id = a.pro_id and sender <> a.user_id and read_at is null and id <= n;
    update public.notifications set read_at = now() where user_id = a.user_id and read_at is null and ref in
      (select 'msg:' || id from public.messages where client_id = a.client_id and pro_id = a.pro_id and sender <> a.user_id and id <= n and created_at > now() - interval '30 days');
  elsif a.kind = 'en' then
    update public.exercise_notes set read_at = now() where id = n and sender <> a.user_id and read_at is null;
  elsif a.ref like 'wl-%' and a.user_id = a.pro_id then
    update public.workout_logs set seen_at = now() where id = n and seen_at is null;
  end if;
  if a.nref is not null then update public.notifications set read_at = now() where user_id = a.user_id and ref = a.nref and read_at is null; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.push_reply(uuid, text, uuid, boolean) from public;
grant execute on function public.push_reply(uuid, text, uuid, boolean) to anon, authenticated;

-- Due avvisi già scritti nella funzione push ma mai partiti, perché i trigger non erano arrivati in produzione:
-- note sugli esercizi (cliente → coach e risposta del coach → cliente) e questionario compilato.
create or replace trigger push_exercise_notes after insert on public.exercise_notes for each row execute function public.push_event();
create or replace trigger push_form_done after update of status on public.form_assign for each row
  when (new.status = 'done' and old.status is distinct from 'done') execute function public.push_event();
