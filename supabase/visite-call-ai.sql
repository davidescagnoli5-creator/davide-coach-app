-- Meridian «Visite e call AI»: tabelle già create da Davide 2026-12-19.
-- Questo file aggiunge SOLO le policy coach-proprietario (additivo, nessun DROP/DELETE).
-- Eseguire in Supabase SQL Editor dopo copia delle tre tabelle.
alter table public.coach_drive_links enable row level security;
alter table public.client_visits enable row level security;
alter table public.client_visit_audit enable row level security;
drop policy if exists visits_coach_own on public.client_visits;
create policy visits_coach_own on public.client_visits
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
drop policy if exists drive_links_coach_own on public.coach_drive_links;
create policy drive_links_coach_own on public.coach_drive_links
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
drop policy if exists visit_audit_coach_own on public.client_visit_audit;
create policy visit_audit_coach_own on public.client_visit_audit
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
