import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '@/app/App';
import { AppErrorBoundary } from '@/app/components/AppErrorBoundary';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/styles/forms.css';
import '@/styles/session.css';

if ('serviceWorker' in navigator) {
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