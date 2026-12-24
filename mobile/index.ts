import { registerRootComponent } from 'expo';

import App from './App';
// lavoro in background (pesate da Health Connect): va registrato prima di tutto il resto
import './bgsync';
// risposte date dentro la notifica (acqua, integratori): stesso motivo
import './notifazioni';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
