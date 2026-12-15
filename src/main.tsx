import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '@/app/App';
import { Capacitor } from '@capacitor/core';
import { AppErrorBoundary } from '@/app/components/AppErrorBoundary';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/styles/forms.css';
import '@/styles/session.css';
import '@/styles/privacy.css';
import '@/styles/game-art.css';
import '@/styles/home.css';
import '@/styles/fable-universe.css';
import '@/styles/home-reference.css';

// Native Android ships every asset inside the APK; only the installable web app uses Cache Storage.
if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('FABLE root element was not found.');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);