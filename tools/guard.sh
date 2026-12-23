#!/bin/bash
# Protezioni di Meridian: controllo statico + test nel browser con Supabase finto.
# Uso: bash tools/guard.sh        (da eseguire PRIMA di ogni merge su main e di ogni pubblicazione)
# Se fallisce: NON unire e NON pubblicare. Correggi il codice, non il test (vedi docs/FUNZIONI-PROTETTE.md).
cd "$(dirname "$0")/.." || exit 2
node tools/guard-static.mjs || exit 1
mkdir -p tools/screens/out
TESTS="${GUARD_TESTS:-$(grep -v '^#' tools/guard-tests.txt | tr '\n' ' ')}"
FAIL=0; OUT=$(mktemp -d)
run() { t=$1; if timeout 300 node "tools/screens/$t.js" > "$OUT/$t.txt" 2>&1 && ! grep -q '^ERR' "$OUT/$t.txt"; then echo "OK   $t"; elif timeout 300 node "tools/screens/$t.js" > "$OUT/$t.txt" 2>&1 && ! grep -q '^ERR' "$OUT/$t.txt"; then echo "OK   $t (secondo giro)"; else echo "FAIL $t"; { grep -E '^ERR|Error' "$OUT/$t.txt" | head -5; tail -25 "$OUT/$t.txt" | cut -c1-400; } | sed 's/^/     /'; return 1; fi; }
export -f run; export OUT
printf '%s\n' $TESTS | grep -v '^#' | grep . | xargs -P "${GUARD_JOBS:-3}" -I{} bash -c 'run {}' > "$OUT/summary.txt"
cat "$OUT/summary.txt"
grep -q '^FAIL' "$OUT/summary.txt" && { echo; echo "Protezioni NON superate: una funzione protetta è stata tolta o rotta."; exit 1; }
echo; echo "Protezioni superate."
