// App per telefono di Meridian: mostra l'app web e le passa i dati salute del telefono.
import { useRef, useState, useCallback, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, Linking, AppState, View, BackHandler } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { connect, read, readBody, readTotals, source } from './health';
import * as Bg from './bgsync';
import { answer, dataOf, isAction } from './notifazioni';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import Voicex from './modules/voicex';
import { shareFile, shareText, readEvents, pushEvents, saveEvent, deleteEvent, eventColors, syncNow } from './native';
import Sharex from './modules/sharex';

// Notifiche push: token Expo (Expo Push API) su Android e iOS; su Android, se manca il progetto EAS,
// si ripiega sul token FCM diretto quando la build contiene la configurazione Firebase.
const FCM = !!(Constants.expoConfig?.extra as any)?.fcm && Platform.OS === 'android';
const PROJECT_ID = (Constants.expoConfig?.extra as any)?.eas?.projectId || (Constants as any).easConfig?.projectId || '';
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }) });

// I tipi di react-native-webview 14 non combaciano ancora con React 19.3: solo tipi, il runtime va.
const WV: any = WebView;
const APP_URL = 'https://app-salute-davide.vercel.app';
const HOSTS = ['app-salute-davide.vercel.app'];
// Aumentare di 1 a ogni modifica della parte nativa: la pagina web confronta questo numero con /app-version.json e propone l'aggiornamento.
const NATIVE_BUILD = 24;
const hashOf = (url?: string) => (url && url.includes('#') ? url.slice(url.indexOf('#')) : '');
const idOf = (r: any) => String(r?.notification?.request?.identifier || '') + '|' + String(r?.notification?.date || '');

// La pagina sta tra la barra di stato e la barra di sistema in basso (indietro, home, recenti o barra dei gesti):
// con lo schermo edge-to-edge di Android la WebView finiva sotto la barra in basso e i pulsanti lì non si cliccavano.
export default function Root() {
  return <SafeAreaProvider><App /></SafeAreaProvider>;
}

