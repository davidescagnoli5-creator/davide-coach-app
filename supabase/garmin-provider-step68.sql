-- Step 68 (applicato 17/12/2026): wearable_connections accetta anche 'garmin' e 'google'.
-- Prima il vincolo ammetteva solo oura/fitbit/withings/polar/whoop e il salvataggio del collegamento Garmin falliva.
alter table public.wearable_connections drop constraint if exists wearable_connections_provider_check;
alter table public.wearable_connections add constraint wearable_connections_provider_check
  check (provider = any (array['oura','fitbit','withings','polar','whoop','garmin','google']::text[]));
