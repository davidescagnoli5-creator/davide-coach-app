# Patch funzione wearables di produzione — readiness Oura in wearable_daily (2026-12-10, round 6)

Contesto (causa radice provata, verifica live r5 + SELECT Supabase 2026-12-10 ~20:00 UTC):
`health_days.data` del 2026-12-09 NON contiene chiavi readiness né FC riposo (chiavi presenti:
`hrv, hyp, hrAvg, hrMax, hrMin, steps, bedEnd, distKm, remMin, deepMin, awakeMin, bedStart,
fromOura, inBedMin, lightMin, sleepEff, sleepMin, activeKcal, sleepHrAvg, sleepHrLow`).
Readiness 93 e FC riposo 50 esistono in Oura ma non sono mai stati importati in `health_days`;
`wearable_daily` è vuota finché Davide non collega Oura. La funzione di produzione `syncOura`
(variante prod, diversa dal repo: normalizza `Day` -> `wearable_daily`) cattura `resting_hr` da
`lowest_heart_rate` nel loop sleep (patch fasi, `docs/wearables-prod-patch-2026-12-10.md`) ma NON
fetcha `daily_readiness`, e `wearable_daily` non ha una colonna `readiness`.

Il frontend è già pronto (build 20261210r5, verificato con `tools/test-readiness-wearable-daily.mjs`):
`dailyToDay` mappa `readiness` -> readiness e `resting_hr` -> rhr, le query su `wearable_daily`
usano `select('*')`, le card Statistiche "Cuore e recupero" e l'anteprima cliente mostrano
"ultimo 93" / "ultimo 50 bpm" appena la riga esiste. Nessun deploy frontend serve.

Servono solo: (1) colonna SQL, (2) fetch `daily_readiness` nella funzione di produzione,
(3) redeploy, (4) tap Oura di Davide.

## 1) SQL — colonna readiness su wearable_daily (idempotente)

File pronto: `supabase/wearable-daily-readiness.sql`. Contenuto:

```sql
alter table public.wearable_daily
  add column if not exists readiness numeric,
  add column if not exists resting_hr numeric;
```

Nessuna policy nuova: la lettura proprietario + coach è già coperta
(`supabase/wearable-daily-coach-rls.sql` e patch fasi).

Editor SQL diretto: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/sql/new

## 2) Funzione di produzione — fetch daily_readiness in syncOura

Il tipo `Day` della patch fasi include già `readiness?: number` e `temp_dev?: number`:
se nel codice di produzione mancano, aggiungerli al tipo.

In `syncOura`, subito DOPO il loop sleep esistente (quello che assegna `d.sleep_min`,
`d.hrv_ms`, `d.resting_hr` e, con la patch fasi, rem/deep/light/awake), inserire:

```ts
for (const r of await get('daily_readiness')) {
  const day = (r.day || '').slice(0, 10); if (!day) continue;
  const d = dayOf(day);
  if (r.score != null) d.readiness = num(r.score);
  if (r.temperature_deviation != null) d.temp_dev ??= num(r.temperature_deviation);
}
```

Note di adattamento (stesso stile del loop sleep):
- `dayOf(day)`: usare la stessa espressione con cui il loop sleep ottiene `d` per il giorno
  (helper esistente o `days[day] ??= { day }`): la riga del giorno deve essere la stessa
  che riceve sleep/hrv/resting_hr, così readiness finisce nella stessa riga `wearable_daily`.
- `r.day` è la data Oura della readiness (giorno del risveglio): coincide con il `day`
  del sonno principale della stessa notte.
- `temperature_deviation` arriva solo da `daily_readiness`: se `temp_dev` non era già
  assegnato altrove, questa riga lo popola (il frontend lo mappa a Temperatura/deviazione);
  il `??=` lo lascia intatto se già presente.
- `resting_hr` resta quello del loop sleep (`lowest_heart_rate`): nessuna modifica lì.

Editor funzione: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/functions/wearables/code

## 3) Redeploy

Redeploy della funzione `wearables` dall'editor dashboard. **Verify JWT: lasciare
l'impostazione attuale di produzione** (invariata).

## 4) Verifica post-sync

1. Davide tocca "Collega con Oura Ring" in Dispositivi e autorizza (test live suo).
2. SQL di verifica:

```sql
select day, readiness, resting_hr, hrv_ms from public.wearable_daily order by day desc limit 5;
```

   Atteso: righe con `readiness` valorizzata (es. 93 per il 2026-12-09), `resting_hr` ~50, `hrv_ms` 78.
3. In app: scheda cliente Davide Scagnoli -> Statistiche -> "Cuore e recupero": card
   **Readiness "ultimo 93 · 9 dic"** e card **FC a riposo "ultimo 50 bpm"**; HRV "ultimo 78 ms".
   Anteprima "Vedi come cliente": Recupero con Readiness 93, Cuore e parametri vitali con FC a riposo 50 bpm.
