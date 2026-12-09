-- Step 28: il numero sull'icona dell'app riparte dalle notifiche ancora da vedere nell'app (non da zero).
-- Non distruttivo: aggiunge una versione di push_seen con il numero; la vecchia push_seen() resta.
create or replace function public.push_seen(n int) returns void language sql security definer set search_path = public as $$
  update public.push_state set unread = greatest(0, least(coalesce(n, 0), 999)), updated_at = now() where user_id = auth.uid();
$$;
grant execute on function public.push_seen(int) to authenticated;
