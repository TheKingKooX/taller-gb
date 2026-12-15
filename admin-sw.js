// Service worker de la tienda y del panel: solo los hace instalables. No guarda nada
// en caché, así siempre cargan la versión publicada y los datos en vivo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
