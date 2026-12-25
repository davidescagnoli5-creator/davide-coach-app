#!/usr/bin/env bash
# Prova su emulatore i tasti dentro la notifica dei promemoria (#13) con l'app chiusa. Uso: prova-notifica-android.sh file.apk
# Manda lo stesso messaggio che manda Firebase, tocca «250 ml» e aspetta la risposta del pezzo in background. Il codice è finto:
# Meridian lo rifiuta e deve comparire «Promemoria non segnato», segno che la richiesta è partita davvero ad app chiusa.
set -u; P=com.davidecoach.app; mkdir -p prova; bad=0
ok() { if eval "$1"; then echo "OK  $2"; else echo "ERR $2"; bad=1; fi; }
ui() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml | sed 's/></>\n</g'; }
tocca() { local b; b=$(ui | grep -i "text=\"$1\"" | grep -o 'bounds="[^"]*"' | tail -1 | grep -o '[0-9]*' | tr '\n' ' '); [ -n "$b" ] || return 1; set -- $b; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
manda() { adb shell "am broadcast -n $P/com.google.firebase.iid.FirebaseInstanceIdReceiver -a com.google.android.c2dm.intent.RECEIVE --es from 1 --es google.message_id '$1' --es title 'E ora di bere' --es message 'Quanto hai bevuto?' --es categoryId $2 --es channelId default --es tag $1 --es url '/#oggi' --es body '{\"url\":\"/#oggi\",\"tok\":\"00000000-0000-4000-8000-000000000000\"}'"; }
adb root; sleep 5; adb wait-for-device; adb install -r "$1"; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 45
ok 'adb shell pidof $P >/dev/null' "l'app si avvia"; adb shell pidof $P >/dev/null || { echo "   perché è uscita:"; adb shell dumpsys activity exit-info $P | grep -E "timestamp|reason|description|importance" | head -12; adb logcat -d -b all | grep -E "$P" | grep -iE "am_kill|am_proc_died|am_crash|Killing|has died|Fatal signal|force stop|WebView" | tail -15 | cut -c1-240; }
adb exec-out screencap -p > prova/1-app.png
adb shell input keyevent HOME; sleep 5; adb shell am kill $P; sleep 3; ok '! adb shell pidof $P >/dev/null' "app chiusa prima della notifica"
manda t1 acqua; sleep 12; adb shell cmd statusbar expand-notifications; sleep 3; adb exec-out screencap -p > prova/2-notifica.png; ui > prova/2.txt
ok 'grep -q "250 ml" prova/2.txt && grep -q "500 ml" prova/2.txt && grep -qi "Altro" prova/2.txt' "la notifica ha 250 ml, 500 ml e Altro"
adb shell cmd statusbar collapse; adb shell am kill $P; sleep 2; adb shell cmd statusbar expand-notifications; sleep 3
ok 'tocca "250 ml"' "tocco su 250 ml ad app chiusa"; sleep 25; adb exec-out screencap -p > prova/3-risposta.png
adb shell dumpsys notification --noredact > prova/3.txt; ok 'grep -q "Promemoria non segnato" prova/3.txt' "la risposta parte in background e l'esito arriva"
ok '! adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | grep -q $P' "l'app non si apre da sola"
pulisci() { adb shell cmd statusbar collapse; adb shell service call notification 1 >/dev/null; sleep 2; }
testi() { echo "--- $1"; ui | grep -o 'text="[^"]\+"' | sort -u | head -25; }
# quantità scritta a mano nella notifica
pulisci; manda t2 acqua; sleep 10; adb shell cmd statusbar expand-notifications; sleep 3; tocca "Altro…"; sleep 3; adb shell input text 330; sleep 1; adb shell input keyevent 66; sleep 20
adb exec-out screencap -p > prova/4-altro.png; testi "dopo Altro… 330"; adb shell dumpsys notification --noredact > prova/4.txt
ok 'grep -q "Non sono riuscito a salvarlo" prova/4.txt && ! grep -q "Non ho capito" prova/4.txt' "Altro…: 330 scritto nella notifica viene letto e inviato"
pulisci; manda t3 preso; sleep 10; adb shell cmd statusbar expand-notifications; sleep 3; adb exec-out screencap -p > prova/5-preso.png; testi "Preso"; adb shell dumpsys notification --noredact > prova/5.txt
ok 'grep -q "\"Preso\"" prova/5.txt || ui | grep -qi "text=\"Preso\""' "integratori: tasto Preso"
# il tocco normale apre l'app come prima
tocca "E ora di bere"; sleep 15; ok 'adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | grep -q $P' "il tocco sulla notifica apre l'app"
adb logcat -d | grep -iE "AndroidRuntime|ReactNativeJS|FATAL|expo.modules.notif" | tail -150 > prova/log.txt; ok '! grep -q "FATAL EXCEPTION" prova/log.txt' "nessuna chiusura improvvisa"
[ $bad = 0 ] && echo "TUTTO OK" || tail -60 prova/log.txt; exit $bad
