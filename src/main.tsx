import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '@/app/App';
import '@fontsource-variable/inter/wght.css';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import '@/styles/global.css';
import { registerOfflineServiceWorker } from '@/services/pwa/register-service-worker';

registerOfflineServiceWorker();

const rootElement = document.getElementById('root');

if (rootElement === null) {
  throw new Error('FABLE could not find the application root element.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
