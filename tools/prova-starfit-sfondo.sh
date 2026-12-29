#!/usr/bin/env bash
# Prova su emulatore (Davide 29/12): ti pesi con Starfit, Meridian è chiusa, la pesata arriva al server da sola, una volta sola.
# «Starfit» è un'app finta con lo stesso pacchetto (tools/starfit-finta), il server è tools/mock-push-reply.py. Uso: prova-starfit-sfondo.sh file.apk, su Android 15 o più.
set -u; P=com.davidecoach.app; Z=com.icomon.starfit.starfit; mkdir -p prova; L=prova/starfit.log; : > $L; bad=0
ok() { if eval "$1"; then echo "OK  $2"; else echo "ERR $2"; bad=1; fi; }
SDK=${ANDROID_HOME:-$ANDROID_SDK_ROOT}; J=$(ls -d $SDK/platforms/android-3[4-9]*/android.jar | sort -V | tail -1); BT=$(ls -d $SDK/build-tools/* | sort -V | tail -1); T=$(mktemp -d)
$BT/aapt2 link -I $J --manifest tools/starfit-finta/AndroidManifest.xml -o $T/a.apk && javac -nowarn -source 8 -target 8 -cp $J -d $T tools/starfit-finta/W.java && $BT/d8 --min-api 34 --lib $J --output $T $(find $T -name '*.class') && (cd $T && zip -q a.apk classes.dex) || exit 1
keytool -genkeypair -keystore $T/k -storepass prova123 -alias p -dname CN=prova -keyalg RSA -validity 99 2>/dev/null; $BT/zipalign -f 4 $T/a.apk $T/b.apk; $BT/apksigner sign --ks $T/k --ks-pass pass:prova123 $T/b.apk; adb install -r $T/b.apk
adb install -r "$1"; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
python3 tools/mock-push-reply.py $L & M=$!; trap 'kill $M' EXIT
for x in WEIGHT BODY_FAT BODY_WATER_MASS LEAN_BODY_MASS BONE_MASS BASAL_METABOLIC_RATE; do adb shell pm grant $Z android.permission.health.WRITE_$x; adb shell pm grant $P android.permission.health.READ_$x; done; adb shell pm grant $P android.permission.health.READ_HEIGHT
apri() { adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; }
chiudi() { adb shell input keyevent HOME; sleep 4; adb shell am kill $P; sleep 3; }
pesa() { adb logcat -c; adb shell am start -W -n $Z/.W --es kg $1 >/dev/null; sleep 6; adb logcat -d -s BILANCIA | tail -1; adb logcat -d | grep -q "BILANCIA.*SCRITTO 6"; }
adb shell am force-stop $P; apri; sleep 25
ok 'grep -q "accesso in background" $L' "senza accesso in background il telefono lo segnala"
adb shell am force-stop $P; adb shell pm grant $P android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND || { echo "ERR questo Android non ha il permesso di lettura ad app chiusa: $(adb shell getprop ro.build.version.sdk)"; exit 1; }; apri; sleep 25
ok 'tail -1 $L | grep -q "\"hb\": 1, \"err\": \"\""' "dato il permesso, il segno di vita arriva senza problemi"
chiudi; ok '! adb shell pidof $P >/dev/null' "Meridian chiusa"
ok 'pesa 78.4' "pesata scritta in Health Connect"; W=$(date -u +%H:%M:%S); S=$(date +%s); chiudi
for i in $(seq 160); do grep -q '"weight": 78.4' $L && break; sleep 10; done
echo "   pesata $W UTC, arrivata $(date -u +%H:%M:%S) UTC, dopo $(( ($(date +%s)-S)/60 )) minuti"
ok '[ $(grep -c "\"weight\": 78.4" $L) = 1 ]' "la pesata arriva da sola ad app chiusa"
ok 'grep "\"weight\": 78.4" $L | grep "\"fat\": 18.2" | grep "\"water\": 57" | grep "\"lean\": " | grep "\"bone\": 3.2" | grep "\"bmr\": 1[67]" | grep -q "\"weightSrc\": \"$Z\""' "con grasso, acqua, magra, ossa, metabolismo e fonte Starfit"
ok 'grep "\"weight\": 78.4" $L | grep -q "\"weightAt\": \"20"' "con l'ora della pesata"
ok '! adb shell dumpsys activity activities | grep -E "topResumedActivity" | grep -q $P' "senza aprire Meridian"
apri; sleep 25; chiudi; sleep 5; ok '[ $(grep -c "\"weight\": 78.4" $L) = 1 ]' "riletta aprendo l'app: non riparte"
sed 's/^/   /' $L; adb logcat -d | grep -iE "starfit\]|BackgroundTask|FATAL" | tail -30 > prova/log-starfit.txt; ok '! grep -q "FATAL" prova/log-starfit.txt' "nessuna chiusura improvvisa"
[ $bad = 0 ] && echo "TUTTO OK" || cat prova/log-starfit.txt; exit $bad
