// Aggiunge Firebase (notifiche push istantanee) solo se la build ha google-services.json, scaricato dal workflow.
const fs = require('fs');
module.exports = ({ config }) => {
  const fcm = fs.existsSync(__dirname + '/google-services.json');
  if (fcm) config.android = { ...config.android, googleServicesFile: './google-services.json' };
  config.extra = { ...(config.extra || {}), fcm };
  config.plugins = [...(config.plugins || []), ['expo-notifications', { icon: './assets/notif-icon.png', color: '#1572e8', mode: 'production' }]];
  // solo nelle prove sull'emulatore (workflow lanciato da un ramo): il server finto è in http
  if (process.env.NOTIFX_API) config.plugins = config.plugins.map(p => Array.isArray(p) && p[0] === 'expo-build-properties' ? [p[0], { ...p[1], android: { ...p[1].android, usesCleartextTraffic: true } }] : p);
  // e la sincronizzazione delle pesate parte da sola verso il server finto (tools/prova-starfit-sfondo.sh); su main extra.provaSync non esiste
  if (process.env.NOTIFX_API) config.extra.provaSync = process.env.NOTIFX_API;
  return config;
};
