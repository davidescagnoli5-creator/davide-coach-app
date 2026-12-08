// Aggiunge Firebase (notifiche push istantanee) solo se la build ha google-services.json, scaricato dal workflow.
const fs = require('fs');
module.exports = ({ config }) => {
  const fcm = fs.existsSync(__dirname + '/google-services.json');
  if (fcm) config.android = { ...config.android, googleServicesFile: './google-services.json' };
  config.extra = { ...(config.extra || {}), fcm };
  config.plugins = [...(config.plugins || []), ['expo-notifications', { icon: './assets/notif-icon.png', color: '#1572e8', mode: 'production' }]];
  return config;
};
