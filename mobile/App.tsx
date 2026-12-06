// App per telefono di Davide Coach: mostra l'app web e le passa i dati salute del telefono.
import { useRef, useCallback, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, Linking, AppState, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { connect, read, source } from './health';

// I tipi di react-native-webview 14 non combaciano ancora con React 19.3: solo tipi, il runtime va.
const WV: any = WebView;
const APP_URL = 'https://app-salute-davide.vercel.app';
const HOSTS = ['app-salute-davide.vercel.app'];
// Aumentare di 1 a ogni modifica della parte nativa: la pagina web confronta questo numero con /app-version.json e propone l'aggiornamento.
const NATIVE_BUILD = 2;

export default function App() {
  const web = useRef<WebView>(null);
  const send = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__nativeHealth&&window.__nativeHealth(${JSON.stringify(msg)});true;`);
  }, []);

  const sync = useCallback(async (ask: boolean) => {
    try {
      if (ask) { const err = await connect(); if (err) { send({ t: 'error', msg: err }); return; } }
      const days = await read();
      send({ t: 'days', source, days, ask });
    } catch (e: any) {
      send({ t: 'error', msg: `${source}: ${e?.message || e}` });
    }
  }, [send]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let m: any; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m?.t === 'health-connect') sync(true);
    if (m?.t === 'health-sync') sync(false);
  }, [sync]);

  // Quando l'app torna in primo piano la pagina chiede un nuovo sync.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') send({ t: 'resume' }); });
    return () => sub.remove();
  }, [send]);

  return (
    <View style={styles.wrap}>
      <StatusBar style="light" />
      <WV
        ref={web}
        source={{ uri: APP_URL }}
        onMessage={onMessage}
        injectedJavaScriptBeforeContentLoaded={`window.__NATIVE_APP=${JSON.stringify({ os: Platform.OS, source, build: NATIVE_BUILD })};true;`}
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
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { flex: 1, backgroundColor: '#0b0d12', paddingTop: Platform.OS === 'android' ? 28 : 48 }, web: { flex: 1, backgroundColor: '#ffffff' } });