function App() {
  const ins = useSafeAreaInsets();
  const web = useRef<WebView>(null);
  const send = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__nativeHealth&&window.__nativeHealth(${JSON.stringify(msg)});true;`);
  }, []);

  const sync = useCallback(async (ask: boolean) => {
    try {
      if (ask) { const err = await connect(); if (err) { send({ t: 'error', msg: err }); return; } }
      // prima le misure del corpo (veloci): la scheda si collega subito e parte la sincronizzazione automatica
      if (Platform.OS === 'android') {
        send({ t: 'status', msg: 'Leggo le pesate…' });
        const b = await readBody(60).catch(() => null);
        // collegata appena i permessi ci sono, anche se in Health Connect non c'è ancora nessuna pesata
        if (b && (b.days.length || b.granted)) { send({ t: 'days', source, days: b.days, ask, partial: true }); ask = false; }
        // stessa lettura anche per la sincronizzazione automatica: stato e ultimo peso della scheda sono di adesso
        Bg.runOnce('fg').catch(() => null);
        // passi, distanza e piani subito: se la lettura completa si ferma, i passi di oggi sono comunque arrivati
        send({ t: 'status', msg: 'Leggo i passi…' });
        const tt = await Promise.race([readTotals(), new Promise<null>(r => setTimeout(() => r(null), 25000))]).catch(() => null);
        if (tt && tt.length) { send({ t: 'days', source, days: tt, ask, partial: true }); ask = false; }
        send({ t: 'status', msg: 'Leggo sonno e attività…' });
      }
      // la lettura completa (60 giorni di tutto) su alcuni telefoni non risponde: dopo 60 s si chiude con quello che c'è
      const days = await Promise.race([read(), new Promise<null>(r => setTimeout(() => r(null), 60000))]).catch(() => null);
      send({ t: 'days', source, days, ask, done: true });
    } catch (e: any) {
      send({ t: 'error', msg: `${source}: ${e?.message || e}` });
    }
  }, [send]);

  // Dettatura in tempo reale con il riconoscimento vocale del telefono: il testo arriva alla pagina mentre si parla.
  const stt = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__nativeStt&&window.__nativeStt(${JSON.stringify(msg)});true;`);
  }, []);
  useSpeechRecognitionEvent('start', () => stt({ ev: 'start' }));
  useSpeechRecognitionEvent('end', () => stt({ ev: 'end' }));
  useSpeechRecognitionEvent('result', (ev: any) => stt({ ev: 'result', text: ev?.results?.[0]?.transcript || '', final: !!ev?.isFinal }));
  useSpeechRecognitionEvent('error', (ev: any) => stt({ ev: 'error', error: ev?.error || '', message: ev?.message || '' }));
  const sttStart = useCallback(async (lang: string) => {
    try {
      const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!p.granted) { stt({ ev: 'error', error: 'not-allowed', message: 'permesso microfono negato' }); return; }
      ExpoSpeechRecognitionModule.start({ lang: lang || 'it-IT', interimResults: true, continuous: true, addsPunctuation: true });
    } catch (e: any) { stt({ ev: 'error', error: 'start', message: String(e?.message || e) }); }
  }, [stt]);

  // Chat vocale dell'assistente (build 15): ascolto continuo anche in background, voce del telefono, interruzione.
  const vx = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__nativeVoice&&window.__nativeVoice(${JSON.stringify(msg)});true;`);
  }, []);
  useEffect(() => {
    if (!Voicex) return;
    const sub = Voicex.addListener('onVoice', e => vx(e));
    return () => sub.remove();
  }, [vx]);
  const vxStart = useCallback(async (name: string) => {
    try {
      const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!p.granted) { vx({ ev: 'error', message: 'Permesso microfono negato: consentilo nelle impostazioni dell\'app.' }); vx({ ev: 'stopped' }); return; }
      await Notifications.requestPermissionsAsync().catch(() => null); // la notifica fissa mostra lo stato e il tasto Stop
      await Voicex!.start(name || 'Assistente');
    } catch (e: any) { vx({ ev: 'error', message: String(e?.message || e) }); vx({ ev: 'stopped' }); }
  }, [vx]);

  // Push: il token (Expo, o FCM su Android senza progetto EAS) va alla pagina, che lo salva in push_subs;
  // un tocco sulla notifica apre la sezione giusta (data.url).
  const pushMsg = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__nativePush&&window.__nativePush(${JSON.stringify(msg)});true;`);
  }, []);
  const pushOn = useCallback(async () => {
    try {
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Avvisi', importance: Notifications.AndroidImportance.HIGH, showBadge: true });
      const p = await Notifications.requestPermissionsAsync();
      if (!p.granted) { pushMsg({ error: 'bloccate' }); return; }
      if (PROJECT_ID) {
        const t = await Notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID });
        pushMsg({ token: String(t.data), kind: 'expo', ua: Platform.OS + '-app', platform: Platform.OS });
        return;
      }
      if (Platform.OS === 'android' && FCM) {
        const t = await Notifications.getDevicePushTokenAsync();
        pushMsg({ token: String(t.data), kind: 'fcm', ua: 'android-app/' + NATIVE_BUILD, platform: 'android' });
        return;
      }
      pushMsg({ error: 'progetto EAS non configurato: manca extra.eas.projectId' });
    } catch (e: any) { pushMsg({ error: String(e?.message || e) }); }
  }, [pushMsg]);
  // Tocco su una notifica (Davide 27/12: niente attese). Ad app chiusa la pagina parte già sull'indirizzo della notifica;
  // se il tocco arriva mentre la pagina si sta caricando, l'indirizzo aspetta la fine del caricamento invece di perdersi.
  const [first] = useState(() => { try { const r = Notifications.getLastNotificationResponse(); return r && !isAction(r) ? r : null; } catch { return null; } });
  const [startUrl] = useState(() => { const h = hashOf(first ? dataOf(first).url : ''); return h ? APP_URL + '/' + h : APP_URL; });
  // solo nelle build di prova per l'emulatore (app.config.js): pesate verso il server finto, senza accesso né chiavi vere
  useEffect(() => { const u = (Constants.expoConfig?.extra as any)?.provaSync; if (u) Bg.enable('prova-starfit-chiave-finta', u, 'prova').catch(() => null); }, []);
  useEffect(() => { if (startUrl !== APP_URL) console.log('[notifica] avvio su ' + startUrl.split('#')[1].split('?')[0]); }, [startUrl]); // letto dalla prova su emulatore: solo il nome della sezione
  const loaded = useRef(false), waiting = useRef('');
  const goUrl = useCallback((url?: string) => {
    const h = hashOf(url);
    if (h && !loaded.current) { waiting.current = h; return; }
    if (h) web.current?.injectJavaScript(`location.hash=${JSON.stringify(h)};true;`);
  }, []);
  useEffect(() => {
    // i tasti dentro la notifica non aprono sezioni: con l'app davanti si salva da qui, altrimenti ci pensa notifazioni.ts in background
    const sub = Notifications.addNotificationResponseReceivedListener(r => {
      if (!isAction(r)) { if (!loaded.current && first && idOf(r) === idOf(first)) return; goUrl(dataOf(r).url); return; }
      if (AppState.currentState === 'active') answer(r).then(() => web.current?.injectJavaScript('window.REMIND&&window.REMIND.draw(true);true;'));
    });
    Notifications.getLastNotificationResponseAsync().then(r => { if (r && !isAction(r) && !(first && idOf(r) === idOf(first))) goUrl(dataOf(r).url); }).catch(() => {});
    try { Notifications.clearLastNotificationResponse(); } catch {} // già aperta: riaprendo l'app dall'icona non deve tornare lì
    return () => sub.remove();
  }, [goUrl, first]);
  const onLoadEnd = useCallback(() => { loaded.current = true; const h = waiting.current; waiting.current = ''; if (h) goUrl(h); }, [goUrl]);

  // Ponte generico: risposta alla pagina con l'id della richiesta.
  const reply = useCallback((id: any, res: object) => {
    web.current?.injectJavaScript(`window.__nativeReply&&window.__nativeReply(${JSON.stringify({ ...res, id })});true;`);
  }, []);
  const bridge = useCallback(async (m: any) => {
    try {
      if (m.t === 'share-file') { await shareFile(m.data, m.name, m.mime, m.text); return reply(m.id, { ok: true }); }
      if (m.t === 'share-text') { await shareText(m.text, m.url); return reply(m.id, { ok: true }); }
      // immagini condivise verso Meridian da un'altra app (report della bilancia): la pagina le chiede quando è pronta
      if (m.t === 'share-take') return reply(m.id, { ok: true, images: Sharex ? await Sharex.take() : [] });
      // pesate in automatico ad app chiusa (build 17): la pagina passa la chiave di questo telefono
      if (m.t === 'hc-bg-on') return reply(m.id, await Bg.enable(String(m.key || ''), String(m.sb || ''), String(m.anon || '')));
      if (m.t === 'hc-bg-off') return reply(m.id, await Bg.disable());
      if (m.t === 'hc-bg-status') return reply(m.id, await Bg.status());
      // impostazioni dell'app (Batteria → Senza restrizioni) perché Android non fermi i controlli ad app chiusa
      if (m.t === 'hc-bg-battery') { await Linking.openSettings(); return reply(m.id, { ok: true }); }
      if (m.t === 'cal-read') return reply(m.id, { ok: true, ...(await readEvents(!!m.ask, m.days || 60, m.back || 7)) });
      if (m.t === 'cal-push') return reply(m.id, { ok: true, ...(await pushEvents(m.events || [])) });
      if (m.t === 'cal-save') return reply(m.id, { ok: true, ...(await saveEvent(m.ev || {})) });
      if (m.t === 'cal-sync') return reply(m.id, { ok: true, ...(await syncNow()) });
      if (m.t === 'cal-colors') return reply(m.id, { ok: true, ...(await eventColors(m.calId)) });
      if (m.t === 'cal-del') return reply(m.id, { ok: true, ...(await deleteEvent(m.evId, m.inst)) });
    } catch (err: any) { reply(m.id, { ok: false, error: String(err?.message || err) }); }
  }, [reply]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let m: any; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m?.id && /^(share-|cal-|hc-bg-)/.test(m?.t || '')) { bridge(m); return; }
    if (m?.t === 'health-connect') sync(true);
    if (m?.t === 'health-sync') sync(false);
    if (m?.t === 'stt-start') sttStart(m.lang);
    if (m?.t === 'stt-stop') { try { ExpoSpeechRecognitionModule.stop(); } catch {} }
    if (m?.t === 'stt-abort') { try { ExpoSpeechRecognitionModule.abort(); } catch {} }
    if (m?.t === 'vx-start' && Voicex) vxStart(m.name);
    if (m?.t === 'vx-say' && Voicex) Voicex.say(String(m.text || ''));
    if (m?.t === 'vx-hush' && Voicex) Voicex.hush();
    if (m?.t === 'vx-stop' && Voicex) Voicex.stop();
    if (m?.t === 'vx-status' && Voicex) Voicex.status(String(m.text || ''));
    if (m?.t === 'push-on') pushOn();
    if (m?.t === 'push-off') { Notifications.setBadgeCountAsync(0).catch(() => {}); }
    if (m?.t === 'badge') { Notifications.setBadgeCountAsync(Number(m.n) || 0).catch(() => {}); if (!m.n) Notifications.dismissAllNotificationsAsync().catch(() => {}); }
  }, [sync, sttStart, pushOn, bridge, vxStart]);

  // Tasto indietro di Android: torna indietro dentro l'app (finestre, schede, sezioni). Non chiude mai l'app.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      web.current?.injectJavaScript(`(window.__nativeBack?window.__nativeBack():history.back());true;`);
      return true;
    });
    return () => sub.remove();
  }, []);

  // Condivisione ricevuta con l'app già aperta: avvisa la pagina, che chiede le immagini con share-take.
  useEffect(() => {
    if (!Sharex) return;
    const sub = Sharex.addListener('onShare', () => { web.current?.injectJavaScript(`window.__nativeShared&&window.__nativeShared();true;`); });
    return () => sub.remove();
  }, []);

  // Quando l'app torna in primo piano la pagina chiede un nuovo sync.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') send({ t: 'resume' }); });
    return () => sub.remove();
  }, [send]);

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(ins.top, Platform.OS === 'android' ? 24 : 20) }]}>
      <StatusBar style="light" />
      <WV
        ref={web}
        source={{ uri: startUrl }}
        onLoadEnd={onLoadEnd}
        onMessage={onMessage}
        injectedJavaScriptBeforeContentLoaded={`window.__NATIVE_APP=${JSON.stringify({ os: Platform.OS, source, build: NATIVE_BUILD, safe: true, stt: true, push: true, pushExpo: !!PROJECT_ID, share: true, cal: true, calEdit: true, calColor: true, calSync: true, voice: !!Voicex, scale: !!Sharex, hcbg: Platform.OS === 'android', hcbat: Platform.OS === 'android', hchb: Platform.OS === 'android' })};true;`}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        domStorageEnabled
        mediaCapturePermissionGrantType="grant"
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(req: { url: string }) => {
          // Il login OAuth (Oura, Whoop, Withings) resta dentro l'app; i link esterni si aprono nel browser.
          const h = req.url.replace(/^https?:\/\//, '').split('/')[0];
          const oauth = /ouraring\.com|whoop\.com|withings\.(com|net)/.test(h);
          if (HOSTS.includes(h) || oauth || req.url.startsWith('about:')) return true;
          Linking.openURL(req.url); return false;
        }}
        style={styles.web}
      />
      {ins.bottom > 0 && <View style={{ height: ins.bottom, backgroundColor: '#ffffff' }} />}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { flex: 1, backgroundColor: '#0b0d12' }, web: { flex: 1, backgroundColor: '#ffffff' } });
