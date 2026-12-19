-- Meridian r220: aggiornamento screening circadiano dal cliente.
-- PRIMA DI ESEGUIRE: copia di sicurezza:
--   create table public._bak_form_assign_r220_screening as select * from public.form_assign;
-- Nessun DROP/DELETE di dati. La versione precedente resta intatta.
create or replace function public.ensure_circscr_update()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client uuid := auth.uid();
  v_pro uuid;
  v_done public.form_assign%rowtype;
  v_pending bigint;
  v_id bigint;
begin
  if v_client is null then raise exception 'Non autenticato'; end if;
  select pro_id into v_pro from public.profiles where id = v_client;
  if v_pro is null then raise exception 'Serve un coach collegato per aggiornare lo screening'; end if;
  select id into v_pending
    from public.form_assign
   where client_id = v_client and kind = 'screen_circ' and status <> 'done'
   order by created_at desc
   limit 1;
  if v_pending is not null then return v_pending; end if;
  select * into v_done
    from public.form_assign
   where client_id = v_client and kind = 'screen_circ' and status = 'done'
   order by done_at desc nulls last, created_at desc
   limit 1;
  if not found then raise exception 'Nessuno screening compilato da aggiornare'; end if;
  insert into public.form_assign (form_id, pro_id, client_id, title, kind, intro, questions, answers, status, due_date)
  values (
    v_done.form_id,
    v_pro,
    v_client,
    v_done.title,
    'screen_circ',
    coalesce(v_done.intro, '') || E'\nAggiornamento: parti dalle risposte precedenti e cambia solo ciò che è cambiato.',
    v_done.questions,
    coalesce(v_done.answers, '{}'::jsonb),
    'draft',
    (current_date + 7)
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.ensure_circscr_update() from public;
grant execute on function public.ensure_circscr_update() to authenticated;
