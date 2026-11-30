import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as SplashScreen from 'expo-splash-screen';
import * as Haptics from 'expo-haptics';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';

SplashScreen.preventAutoHideAsync().catch(() => {});

// The game is served live from Netlify or Replit, so story and app updates reach phones without
// an App Store resubmission. Change gameUrl in app.json to point at your deployed game.
const GAME_URL = Constants.expoConfig?.extra?.gameUrl || 'https://audio-odessy.netlify.app';
const GAME_HOST = GAME_URL.replace(/^https?:\/\//, '').split('/')[0];

// Lets the web game ask for native touches: window.AUDIO_ODESSY_NATIVE?.haptic('light')
const BRIDGE = `
  window.AUDIO_ODESSY_NATIVE = { platform: 'native', haptic: function (k) { window.ReactNativeWebView.postMessage('haptic:' + (k || 'light')); } };
  true;
`;

const INK = '#1c0f08';
const GOLD = '#e8c36a';
const LEATHER = '#4a1612';

function Game() {
  const web = useRef(null);
  const [online, setOnline] = useState(true);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false)), []);

  const reload = useCallback(() => { setFailed(false); setLoading(true); web.current?.reload(); }, []);

  const onMessage = useCallback((e) => {
    const m = String(e.nativeEvent.data || '');
    if (!m.startsWith('haptic:')) return;
    const k = m.slice(7);
    if (k === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (k === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else Haptics.impactAsync(k === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : k === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // Keep the game inside the app; open anything else in Safari.
  const onNav = useCallback((req) => {
    if (!/^https?:/.test(req.url) || req.url.includes(GAME_HOST)) return true;
    Linking.openURL(req.url);
    return false;
  }, []);

  if (!online || failed) {
    return (
      <View style={s.center}>
        <Text style={s.big}>✦</Text>
        <Text style={s.title}>{online ? "Can't reach the library" : "You're offline"}</Text>
        <Text style={s.sub}>Your story is saved. Check your connection and try again.</Text>
        <Pressable style={s.btn} onPress={reload}><Text style={s.btnT}>Try again</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={web}
        source={{ uri: GAME_URL }}
        style={{ flex: 1, backgroundColor: INK }}
        injectedJavaScriptBeforeContentLoaded={BRIDGE}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={onNav}
        onLoadEnd={() => { setLoading(false); SplashScreen.hideAsync().catch(() => {}); }}
        onError={() => { setFailed(true); SplashScreen.hideAsync().catch(() => {}); }}
        onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setFailed(true); }}
        onContentProcessDidTerminate={reload}
        domStorageEnabled
        javaScriptEnabled
        sharedCookiesEnabled
        allowsBackForwardNavigationGestures={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        hideKeyboardAccessoryView
        keyboardDisplayRequiresUserAction={false}
        decelerationRate="normal"
      />
      {loading && <View style={s.loader}><ActivityIndicator size="large" color={GOLD} /></View>}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: INK }} edges={['top', 'left', 'right']}>
        <Game />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: INK },
  big: { fontSize: 56, color: GOLD, marginBottom: 12 },
  title: { color: '#f3e6c8', fontSize: 22, fontWeight: '700', marginBottom: 8 },
  sub: { color: '#cdb98f', fontSize: 15, textAlign: 'center', marginBottom: 24 },
  btn: { backgroundColor: LEATHER, borderColor: GOLD, borderWidth: 1, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  btnT: { color: GOLD, fontSize: 17, fontWeight: '700' },
  loader: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: INK },
});
