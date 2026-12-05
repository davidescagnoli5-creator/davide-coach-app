# Davide Coach

- `web/`: app web e API wearable (Vercel, progetto app-salute-davide). OAuth diretto Oura, Whoop, Withings; import CSV bilance; mappa strategica.
- `mobile/`: app telefono (Expo). Apre l'app web e le passa i dati di Health Connect (Android) o Apple Salute (iPhone), così ogni dispositivo che sincronizza con il telefono entra in automatico.
- `.github/workflows/android.yml`: a ogni modifica in `mobile/` costruisce l'APK e lo mette nella release "android".

Segreti (client ID e secret dei provider) solo nelle variabili d'ambiente di Vercel, mai nel repository.
