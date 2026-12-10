# Patch funzione wearables di produzione — fasi del sonno in wearable_daily (2026-12-10)

Contesto: la funzione `wearables` in produzione normalizza Oura in righe `Day` -> `wearable_daily`
(`sleep_min`, `sleep_score`, `hrv_ms`, `resting_hr`, `temp_dev`, `steps`). Il frontend ora legge
`wearable_daily` + `health_days` e mappa anche `rem_min/deep_min/light_min/awake_min/in_bed_min/
efficiency/bedtime_start/bedtime_end/sleep_phase_5_min/resp` se presenti. Per l'ipnogramma vero
(segmenti nel tempo) dal solo collegamento Oura servono i segmenti: patch sotto.

## 1) Tipo Day — aggiungere i campi

```ts
type Day = { day: string; steps?: number; sleep_min?: number; sleep_score?: number; hrv_ms?: number;
  resting_hr?: number; temp_dev?: number; readiness?: number; spo2?: number;
  rem_min?: number; deep_min?: number; light_min?: number; awake_min?: number; in_bed_min?: number;
  efficiency?: number; resp?: number; bedtime_start?: string; bedtime_end?: string;
  sleep_phase_5_min?: string; sleep_phase_step?: number };
```

(Adattare ai nomi già presenti nel tipo: aggiungere solo i campi mancanti.)

## 2) Loop sleep in syncOura — catturare fasi, orari, segmenti

Nel loop esistente:

```ts
for (const r of await get('sleep')) { const day=(r.day||r.bedtime_end||'').slice(0,10); ... d.sleep_min = round(r.total_sleep_duration/60); d.hrv_ms ??= num(r.average_hrv); d.resting_hr ??= num(r.lowest_heart_rate) }
```

aggiungere dentro il loop, dopo le righe esistenti:

```ts
if (r.type && r.type !== 'long_sleep') continue; // solo sonno principale
if (r.rem_sleep_duration != null) d.rem_min = round(r.rem_sleep_duration / 60);
if (r.deep_sleep_duration != null) d.deep_min = round(r.deep_sleep_duration / 60);
if (r.light_sleep_duration != null) d.light_min = round(r.light_sleep_duration / 60);
if (r.awake_time != null) d.awake_min = round(r.awake_time / 60);
if (r.time_in_bed != null) d.in_bed_min = round(r.time_in_bed / 60);
if (r.efficiency != null) d.efficiency = r.efficiency;
if (r.average_breath != null) d.resp = num(r.average_breath);
if (r.bedtime_start) d.bedtime_start = r.bedtime_start;
if (r.bedtime_end) d.bedtime_end = r.bedtime_end;
const ph30 = r.sleep_phase_30_sec, ph5 = r.sleep_phase_5_min;
if (ph30 || ph5) { d.sleep_phase_5_min = ph30 || ph5; d.sleep_phase_step = ph30 ? 0.5 : 5; }
```

Codifica Oura: ogni carattere è un segmento; `1`=profondo, `2`=leggero, `3`=REM, `4`=veglia.
Il frontend ricostruisce l'ipnogramma da `sleep_phase_5_min` + `sleep_phase_step` + `bedtime_start`.

## 3) SQL — colonne su wearable_daily (idempotente)

```sql
alter table public.wearable_daily
  add column if not exists rem_min int,
  add column if not exists deep_min int,
  add column if not exists light_min int,
  add column if not exists awake_min int,
  add column if not exists in_bed_min int,
  add column if not exists efficiency numeric,
  add column if not exists resp numeric,
  add column if not exists bedtime_start text,
  add column if not exists bedtime_end text,
  add column if not exists sleep_phase_5_min text,
  add column if not exists sleep_phase_step numeric;

-- lettura: proprietario + coach del cliente (come health_days/wearable_metrics)
alter table public.wearable_daily enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wearable_daily' and policyname='wearable_daily: utente') then
    create policy "wearable_daily: utente" on public.wearable_daily for select to authenticated using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wearable_daily' and policyname='wearable_daily: coach legge') then
    create policy "wearable_daily: coach legge" on public.wearable_daily for select to authenticated using (public.is_my_client(user_id));
  end if;
end $$;
grant select on public.wearable_daily to authenticated;
```

Se la colonna utente si chiama `client_id` invece di `user_id`, sostituire nelle policy.
Editor SQL diretto: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/sql/new
Editor funzione: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/functions/wearables/code

## 4) Dopo la patch

- Redeploy funzione (Verify JWT: lasciare l'impostazione attuale di produzione).
- Sincronizza ora da Dispositivi: le notti devono guadagnare fasi + ipnogramma in home Dati salute → Sonno.
- Verifica SQL: `select day, sleep_min, rem_min, deep_min, light_min, left(sleep_phase_5_min, 20) from public.wearable_daily order by day desc limit 5;`
