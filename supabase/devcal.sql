-- Step 22: impegni del calendario del telefono/tablet del coach come "occupato" nelle prenotazioni.
-- Il coach scrive solo righe sue con gid che inizia con 'dev:' (quelle di Google restano alla funzione gcal).
grant insert, delete on public.gcal_busy to authenticated;
drop policy if exists "dispositivo: coach scrive" on public.gcal_busy;
create policy "dispositivo: coach scrive" on public.gcal_busy for insert to authenticated
  with check (pro_id = auth.uid() and gid like 'dev:%');
drop policy if exists "dispositivo: coach cancella" on public.gcal_busy;
create policy "dispositivo: coach cancella" on public.gcal_busy for delete to authenticated
  using (pro_id = auth.uid() and gid like 'dev:%');
