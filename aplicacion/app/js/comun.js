/* Funciones compartidas por las pantallas de la aplicación. */
(function () {
  'use strict';

  const NOMBRES_ROL = { porteria: 'Portería', acudiente: 'Acudiente', coordinacion: 'Coordinación', docente: 'Docente', secretaria: 'Secretaría académica', orientacion: 'Orientación escolar' };
  const INICIO_ROL = { porteria: 'porteria.html', acudiente: 'acudiente.html', coordinacion: 'coordinacion.html', docente: 'docente.html', secretaria: 'secretaria.html', orientacion: 'seguimiento.html' };
  const TIPOS = { sin_carnet: 'Sin carnet', tarde: 'Llegada tarde', uniforme: 'Uniforme', otra: 'Otra novedad' };
  const MOTIVOS = { enfermedad: 'Enfermedad', cita_medica: 'Cita médica', calamidad: 'Calamidad familiar', viaje_tramite: 'Viaje o trámite familiar', otro: 'Otro' };

  function esc(t) {
    return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function iniciales(nombres, apellidos) {
    return ((nombres || '').trim()[0] || '') + ((apellidos || '').trim()[0] || '');
  }

  const COLORES = ['#0b5fa5', '#23784a', '#a86400', '#6a4c93', '#b8352a', '#1d7a8c', '#7a5c2e'];
  function colorAvatar(id) { return COLORES[Number(id) % COLORES.length]; }

  function textoNovedad(n) {
    const tipo = n.novedad_tipo || n.tipo;
    let t = TIPOS[tipo] || 'Novedad';
    if (tipo === 'uniforme' && n.detalle) t += ` (${n.detalle === 'incorrecto' ? 'uniforme incorrecto' : n.detalle})`;
    return t;
  }

  function fechaLarga(iso) {
    const d = new Date(iso.length <= 10 ? iso + 'T12:00' : iso.replace(' ', 'T'));
    return d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function aviso(mensaje, tipo) {
    let cont = document.getElementById('contenedor-avisos');
    if (!cont) {
      cont = document.createElement('div');
      cont.id = 'contenedor-avisos';
      cont.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      cont.setAttribute('aria-live', 'polite');
      document.body.appendChild(cont);
    }
    const clases = { ok: 'text-bg-success', error: 'text-bg-danger', info: 'text-bg-primary', aviso: 'text-bg-warning' };
    const el = document.createElement('div');
    el.className = `toast align-items-center border-0 ${clases[tipo || 'ok']}`;
    el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    el.innerHTML = `<div class="d-flex"><div class="toast-body fw-semibold">${esc(mensaje)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>`;
    cont.appendChild(el);
    const t = new bootstrap.Toast(el, { delay: tipo === 'error' ? 6000 : 3500 });
    t.show();
    el.addEventListener('hidden.bs.toast', () => el.remove());
  }

  /** Verifica la sesión y el rol; si no corresponde, vuelve al inicio de la aplicación. */
  async function exigirRol(...roles) {
    const r = await Almacen.llamar('sesion');
    const u = r.usuario;
    if (!u || (roles.length && !roles.includes(u.rol))) { location.href = 'index.html'; throw new Error('sin sesión'); }
    document.querySelectorAll('[data-usuario]').forEach(el => { el.textContent = u.nombre; });
    document.querySelectorAll('[data-rol]').forEach(el => { el.textContent = NOMBRES_ROL[u.rol]; });
    document.querySelectorAll('[data-inicio]').forEach(el => { el.href = INICIO_ROL[u.rol] || 'index.html'; });
    if (['docente', 'orientacion', 'coordinacion', 'secretaria'].includes(u.rol)) campana().catch(() => {});
    return u;
  }

  // ---------- Notificaciones del personal (campana en la barra superior) ----------
  async function campana() {
    const barra = document.querySelector('.barra-app .d-flex'); if (!barra || document.getElementById('btn-campana')) return;
    const r = await Almacen.llamar('mis_notificaciones');
    const btn = document.createElement('button');
    btn.id = 'btn-campana'; btn.type = 'button'; btn.className = 'btn btn-sm btn-outline-light position-relative';
    btn.setAttribute('aria-label', `Notificaciones: ${r.sin_leer} sin leer`);
    btn.innerHTML = `<i class="bi bi-bell"></i>${r.sin_leer ? `<span class="position-absolute top-0 start-100 translate-middle badge rounded-pill text-bg-danger">${r.sin_leer}</span>` : ''}`;
    barra.prepend(btn);
    const panel = document.createElement('div');
    panel.className = 'offcanvas offcanvas-end'; panel.tabIndex = -1; panel.id = 'panel-notificaciones'; panel.setAttribute('aria-labelledby', 't-notif');
    panel.innerHTML = `<div class="offcanvas-header"><h2 class="offcanvas-title h5" id="t-notif"><i class="bi bi-bell"></i> Notificaciones</h2>
      <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar"></button></div>
      <div class="offcanvas-body pt-0">${r.notificaciones.length ? r.notificaciones.map(n => `<a class="notif ${n.leido ? '' : 'nueva'}" href="${n.estudiante ? 'expediente.html?id=' + n.estudiante.id : '#'}">
        <span class="small text-secondary">${esc(fechaLarga(n.creado_en))} · ${esc(n.creado_en.slice(11, 16))}</span><span>${esc(n.texto)}</span></a>`).join('') : '<p class="text-secondary">No tiene notificaciones.</p>'}</div>`;
    document.body.appendChild(panel);
    const oc = new bootstrap.Offcanvas(panel);
    btn.addEventListener('click', () => { oc.show(); Almacen.llamar('leer_notificaciones', {}).then(() => { const b = btn.querySelector('.badge'); if (b) b.remove(); }).catch(() => {}); });
  }

  /** Lee un archivo elegido por el usuario. Las imágenes se reducen para no llenar el almacenamiento. */
  function leerArchivo(file, maxLado) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('Elija un archivo.'));
      const lector = new FileReader();
      lector.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      if (!/^image\//.test(file.type)) {
        if (file.size > 1200000) return resolve({ nombre: file.name, data: null, tipo: file.type });
        lector.onload = () => resolve({ nombre: file.name, data: lector.result, tipo: file.type });
        return lector.readAsDataURL(file);
      }
      lector.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, (maxLado || 1400) / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve({ nombre: file.name.replace(/\.[^.]+$/, '') + '.jpg', data: c.toDataURL('image/jpeg', 0.72), tipo: 'image/jpeg' });
        };
        img.onerror = () => reject(new Error('La imagen no es válida.'));
        img.src = lector.result;
      };
      lector.readAsDataURL(file);
    });
  }

  async function salir() {
    await Almacen.llamar('logout', {}, { metodo: 'POST' }).catch(() => {});
    location.href = 'index.html';
  }

  function errorAmigable(e) {
    aviso(e && e.message ? e.message : 'Ocurrió un error inesperado.', 'error');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-salir]').forEach(b => b.addEventListener('click', salir));
    document.querySelectorAll('[data-reiniciar-demo]').forEach(b => b.addEventListener('click', () => {
      Almacen.reiniciarDemo();
      aviso('La demostración volvió a sus datos iniciales.', 'info');
      setTimeout(() => location.reload(), 700);
    }));
    // Barra de demostración solo en modo demo.
    document.querySelectorAll('.barra-demo').forEach(b => { b.hidden = Almacen.modo !== 'demo'; });
    // Estado de conexión y registros pendientes (modo servidor).
    const indicador = document.getElementById('estado-conexion');
    const pintar = () => {
      if (!indicador) return;
      const p = Almacen.pendientes();
      if (!navigator.onLine) { indicador.className = 'estado aviso'; indicador.innerHTML = `<i class="bi bi-wifi-off"></i> Sin conexión${p ? ` · ${p} por enviar` : ''}`; }
      else if (p) { indicador.className = 'estado info'; indicador.innerHTML = `<i class="bi bi-arrow-repeat"></i> Enviando ${p} registro(s)`; }
      else { indicador.className = 'estado ok'; indicador.innerHTML = '<i class="bi bi-wifi"></i> En línea'; }
    };
    window.addEventListener('online', pintar); window.addEventListener('offline', pintar);
    document.addEventListener('colyarima:pendientes', pintar);
    document.addEventListener('colyarima:rechazados', e => aviso(`${e.detail.length} registro(s) no se pudieron guardar: ${e.detail[0].error}`, 'error'));
    pintar();
  });

  // La aplicación queda guardada en el equipo para abrir sin internet.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
  }

  window.App = { esc, iniciales, colorAvatar, textoNovedad, fechaLarga, aviso, exigirRol, errorAmigable, leerArchivo, TIPOS, MOTIVOS, NOMBRES_ROL, INICIO_ROL };
})();
