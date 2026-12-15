-- Step 56b: permessi per le spunte (completa lo step 56). Solo aggiunte, nessun DROP.

-- "consegnato": lo segna il database per conto di chi RICEVE i messaggi (mai per i propri)
create or replace function public.mark_delivered(p_ids bigint[] default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  update public.messages set delivered_at = now()
   where delivered_at is null
     and sender <> auth.uid()
     and (client_id = auth.uid() or pro_id = auth.uid())
     and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.mark_delivered(bigint[]) from public, anon;
grant execute on function public.mark_delivered(bigint[]) to authenticated;

-- interruttore "Conferme di lettura": ognuno lo cambia solo sul proprio profilo (la regola esistente lo limita gia' alla propria riga)
grant update (read_receipts) on public.profiles to authenticated;
