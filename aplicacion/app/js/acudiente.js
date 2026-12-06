/* Pantalla del acudiente: avisos, acuse de enterado, descargos y excusas. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, textoNovedad, aviso, errorAmigable, MOTIVOS } = App;
  const $ = id => document.getElementById(id);
  let usuario, misEstudiantes = [], filtro = null, todosAvisos = [];

  // Selector de familia, solo en la demostración.
  const sel = $('familia-demo');
  if (Almacen.modo === 'demo') {
    // Todas las familias de la demostración, con el nombre de sus hijos.
    const D = Almacen.datosDemo;
    sel.innerHTML = D.acudientes.map(a => {
      const hijos = D.relaciones.filter(r => r.acudiente_id === a.id).map(r => D.estudiantes.find(x => x.id === r.estudiante_id)).filter(Boolean);
      return `<option value="${App.esc(a.usuario)}">${App.esc(a.nombre)} (${App.esc(hijos.map(h => h.nombres.split(' ')[0] + ', ' + D.grupos.find(g => g.id === h.grupo_id).nombre).join('; '))})</option>`;
    }).join('');
    try { const s = JSON.parse(sessionStorage.getItem('colyarima_sesion')); if (s) sel.value = s.usuario; } catch (e) { /* nada */ }
    sel.addEventListener('change', async () => { await Almacen.llamar('login', { usuario: sel.value }); location.reload(); });
  }

  try { usuario = await App.exigirRol('acudiente'); } catch (e) { return; }

  const ICONOS = { anotacion: ['bi-exclamation-circle-fill', 'aviso', 'Anotación'], inasistencia: ['bi-x-circle-fill', 'alerta', 'Inasistencia'], excusa: ['bi-file-earmark-check-fill', 'ok', 'Excusa'], salida: ['bi-door-open-fill', 'info', 'Salida anticipada'], general: ['bi-megaphone-fill', 'info', 'Aviso'], ruta: ['bi-telephone-inbound-fill', 'alerta', 'Seguimiento de asistencia'], recordatorio: ['bi-alarm-fill', 'alerta', 'Recordatorio de excusa'], citacion: ['bi-envelope-paper-fill', 'alerta', 'Citación'], aseo: ['bi-bucket-fill', 'info', 'Turno de aseo'], comunicado: ['bi-megaphone-fill', 'info', 'Comunicado'], horario: ['bi-clock-history', 'info', 'Cambio de horario'], permiso: ['bi-patch-check-fill', 'ok', 'Permiso'] };
  const CLASE_ITEM = { aviso: '', alerta: 'alerta', ok: 'ok', info: 'info' };

  async function cargarEstudiantes() {
    const r = await Almacen.llamar('mis_estudiantes');
    misEstudiantes = r.estudiantes;
    // Aseo, permisos y cambios de horario de cada hijo (si el módulo está disponible).
    const extra = await Almacen.llamar('familia_extra').catch(() => ({ hijos: [] }));
    const de = id => extra.hijos.find(h => h.id === id) || { aseo: [], permisos: [], cambios: [] };
    $('mis-estudiantes').innerHTML = misEstudiantes.map(e => { const x = de(e.id); return `<div class="panel py-2 px-3">
      <div class="d-flex align-items-center gap-2">${e.foto ? `<img class="avatar chico" src="${e.foto}" alt="">` : `<span class="avatar chico" style="background:${colorAvatar(e.id)}">${esc(iniciales(e.nombres, e.apellidos))}</span>`}
      <span><strong>${esc(e.nombres)} ${esc(e.apellidos)}</strong><br><small class="text-secondary">Grado ${esc(e.grupo)} · Sede ${esc(e.sede)}</small></span></div>
      ${x.aseo.length || x.permisos.length || x.cambios.length ? `<div class="small mt-2 d-flex flex-column gap-1">
        ${x.cambios.map(c => `<span class="estado info text-wrap"><i class="bi bi-clock-history"></i> ${esc(c.texto)}</span>`).join('')}
        ${x.aseo.length ? `<span><i class="bi bi-bucket"></i> Aseo: ${esc(x.aseo.join(' y ').toLowerCase())}</span>` : ''}
        ${x.permisos.map(p => `<span><i class="bi bi-patch-check text-success"></i> Permiso de ${esc(p.tipo_nombre.toLowerCase())} hasta el ${esc(p.hasta)}</span>`).join('')}</div>` : ''}</div>`; }).join('');
    $('ex-estudiante').innerHTML = misEstudiantes.map(e => `<option value="${e.id}">${esc(e.nombres)} ${esc(e.apellidos)} (${esc(e.grupo)})</option>`).join('');
  }

  // Con varios hijos, botones para ver los avisos y excusas de uno solo.
  function pintarFiltro() {
    const caja = $('filtro-hijos');
    if (misEstudiantes.length < 2) { caja.hidden = true; return; }
    caja.hidden = false;
    const pendientes = id => todosAvisos.filter(a => !a.leido_en && (id === null || a.estudiante_id === id)).length;
    const boton = (id, texto) => {
      const n = pendientes(id);
      const activo = filtro === id;
      return `<button type="button" class="btn btn-sm ${activo ? 'btn-primary' : 'btn-outline-primary'}" data-filtro="${id === null ? '' : id}" aria-pressed="${activo}">
        ${esc(texto)}${n ? ` <span class="badge ${activo ? 'text-bg-light' : 'text-bg-danger'}">${n}</span>` : ''}</button>`;
    };
    caja.innerHTML = boton(null, 'Todos') + misEstudiantes.map(e => boton(e.id, e.nombres.split(' ')[0])).join('');
    caja.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', async () => {
      filtro = b.dataset.filtro === '' ? null : Number(b.dataset.filtro);
      if (filtro !== null) $('ex-estudiante').value = filtro;
      await cargarAvisos(); await cargarExcusas();
    }));
  }

  const nombreDe = id => { const e = misEstudiantes.find(x => x.id === id); return e ? e.nombres : ''; };

  async function cargarAvisos() {
    const todo = await Almacen.llamar('avisos');
    todosAvisos = todo.avisos;
    const sinLeer = todosAvisos.filter(a => !a.leido_en).length;
    $('sin-leer').hidden = !sinLeer; $('sin-leer').textContent = sinLeer;
    pintarFiltro();
    const r = { avisos: todosAvisos.filter(a => filtro === null || a.estudiante_id === filtro) };
    if (!r.avisos.length) { $('lista-avisos').innerHTML = `<div class="panel text-secondary">${filtro === null ? 'No tiene avisos por ahora.' : 'No hay avisos de ' + esc(nombreDe(filtro)) + '.'}</div>`; return; }
    const tarjeta = a => {
      const [icono, color, titulo] = ICONOS[a.tipo] || ICONOS.general;
      let detalle = '';
      if (a.tipo === 'anotacion' && a.novedad_tipo) {
        detalle = `<div class="mt-2 small"><strong>${esc(textoNovedad(a))}</strong> a las ${esc(a.hora)}${a.observacion ? `<br>"${esc(a.observacion)}"` : ''}
          ${a.estado_novedad === 'anulada' ? '<br><span class="estado gris mt-1">Anulada por coordinación</span>' : ''}</div>`;
      }
      if (a.tipo === 'excusa' && a.comentario) detalle = `<div class="mt-2 small">Comentario: "${esc(a.comentario)}"</div>`;
      if (a.tipo === 'inasistencia' || a.tipo === 'recordatorio') detalle = `<button class="btn btn-sm btn-outline-primary mt-2" data-ir-excusa="${a.estudiante_id}"><i class="bi bi-file-earmark-medical"></i> Enviar excusa</button>`;
      const enterado = a.leido_en
        ? `<span class="estado ok"><i class="bi bi-check2-all"></i> Enterado</span>`
        : `<div class="mt-2">
             ${a.tipo === 'anotacion' ? `<details class="mb-2"><summary class="small">Presentar descargos (opcional)</summary>
               <label class="visually-hidden" for="desc-${a.id}">Descargos</label>
               <textarea class="form-control form-control-sm mt-1" id="desc-${a.id}" rows="2" maxlength="800" placeholder="Escriba su versión o la del estudiante."></textarea></details>` : ''}
             <button class="btn btn-sm btn-success" data-enterado="${a.id}"><i class="bi bi-check2"></i> Marcar como enterado</button></div>`;
      return `<article class="aviso-item ${CLASE_ITEM[color]}">
        <div class="d-flex justify-content-between gap-2 flex-wrap">
          <span class="estado ${color}"><i class="bi ${icono}"></i> ${titulo}</span>
          <small class="text-secondary">${esc(App.fechaLarga(a.creado_en))} · ${esc(a.creado_en.slice(11, 16))}</small></div>
        <p class="mb-0 mt-2"><strong>${esc(nombreDe(a.estudiante_id))}:</strong> ${esc(a.texto)}</p>
        ${detalle}
        <div class="mt-2">${enterado}</div></article>`;
    };

    // Urgentes sin atender arriba; lo demás, en un resumen silencioso por día.
    const urgente = a => (a.prioridad || 'urgente') === 'urgente';
    const pendientes = r.avisos.filter(a => urgente(a) && !a.leido_en);
    const resto = r.avisos.filter(a => !(urgente(a) && !a.leido_en));
    const porDia = {}; resto.forEach(a => { const f = a.creado_en.slice(0, 10); (porDia[f] = porDia[f] || []).push(a); });
    const dias = Object.keys(porDia).sort().reverse();
    $('lista-avisos').innerHTML = (pendientes.length ? `<h2 class="h6 text-danger"><i class="bi bi-bell-fill"></i> Urgentes (${pendientes.length})</h2>${pendientes.map(tarjeta).join('')}`
      : '<div class="destacado verde small mt-0"><i class="bi bi-check2-circle"></i> No tiene avisos urgentes pendientes.</div>')
      + (dias.length ? `<h2 class="h6 mt-4 text-secondary"><i class="bi bi-journal-text"></i> Resumen de cada jornada</h2>
        <p class="small text-secondary">Lo que no es urgente llega aquí sin sonar, en un solo resumen al final del día.</p>` : '')
      + dias.slice(0, 15).map((f, i) => {
        const lista = porDia[f]; const nuevos = lista.filter(a => !a.leido_en).length;
        return `<details class="panel mb-2 p-2" ${i === 0 ? 'open' : ''}><summary class="fw-semibold">${esc(App.fechaLarga(f))} · ${lista.length} aviso(s)${nuevos ? ` <span class="badge text-bg-primary">${nuevos} sin leer</span>` : ''}</summary>
          <div class="mt-2">${lista.map(tarjeta).join('')}</div></details>`;
      }).join('');
    $('lista-avisos').querySelectorAll('[data-enterado]').forEach(b => b.addEventListener('click', async () => {
      const id = Number(b.dataset.enterado);
      const t = document.getElementById('desc-' + id);
      try {
        await Almacen.llamar('enterado', { aviso_id: id, descargos: t ? t.value.trim() : '' });
        aviso(t && t.value.trim() ? 'Quedó registrado que está enterado y sus descargos.' : 'Quedó registrado que está enterado.', 'ok');
        await cargarAvisos();
      } catch (e) { errorAmigable(e); }
    }));
    $('lista-avisos').querySelectorAll('[data-ir-excusa]').forEach(b => b.addEventListener('click', () => {
      $('ex-estudiante').value = b.dataset.irExcusa;
      bootstrap.Tab.getOrCreateInstance(document.querySelector('[data-bs-target="#p-excusa"]')).show();
    }));
  }

  async function cargarExcusas() {
        const r = await Almacen.llamar('mis_excusas');
    const ESTADOS = { pendiente: ['aviso', 'En revisión'], aprobada: ['ok', 'Aprobada'], rechazada: ['alerta', 'No aprobada'], no_tramitada: ['gris', 'No tramitada'] };
    $('lista-excusas').innerHTML = r.excusas.filter(x => filtro === null || x.estudiante_id === filtro).map(x => {
      const [c, t] = ESTADOS[x.estado];
      return `<article class="aviso-item ${c === 'ok' ? 'ok' : c === 'alerta' ? 'alerta' : ''}">
        <div class="d-flex justify-content-between"><strong>${esc(x.nombres)}</strong><span class="estado ${c}">${t}</span></div>
        <div class="small mt-1">${esc(MOTIVOS[x.motivo])} · ${esc(x.desde)}${x.hasta !== x.desde ? ' a ' + esc(x.hasta) : ''}</div>
        <div class="small text-secondary">${esc(x.descripcion)}</div>
        ${x.soporte ? `<div class="small mt-1"><i class="bi bi-paperclip"></i> ${esc(x.soporte)}</div>` : ''}
        ${x.comentario ? `<div class="small mt-1">Comentario: "${esc(x.comentario)}"</div>` : ''}</article>`;
    }).join('') || '<div class="panel text-secondary">No ha enviado excusas.</div>';
  }

  // Formulario de excusa
  $('ex-desde').value = $('ex-hasta').value = Almacen.hoy();
  $('ex-desde').max = $('ex-hasta').max = Almacen.hoy();
  $('ex-desde').addEventListener('change', () => { if ($('ex-hasta').value < $('ex-desde').value) $('ex-hasta').value = $('ex-desde').value; });
  $('form-excusa').addEventListener('submit', async ev => {
    ev.preventDefault();
    const archivo = $('ex-soporte').files[0];
    if (!$('ex-descripcion').value.trim()) { aviso('Escriba una explicación breve.', 'aviso'); $('ex-descripcion').focus(); return; }
    if (archivo && archivo.size > 5 * 1024 * 1024) { aviso('El soporte supera 5 MB. Tome una foto más liviana.', 'aviso'); return; }
    if (archivo && !/\.(jpe?g|pdf)$/i.test(archivo.name)) { aviso('El soporte debe ser una foto JPG o un PDF.', 'aviso'); return; }
    const campos = { estudiante_id: $('ex-estudiante').value, desde: $('ex-desde').value, hasta: $('ex-hasta').value, motivo: $('ex-motivo').value, descripcion: $('ex-descripcion').value.trim() };
    let datos = campos;
    if (Almacen.modo === 'servidor') { datos = new FormData(); Object.entries(campos).forEach(([k, v]) => datos.append(k, v)); if (archivo) datos.append('soporte', archivo); }
    else if (archivo) datos.soporteNombre = archivo.name;
    try {
      await Almacen.llamar('excusa', datos);
      aviso('Excusa enviada. Le avisaremos cuando sea revisada.', 'ok');
      $('form-excusa').reset(); $('ex-desde').value = $('ex-hasta').value = Almacen.hoy();
      await cargarExcusas();
      bootstrap.Tab.getOrCreateInstance(document.querySelector('[data-bs-target="#p-mis-excusas"]')).show();
    } catch (e) { errorAmigable(e); }
  });

  try { await cargarEstudiantes(); await cargarAvisos(); await cargarExcusas(); } catch (e) { errorAmigable(e); }
})();
