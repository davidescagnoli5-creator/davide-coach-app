#!/bin/sh
# Genera web/fitread.js dal lettore FIT della funzione wearables: da rilanciare quando cambia garmin-detail.ts.
cd "$(dirname "$0")/.." && npx -y esbuild@0.24.0 supabase/functions/wearables/garmin-detail.ts --bundle --format=iife --global-name=FITREAD --minify-syntax --target=es2020 --charset=utf8 --log-level=error --banner:js="/* GENERATO da tools/build-fitread.sh (sorgente: supabase/functions/wearables/garmin-detail.ts). Non modificare a mano. */" --outfile=web/fitread.js
