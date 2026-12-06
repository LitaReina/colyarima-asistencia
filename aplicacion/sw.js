/* Service worker: guarda la aplicación en el equipo para abrirla sin internet.
   Las llamadas a la API nunca se guardan en caché; si no hay red, la aplicación
   usa su cola de registros pendientes. */
const VERSION = 'colyarima-v13';
const BASICOS = [
  './', 'index.html', 'proyecto.html', 'como-funciona.html', 'herramientas.html', 'video.html', 'equipo.html', 'metodologia.html', 'js/kanban.js',
  'css/estilos.css', 'js/sitio.js', 'img/escudo.png', 'manifest.webmanifest',
  'app/index.html', 'app/porteria.html', 'app/acudiente.html', 'app/coordinacion.html', 'app/docente.html', 'app/secretaria.html', 'app/reportes.html',
  'app/expediente.html', 'app/seguimiento.html', 'app/tablero.html', 'app/documento.html', 'app/calendario.html', 'app/academico.html', 'app/novedades.html', 'app/salidas.html', 'app/carnets.html',
  'app/js/config.js', 'app/js/datos-demo.js', 'app/js/almacen.js', 'app/js/comun.js',
  'app/js/porteria.js', 'app/js/acudiente.js', 'app/js/coordinacion.js', 'app/js/docente.js', 'app/js/secretaria.js', 'app/js/reportes.js',
  'app/js/calendario.js', 'app/js/demo/base.js', 'app/js/demo/sesion.js', 'app/js/demo/porteria.js', 'app/js/demo/coordinacion.js', 'app/js/demo/reportes.js', 'app/js/demo/secretaria.js', 'app/js/demo/acudiente.js', 'app/js/demo/docente.js', 'app/js/demo/ruta.js', 'app/js/demo/calendario.js', 'app/js/demo/academico.js', 'app/js/demo/novedades.js', 'app/js/demo/vigilancia.js', 'app/js/demo/salidas.js', 'app/js/calendario-admin.js', 'app/js/academico.js', 'app/js/novedades.js', 'app/js/salidas.js', 'app/js/porteria-extra.js', 'app/js/docente-operacion.js', 'app/js/demo/carnets.js', 'app/js/demo/activacion.js', 'app/js/carnets.js', 'vendor/jsbarcode/JsBarcode.all.min.js', 'vendor/jszip/jszip.min.js', 'app/js/expediente.js', 'app/js/seguimiento.js', 'app/js/tablero.js', 'app/js/documento.js', 'app/js/docente-seguimiento.js', 'vendor/sheetjs/xlsx.full.min.js',
  'vendor/bootstrap/bootstrap.min.css', 'vendor/bootstrap/bootstrap.bundle.min.js', 'vendor/icons/bootstrap-icons.min.css',
  'vendor/icons/fonts/bootstrap-icons.woff2', 'vendor/fuentes/fuentes.css'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.includes('/servidor/api/')) return;
  // Primero la red (para ver siempre la última versión); si falla, la copia guardada.
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
