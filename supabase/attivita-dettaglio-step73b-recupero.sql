-- Step 73b: recupero sulle attività Garmin già arrivate. Riempie solo campi vuoti (FC media persa) e aggiunge l'id Garmin.
update public.activities a set avg_hr = coalesce(a.avg_hr, nullif(m.raw->>'hrAvg', '')::numeric),
  extra = coalesce(a.extra, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object('gid', nullif(m.raw->>'id', '')))
from public.wearable_metrics m
where a.source = 'garmin' and m.provider = 'garmin' and m.metric = 'workout' and m.user_id = a.client_id
  and a.ext_id = to_char(m.ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') and (a.avg_hr is null or a.extra->>'gid' is null);
