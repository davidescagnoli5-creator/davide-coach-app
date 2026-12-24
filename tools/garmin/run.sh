#!/bin/sh
set -e
D=$(dirname "$0")
npx -y esbuild@0.24.0 "$D/../../supabase/functions/wearables/index.ts" --bundle "--external:npm:*" --format=esm --log-level=error --outfile="$D/.wear.tmp.js"
sed 's#npm:@supabase/supabase-js@2#./mocksb.mjs#' "$D/.wear.tmp.js" > "$D/wear.mjs" && rm "$D/.wear.tmp.js"
cd "$D" && node test.mjs && node oura.mjs; rm -f wear.mjs
