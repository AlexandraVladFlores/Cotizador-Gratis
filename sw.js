// Guarda los archivos de la app para que abra sin internet
// IMPORTANTE: cada vez que cambies un archivo, sube este número (v8, v9...)
const NOMBRE_CACHE = 'cotizador-v8';
const ARCHIVOS = [
  './', 'index.html', 'estilos.css', 'app.js', 'manifest.json',
  'icono.svg', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png'
];
// Librería del PDF: se guarda desde la instalación para usarla sin internet
const LIBRERIA_PDF = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(NOMBRE_CACHE).then(async cache => {
      await cache.addAll(ARCHIVOS);
      // Si falla (sin internet), la app se instala de todos modos
      await fetch(LIBRERIA_PDF, { mode: 'no-cors' })
        .then(respuesta => cache.put(LIBRERIA_PDF, respuesta))
        .catch(() => {});
    })
  );
  self.skipWaiting();
});

// Borra versiones viejas del caché
self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys().then(nombres =>
      Promise.all(
        nombres
          .filter(n => n.startsWith('cotizador-') && n !== NOMBRE_CACHE)
          .map(n => caches.delete(n))
      )
    )
  );
  self.clients.claim();
});

// Primero busca en el caché; si no está, lo pide a internet y lo guarda
self.addEventListener('fetch', evento => {
  if (evento.request.method !== 'GET') return;

  evento.respondWith(
    caches.match(evento.request).then(guardado => {
      if (guardado) return guardado;
      return fetch(evento.request).then(respuesta => {
        // No se guardan errores (por ejemplo, un 404)
        if (respuesta.ok || respuesta.type === 'opaque') {
          const copia = respuesta.clone();
          caches.open(NOMBRE_CACHE).then(cache => cache.put(evento.request, copia));
        }
        return respuesta;
      });
    })
  );
});