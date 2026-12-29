import { BridgeApp } from './ui/index.ts';

const app = document.getElementById('app');
if (app) {
  new BridgeApp(app);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
