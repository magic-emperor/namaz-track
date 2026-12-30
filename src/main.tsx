import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { isNativeAndroid } from './lib/nativeBridge';
import './index.css';
import App from './App';

// MainActivity.java already pads android.R.id.content below status bar + cutout on Android 15/16+,
// so zero --safe-top inside WebView to avoid double top spacing!
if (isNativeAndroid()) {
  document.documentElement.classList.add('native-android');
}

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
