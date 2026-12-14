// Service worker del panel: solo lo hace instalable. No guarda nada en caché,
// así el panel siempre carga la versión publicada y los datos en vivo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
