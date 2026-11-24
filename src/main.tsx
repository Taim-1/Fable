import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '@/app/App';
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
