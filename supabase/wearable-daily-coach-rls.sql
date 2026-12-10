-- wearable_daily: il coach deve poter leggere le righe dei propri clienti anche quando
-- la colonna proprietario di produzione è patient_id (la policy esistente guarda user_id).
-- Idempotente: eseguibile più volte senza effetti collaterali.
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'wearable_daily' and policyname = 'wearable_daily: coach legge patient') then
    create policy "wearable_daily: coach legge patient" on public.wearable_daily
      for select to authenticated using (public.is_my_client(patient_id));
  end if;
end $$;
grant select on public.wearable_daily to authenticated;
