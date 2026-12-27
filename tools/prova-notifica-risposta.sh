#!/usr/bin/env bash
# Prova su emulatore (Davide 25/12): rispondere, reagire e segnare letto dalla notifica con l'app chiusa. Va dopo prova-notifica-android.sh,
# con un'app compilata con NOTIFX_API=http://10.0.2.2:8787 (server finto tools/mock-push-reply.py). Nomi inventati.
command -v convert >/dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq imagemagick >/dev/null; }
set -u; P=com.davidecoach.app; mkdir -p prova; bad=0; L=prova/mock.log; : > $L
python3 tools/mock-push-reply.py $L & M=$!; trap 'kill $M' EXIT
ok() { if eval "$1"; then echo "OK  $2"; else echo "ERR $2"; bad=1; ui | grep -o 'text="[^"]\+"' | sort -u | head -25 | sed "s/^/   /"; fi; }
ui() { adb shell uiautomator dump ${1:-} /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml | python3 -c 'import re,sys; print(re.sub(r"&#(\d+);", lambda m: chr(int(m[1])) if int(m[1]) > 127 else m[0], sys.stdin.read()).replace("><", ">\n<"))'; } # le emoji escono come &#128293;
tocca() { local b; b=$(ui | grep -iF "text=\"$1\"" | grep -o 'bounds="[^"]*"' | tail -1 | grep -o '[0-9]*' | tr '\n' ' '); [ -n "$b" ] || { echo "   non trovo «$1»"; ui | grep -o 'text="[^"]\+"' | sort -u | head -30; return 1; }; set -- $b; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
foto() { adb exec-out screencap -p > "prova/$1.png"; echo "IMG $1 $(convert "prova/$1.png" -resize 640x -quality 60 jpg:- | base64 -w0)"; }
apri() { adb shell cmd statusbar expand-notifications; sleep 3; }
pulisci() { adb shell cmd statusbar collapse; adb shell service call notification 1 >/dev/null; sleep 2; }
chiusa() { adb shell input keyevent HOME; sleep 2; adb shell am kill $P; sleep 2; }
davanti() { adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | grep -q $P; }
# manda kind tag tok titolo testo
manda() { local F='["41,2 km: grande Mario!","Bella tosta: oggi bevi di più e cena completa","Come erano le gambe?"]' W="Mario Prova"; [ $1 = msg ] && F='["Sì, va bene","Meglio di no","Ti rispondo stasera"]' W="Luca Coach"; adb shell "am broadcast -n $P/com.google.firebase.iid.FirebaseInstanceIdReceiver -a com.google.android.c2dm.intent.RECEIVE --es from 1 --es google.message_id 'm$RANDOM' --es mq 1 --es kind $1 --es tag $2 --es tok $3 --es title '$4' --es message '$5' --es who '$W' --es badge 1 --es channelId default --es url '/#messaggi?n=chat-00000000-0000-4000-8000-000000000102' --es body '{\"url\":\"/#messaggi?n=chat-00000000-0000-4000-8000-000000000102\"}' --es emo '[\"👍\",\"💪\",\"🔥\",\"👏\",\"❤️\"]' --es fra '$F' --es msgs '${6:-[]}'" >/dev/null; }
T=00000000-0000-4000-8000-00000000000
adb shell input keyevent HOME; chiusa; ok '! adb shell pidof $P >/dev/null' "app chiusa"
manda msg c1 ${T}1 'Luca Coach · 2 nuovi messaggi' 'Domani spostiamo la seduta?' '[{"t":"Ciao! Bella settimana, avanti così.","at":"2026-12-25T10:00:00+00:00"},{"t":"Domani spostiamo la seduta?","at":"2026-12-25T10:01:00+00:00"}]'
sleep 3; foto r0-finestrella; sleep 5; apri; foto r1-messaggio; ui > prova/r1.txt
ok 'grep -q "Domani spostiamo la seduta?" prova/r1.txt && grep -q "Bella settimana" prova/r1.txt' "messaggi: nella notifica si leggono entrambi"
ok 'grep -qi "text=\"Rispondi\"" prova/r1.txt && grep -q "text=\"👍\"" prova/r1.txt && grep -qi "text=\"Segna letto\"" prova/r1.txt' "messaggi: Rispondi, 👍 e Segna letto"
tocca Rispondi; sleep 3; foto r2-scrivo; ui > prova/r2.txt; ok 'grep -q "va bene" prova/r2.txt' "mentre scrivi ci sono le frasi pronte"
adb shell input text "Domani%salle%s18"; sleep 1; adb shell input keyevent 66; sleep 2; foto r3-inviato; sleep 3
ok 'grep -q "Domani alle 18" $L && grep -q "${T}1" $L' "risposta scritta nella notifica: arriva al server"; ok '! davanti' "e l'app non si apre"
sleep 6; ok '! adb shell dumpsys notification --noredact | grep -q "NotificationRecord.*$P.*tag=c1 "' "dopo l'invio la notifica se ne va"
pulisci; chiusa; manda att a1 ${T}2 'Mario Prova · Mountain bike: Giro del lago' '2 h 58 min · 900 kcal · 41,2 km · 13,9 km/h'; sleep 3; foto a0-finestrella; ui --windows > prova/a0.txt; sleep 6; apri; foto a1-attivita; ui > prova/a1.txt
ok 'grep -q "text=\"🔥\"" prova/a1.txt && grep -q "text=\"💪\"" prova/a1.txt && grep -q "grande Mario" prova/a1.txt && grep -q "gambe" prova/a1.txt && grep -qi "text=\"Rispondi\"" prova/a1.txt' "attività: emoji, tre frasi e Rispondi"
ok 'grep -q "13,9 km/h" prova/a0.txt && grep -qi "text=\"Rispondi\"" prova/a0.txt && grep -q "text=\"👍\"" prova/a0.txt' "finestrella che scende: dati interi, Rispondi ed emoji"
tocca "🔥"; sleep 5; ok 'grep "${T}2" $L | grep -q "🔥"' "tocco su 🔥: arriva al server"; ok '! davanti' "e l'app non si apre"
pulisci; manda att a2 ${T}3 'Mario Prova · Corsa' '10 km'; sleep 11; apri; tocca "41,2 km: grande Mario!"; sleep 5; ok 'grep "${T}3" $L | grep -q "grande Mario"' "frase pronta: arriva al server"
# senza rete: aspetta e parte da sola, una volta sola
pulisci; manda att a3 ${T}4 'Mario Prova · Allenamento completato' 'Upper A'; sleep 5; adb shell svc wifi disable; adb shell svc data disable; sleep 6; apri; tocca "👏"; sleep 7; foto a3-senza-rete
ok '! grep -q "${T}4" $L && adb shell dumpsys notification --noredact | grep -q "Invio…"' "senza rete: la notifica dice Invio…"
chiusa; adb shell svc wifi enable; adb shell svc data enable; for i in $(seq 20); do sleep 6; grep -q "${T}4" $L && break; done
ok '[ $(grep -c "${T}4" $L) = 1 ]' "tornata la rete la reazione parte da sola, una volta, ad app chiusa"
# non riuscita: il testo non si perde
pulisci; manda msg c2 dead0000-0000-4000-8000-000000000005 'Mario Prova · 1 nuovo messaggio' 'Ciao'; sleep 5; apri; tocca "👍"; sleep 5; foto r5-non-inviato; ui > prova/r5.txt
ok 'grep -q "Riprova" prova/r5.txt && grep -q "Non inviato" prova/r5.txt' "se non parte lo dice e offre Riprova"
pulisci; manda msg c3 ${T}6 'Mario Prova · 1 nuovo messaggio' 'Ciao'; sleep 5; apri; tocca "Segna letto"; sleep 5; ok 'grep "${T}6" $L | grep -q "\"p_read\": true"' "Segna letto: arriva al server"
pulisci; manda msg c4 ${T}7 'Mario Prova · 1 nuovo messaggio' 'Apri qui'; sleep 5; apri; tocca "Apri qui"; sleep 15; ok davanti "il tocco normale apre l'app"
# app chiusa (Davide 27/12): il tocco fa partire la pagina già sulla chat, senza attese fisse; riaprendo dall'icona non si torna lì
chiusa; adb shell am force-stop $P; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 12; pulisci; chiusa; adb logcat -c
manda msg c5 ${T}8 'Mario Prova · 1 nuovo messaggio' 'Tocca da chiusa'; sleep 5; apri; tocca "Tocca da chiusa"; sleep 12; foto r8-da-chiusa
ok davanti "ad app chiusa il tocco apre l'app"; ok '[ $(adb logcat -d | grep -c "\[notifica\] avvio su messaggi") = 1 ]' "e la pagina parte già sulla chat"
adb shell input keyevent HOME; sleep 2; adb shell am kill $P; sleep 3; adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 12
ok '! adb logcat -d | grep -q "\[notifica\] avvio"' "riaprendo dall'icona l'app parte normale"
adb logcat -d | grep -iE "AndroidRuntime|FATAL|Notifx" | tail -60 > prova/log-risposta.txt; ok '! grep -q "FATAL EXCEPTION" prova/log-risposta.txt' "nessuna chiusura improvvisa"
sed 's/^/   /' $L; [ $bad = 0 ] && echo "TUTTO OK" || cat prova/log-risposta.txt; exit $bad
