// Guarda los archivos de la app para que abra sin internet
// IMPORTANTE: cada vez que cambies un archivo, sube este número (v10, v11...)
const NOMBRE_CACHE = 'cotizador-v14';
const ARCHIVOS = [
  './', 'index.html', 'estilos.css', 'app.js', 'manifest.json',
  'icono.svg', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png'
];
// Librería del PDF: se guarda desde la instalación para usarla sin internet
const LIBRERIA_PDF = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(NOMBRE_CACHE).then(async cache => {
      // 'reload' evita que se guarde una copia vieja del navegador
      await cache.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })));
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

// Con internet pide siempre la versión más nueva de tus archivos;
// sin internet usa la copia guardada
self.addEventListener('fetch', evento => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;

  const esMia = new URL(peticion.url).origin === self.location.origin;

  const deInternet = () =>
    fetch(peticion, esMia ? { cache: 'no-cache' } : undefined).then(respuesta => {
      // No se guardan errores (por ejemplo, un 404)
      if (respuesta.ok || respuesta.type === 'opaque') {
        const copia = respuesta.clone();
        caches.open(NOMBRE_CACHE).then(cache => cache.put(peticion, copia));
      }
      return respuesta;
    });

  evento.respondWith(
    esMia
      ? deInternet().catch(() => caches.match(peticion))
      : caches.match(peticion).then(guardado => guardado || deInternet())
  );
});