-- Vocali: trascrizione + cancellazione dei propri messaggi.
alter table public.messages add column if not exists transcript text;

drop policy if exists "segno come letto" on public.messages;
drop policy if exists "aggiorno lettura e trascrizione" on public.messages;
create policy "aggiorno lettura e trascrizione" on public.messages for update to authenticated
  using (auth.uid() in (client_id, pro_id)) with check (auth.uid() in (client_id, pro_id));
revoke update on public.messages from authenticated;
grant update (read_at, transcript) on public.messages to authenticated;

drop policy if exists "cancello i miei messaggi" on public.messages;
create policy "cancello i miei messaggi" on public.messages for delete to authenticated
  using (sender = auth.uid());
grant delete on public.messages to authenticated;

drop policy if exists "vocali: cancello i miei" on storage.objects;
create policy "vocali: cancello i miei" on storage.objects for delete to authenticated
  using (bucket_id = 'voice' and owner = auth.uid());
