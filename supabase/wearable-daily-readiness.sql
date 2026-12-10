-- wearable_daily: colonna readiness (punteggio daily_readiness Oura) + resting_hr di sicurezza.
-- Causa (verifica live r5 + SELECT 2026-12-10 ~20:00 UTC): health_days del 2026-12-09 non contiene
-- chiavi readiness né FC riposo; readiness 93 e FC riposo 50 esistono in Oura ma non sono mai stati
-- importati. La funzione di produzione cattura resting_hr da lowest_heart_rate (loop sleep) ma non
-- fetcha daily_readiness e wearable_daily non ha una colonna readiness: senza questa colonna il
-- punteggio readiness non ha dove essere scritto e le card Readiness/FC restano vuote.
-- Idempotente: eseguibile più volte senza effetti collaterali. Nessuna policy nuova: lettura
-- proprietario + coach già coperta (wearable-daily-coach-rls.sql / patch fasi).
alter table public.wearable_daily
  add column if not exists readiness numeric,
  add column if not exists resting_hr numeric;

-- Verifica post-sync (dopo patch funzione + redeploy + tap Oura di Davide):
-- select day, readiness, resting_hr, hrv_ms from public.wearable_daily order by day desc limit 5;
