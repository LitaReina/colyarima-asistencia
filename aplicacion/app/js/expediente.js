/* Expediente del estudiante: ruta de deserción, riesgo, recorrido y registro de seguimientos. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  const id = Number(new URLSearchParams(location.search).get('id'));
  let u, X, filtro = 'todo', actaDestino = null;
  try { u = await App.exigirRol('docente', 'coordinacion', 'secretaria', 'orientacion'); } catch (e) { return; }

  const ICONO_SEG = { llamada: 'bi-telephone', citacion: 'bi-envelope-paper', reunion: 'bi-people', llamado_atencion: 'bi-exclamation-octagon', orientacion: 'bi-heart-pulse', acta_seguimiento: 'bi-clipboard-check' };
  const PARENT = s => s ? ` (${s})` : '';
  const fh = s => `${fechaLarga(s)} · ${s.slice(11, 16)}`;

  async function cargar() {
    X = await Almacen.llamar('expediente', { id });
    X.historial = (await Almacen.llamar('historial_estudiante', { id }).catch(() => ({ matriculas: [] }))).matriculas;
    pintar();
  }

  function pintar() {
    const e = X.estudiante, m = X.metricas, r = X.riesgo;
    document.title = `${e.nombres} ${e.apellidos} · Expediente`;
    $('cargando').hidden = true; $('expediente').hidden = false;
    if (e.foto) { $('avatar').innerHTML = `<img src="${e.foto}" alt="Foto de ${esc(e.nombres)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`; $('avatar').style.background = '#eef2f6'; }
    else { $('avatar').style.background = colorAvatar(e.id); $('avatar').textContent = iniciales(e.nombres, e.apellidos); }
    $('t-est').textContent = `${e.nombres} ${e.apellidos}`;
    $('sub-est').innerHTML = `Grado ${esc(e.grupo)} · Sede ${esc(e.sede)} · Código ${esc(e.codigo)}${X.director ? ` · Director(a) de grupo: ${esc(X.director)}` : ''}`;
    $('btn-imprimir-exp').href = `documento.html?tipo=expediente&id=${e.id}`;
    $('btn-seguimiento').hidden = !X.tipos_permitidos.length;
    $('btn-senal').hidden = !['docente', 'orientacion', 'coordinacion'].includes(u.rol);
    const acus = X.acudientes.map(a => `<div><strong>${esc(a.nombre)}</strong>${PARENT(a.parentesco)}<br><a href="tel:${esc(String(a.telefono).replace(/\s/g, ''))}"><i class="bi bi-telephone"></i> ${esc(a.telefono)}</a></div>`).join('');
    $('datos-est').innerHTML = `
      <div class="col-md-4"><div class="small text-secondary fw-semibold">Acudientes</div>${acus || '<span class="text-secondary">Sin acudiente registrado</span>'}</div>
      <div class="col-md-4"><div class="small text-secondary fw-semibold">Dónde vive y cómo llega</div>${esc(e.vereda || 'Sin dato')}<br>${esc(e.transporte || 'Sin dato')}
        ${e.verificado ? `<br><span class="estado ok mt-1"><i class="bi bi-patch-check"></i> Verificado ${esc(e.verificado.fecha)}</span>` : ''}</div>
      <div class="col-md-4"><div class="small text-secondary fw-semibold">Trayectoria</div>${e.edad !== null ? esc(e.edad) + ' años' : 'Edad sin dato'}${e.repitente ? ' · <span class="estado aviso">Repite el grado</span>' : ''}
        ${(X.historial || []).length ? `<div class="small mt-1">${X.historial.map(m => `${m.anio}: ${esc(m.grupo)} (${esc(m.estado)})`).join(' · ')}</div>` : ''}</div>`;
    $('k-pct').textContent = `${m.pct_asistencia} %`;
    $('k-faltas').textContent = m.faltas;
    $('k-seguidas').textContent = m.seguidas;
    $('k-tardes').textContent = m.tardes;
    $('k-evasiones').textContent = m.evasiones;
    pintarRuta(); pintarRiesgo(r); pintarMapa(m); pintarLinea(); prepararFormulario();
  }

  function pintarRuta() {
    const c = X.escalera, caso = X.caso, nv = caso && caso.estado === 'abierto' ? caso.nivel : X.nivel_escalera;
    const pasos = [
      [1, 'Aviso al acudiente', `${c.aviso_seguidas} faltas seguidas`],
      [2, 'Director de grupo', `${c.director_seguidas} seguidas u ${c.director_periodo} en el periodo`],
      [3, 'Orientación escolar', `${c.orientacion_seguidas} seguidas o ${c.orientacion_periodo} en el periodo`],
      [4, 'Coordinación y remisión', `${c.coordinacion_seguidas} seguidas: SIMPADE y Comisaría de Familia`]
    ];
    $('escalera').innerHTML = pasos.map(([n, t, um]) => `<li class="${n < nv ? 'pasado' : n === nv ? 'actual' : ''}"${n === nv ? ' aria-current="step"' : ''}><span class="num">${n}</span><strong>${t}</strong><span class="umbral">${um}</span></li>`).join('');
    if (!caso) {
      $('caso-estado').innerHTML = nv === 1 ? '<span class="estado aviso">Aviso enviado al acudiente</span>' : '<span class="estado ok">Sin caso abierto</span>';
      $('caso-detalle').innerHTML = '<p class="small text-secondary mb-0">El caso se abre solo cuando el estudiante llega al escalón 2. Cualquier docente puede registrar seguimientos o señales antes de eso.</p>';
      $('caso-acciones').innerHTML = ''; return;
    }
    const abierto = caso.estado === 'abierto';
    $('caso-estado').innerHTML = abierto ? `<span class="estado alerta">${esc(caso.consecutivo)} · abierto</span>` : `<span class="estado gris">${esc(caso.consecutivo)} · cerrado</span>`;
    const filas = [
      ['Responsable actual', abierto ? esc(caso.responsable) : '—'],
      ['Abierto', fh(caso.abierto_en)],
      ['Seguimientos', `${caso.seguimientos}${caso.ultimo_seguimiento ? ' · último ' + esc(fechaLarga(caso.ultimo_seguimiento)) : ' · <span class="text-danger fw-semibold">ninguno todavía</span>'}`],
      ['SIMPADE', caso.simpade ? `Reportado el ${esc(caso.simpade.fecha.slice(0, 10))} por ${esc(caso.simpade.por)}` : (caso.nivel >= 4 ? '<span class="text-danger fw-semibold">Pendiente de reporte</span>' : 'No aplica todavía')]
    ];
    if (caso.remision) filas.push(['Remisión', `${esc(caso.remision.consecutivo)} · ${esc(caso.remision.estado)}${caso.remision.radicado ? ' · radicado ' + esc(caso.remision.radicado) : ''}`]);
    if (caso.solicitud) filas.push(['Informe de orientación', caso.solicitud.estado === 'pendiente' ? 'Solicitado por coordinación, pendiente' : 'Respondido']);
    if (caso.cierre) filas.push(['Cierre', `${esc(caso.cierre.nota)} (${esc(caso.cierre.por)})`]);
    $('caso-detalle').innerHTML = `<table class="table table-sm mb-0"><tbody>${filas.map(([a, b]) => `<tr><th scope="row" class="text-secondary fw-semibold" style="width:40%">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>
      ${caso.solicitud && caso.solicitud.respuesta ? `<div class="destacado azul small mb-0"><strong>Informe de orientación para coordinación:</strong> ${esc(caso.solicitud.respuesta)}</div>` : ''}`;
    const b = [];
    if (abierto && u.rol === 'coordinacion' && caso.nivel >= 4 && !caso.simpade) b.push('<button class="btn btn-sm btn-outline-danger" data-caso="simpade"><i class="bi bi-cloud-upload"></i> Marcar reportado en SIMPADE</button>');
    if (X.puede_remitir && !caso.remision) b.push('<button class="btn btn-sm btn-danger" data-caso="remision"><i class="bi bi-send"></i> Generar remisión a Comisaría</button>');
    if (caso.remision && ['coordinacion', 'secretaria'].includes(u.rol)) {
      b.push(`<a class="btn btn-sm btn-outline-danger" target="_blank" rel="noopener" href="documento.html?tipo=remision&id=${caso.remision.id}"><i class="bi bi-printer"></i> Oficio ${esc(caso.remision.consecutivo)}</a>`);
      b.push('<button class="btn btn-sm btn-outline-secondary" data-caso="radicado"><i class="bi bi-inbox"></i> Radicado y respuesta</button>');
    }
    if (abierto && u.rol === 'coordinacion' && caso.nivel >= 3 && (!caso.solicitud || caso.solicitud.estado !== 'pendiente')) b.push('<button class="btn btn-sm btn-outline-primary" data-caso="informe"><i class="bi bi-envelope"></i> Pedir informe a orientación</button>');
    if (abierto && u.rol === 'orientacion' && caso.solicitud && caso.solicitud.estado === 'pendiente') b.push('<button class="btn btn-sm btn-primary" data-caso="responder"><i class="bi bi-reply"></i> Responder informe</button>');
    if (abierto && u.rol === 'orientacion') b.push(`<button class="btn btn-sm btn-outline-primary" data-caso="autorizar">${caso.autoriza_orientacion ? '<i class="bi bi-unlock"></i> Retirar autorización de anexar informe' : '<i class="bi bi-lock"></i> Autorizar anexar informe a la remisión'}</button>`);
    if (X.puede_cerrar) b.push('<button class="btn btn-sm btn-outline-success" data-caso="cerrar"><i class="bi bi-check2-circle"></i> Cerrar caso</button>');
    $('caso-acciones').innerHTML = b.join('');
    $('caso-acciones').querySelectorAll('[data-caso]').forEach(x => x.addEventListener('click', () => accionCaso(x.dataset.caso)));
  }

  function pintarRiesgo(r) {
    $('riesgo-nivel').innerHTML = `<span class="riesgo ${r.nivel}">Riesgo ${r.nivel} · ${r.puntos} pts</span>`;
    if (!r.motivos.length) { $('riesgo-motivos').innerHTML = '<p class="text-secondary mb-0">No hay señales de riesgo por ahora.</p>'; return; }
    const NOMBRE = { asistencia: 'Asistencia', docentes: 'Señales de los docentes', contexto: 'Contexto' };
    $('riesgo-motivos').innerHTML = ['asistencia', 'docentes', 'contexto'].map(f => {
      const ms = r.motivos.filter(x => x.fuente === f); if (!ms.length) return '';
      return `<div class="fuente-riesgo">${NOMBRE[f]}</div>` + ms.map(x => `<div class="motivo-riesgo"><span class="pts">+${x.puntos}</span><span>${esc(x.texto)}</span></div>`).join('');
    }).join('');
  }

  function pintarMapa(m) {
    if (!m.evaluados) { $('mapa-faltas').innerHTML = '<p class="text-secondary mb-0">Sin días evaluados.</p>'; return; }
    const lista = m.fechas_faltas;
    $('mapa-faltas').innerHTML = `<p class="mb-2">${m.evaluados} días de clase evaluados, ${m.faltas} faltas sin excusa y ${m.justificadas} justificadas.</p>` +
      (lista.length ? `<div class="d-flex flex-wrap gap-1">${lista.map(f => `<span class="estado ${f.excusa === 'pendiente' ? 'aviso' : 'alerta'}" title="${f.excusa === 'pendiente' ? 'Excusa pendiente' : 'Sin excusa'}">${esc(new Date(f.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }))}</span>`).join('')}</div>` : '<span class="estado ok">Sin faltas sin excusa</span>');
  }

  function tarjetaSeguimiento(s) {
    const ico = ICONO_SEG[s.tipo] || 'bi-journal';
    if (s.oculto) return { ico, html: `<div class="d-flex flex-wrap justify-content-between gap-2"><strong>${esc(s.tipo_nombre)}</strong><span class="estado gris"><i class="bi bi-lock"></i> Reservado</span></div>
      <div class="meta">${fh(s.fecha + ' ' + s.hora)} · ${esc(s.autor)}</div><p class="small mb-0 mt-1 text-secondary">El contenido es reservado de orientación escolar. Coordinación puede pedir un informe.</p>` };
    const dl = [];
    if (s.asignatura) dl.push(['Asignatura', esc(s.asignatura)]);
    if (s.contacto) dl.push([s.tipo === 'llamada' ? 'Llamada a' : 'Con', esc(s.contacto) + (s.tipo === 'llamada' ? (s.contesto ? ' · contestó' : ' · <span class="text-danger">no contestó</span>') : '')]);
    if (s.cita) dl.push(['Cita', `${esc(fechaLarga(s.cita.fecha))}, ${esc(s.cita.hora)} · ${esc(s.cita.lugar)}`]);
    if (s.motivo) dl.push(['Motivo', esc(s.motivo)]);
    const asis = [...(s.asistentes_docentes || []), ...(s.asistentes_familia || []).map(a => `${a.nombre}${PARENT(a.parentesco)}`)];
    if (s.estudiante_presente) asis.push('El estudiante');
    if (asis.length) dl.push(['Asistentes', esc(s.autor) + ', ' + asis.map(esc).join(', ')]);
    dl.push([s.tipo === 'llamada' ? 'Manifestó' : 'Lo tratado', esc(s.desarrollo)]);
    if (s.compromisos) dl.push(['Compromisos', esc(s.compromisos)]);
    if (s.datos_reportados) dl.push(['Datos para secretaría', esc(s.datos_reportados)]);
    const botones = [];
    botones.push(`<a class="btn btn-sm btn-outline-secondary" target="_blank" rel="noopener" href="documento.html?tipo=acta&id=${s.id}"><i class="bi bi-printer"></i> ${s.acta ? 'Imprimir acta' : 'Imprimir constancia'}</a>`);
    if (s.adjunto) botones.push(`<button class="btn btn-sm btn-outline-success" data-ver-acta="${s.id}"><i class="bi bi-file-earmark-check"></i> Ver acta firmada</button>`);
    else if (s.acta) botones.push(`<button class="btn btn-sm btn-outline-primary" data-subir-acta="${s.id}"><i class="bi bi-upload"></i> Subir acta firmada</button>`);
    return {
      ico, html: `<div class="d-flex flex-wrap justify-content-between gap-2"><strong>${esc(s.tipo_nombre)}</strong>${s.consecutivo ? `<span class="estado info">${esc(s.consecutivo)}</span>` : ''}</div>
      <div class="meta">${fh(s.fecha + ' ' + s.hora)} · ${esc(s.autor)}${s.reservado ? ' · <i class="bi bi-lock"></i> reservado' : ''}</div>
      <dl>${dl.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
      ${s.adjunto ? `<div class="small mt-1 text-success"><i class="bi bi-paperclip"></i> Acta firmada: ${esc(s.adjunto.nombre)} (subida por ${esc(s.adjunto.subido_por)})</div>` : (s.acta ? '<div class="small mt-1 text-danger"><i class="bi bi-exclamation-circle"></i> Falta subir el acta firmada</div>' : '')}
      <div class="d-flex flex-wrap gap-2 mt-2 no-imprimir">${botones.join('')}</div>`
    };
  }

  function pintarLinea() {
    const grupoDe = it => it.clase === 'seguimiento' || it.clase === 'senal' ? 'seguimiento' : it.clase === 'escalera' || it.clase === 'remision' ? 'escalera' : 'asistencia';
    const items = X.linea.filter(it => filtro === 'todo' || grupoDe(it) === filtro);
    if (!items.length) { $('linea').innerHTML = '<li class="text-secondary ps-0">No hay registros con este filtro.</li>'; return; }
    $('linea').innerHTML = items.map(it => {
      let ico = 'bi-dot', clase = '', html = '';
      if (it.clase === 'seguimiento') { const t = tarjetaSeguimiento(it); ico = t.ico; html = t.html; }
      else if (it.clase === 'escalera') { ico = 'bi-signpost-split'; clase = 'escalera-p'; html = `<strong>${esc(it.caso)} · ${it.tipo === 'apertura' ? 'Apertura del caso' : it.tipo === 'cierre' ? 'Cierre' : 'Ruta'}</strong><div class="meta">${fh(it.cuando)}</div><div>${esc(it.texto)}</div>`; }
      else if (it.clase === 'senal') {
        ico = 'bi-flag-fill'; clase = 'senal';
        html = `<div class="d-flex justify-content-between gap-2 flex-wrap"><strong>Señal: ${esc(it.tipo_nombre)}</strong>${it.activa ? '<span class="estado aviso">Activa</span>' : '<span class="estado gris">Retirada</span>'}</div>
          <div class="meta">${fh(it.cuando)} · ${esc(it.autor)}${it.asignatura ? ' · ' + esc(it.asignatura) : ''}</div><div>${esc(it.nota)}</div>
          ${it.activa && (it.autor_id === u.id || u.rol === 'coordinacion') ? `<button class="btn btn-sm btn-link px-0 no-imprimir" data-retirar="${it.id}">Retirar señal</button>` : ''}`;
      }
      else if (it.clase === 'remision') { ico = 'bi-send-fill'; clase = 'remision'; html = `<strong>Remisión ${esc(it.consecutivo)}</strong><div class="meta">${esc(fechaLarga(it.fecha))} · ${esc(it.entidad)}</div><div>Estado: ${esc(it.estado)}${it.radicado ? ' · radicado ' + esc(it.radicado) : ''}${it.respuesta ? '<br>Respuesta: ' + esc(it.respuesta) : ''}</div>`; }
      else if (it.clase === 'excusa') { ico = 'bi-file-earmark-medical'; clase = 'excusa'; html = `<strong>Excusa ${esc(it.estado)}</strong><div class="meta">${fh(it.cuando)}</div><div>${esc(it.desde)}${it.hasta !== it.desde ? ' a ' + esc(it.hasta) : ''}: ${esc(it.descripcion)}</div>`; }
      else if (it.clase === 'novedad') { ico = 'bi-door-open'; clase = 'novedad'; html = `<strong>Portería: ${esc(App.textoNovedad(it))}</strong><div class="meta">${fh(it.cuando)}</div>${it.observacion ? `<div>"${esc(it.observacion)}"</div>` : ''}`; }
      else if (it.clase === 'salida') { ico = 'bi-box-arrow-right'; clase = 'salida'; html = `<strong>Salida anticipada</strong><div class="meta">${fh(it.cuando)}</div><div>${esc(it.motivo)} · ${esc(it.estado)}</div>`; }
      return `<li><span class="punto ${clase}"><i class="bi ${ico}"></i></span><div class="tarjeta-lt">${html}</div></li>`;
    }).join('');
    $('linea').querySelectorAll('[data-subir-acta]').forEach(b => b.addEventListener('click', () => { actaDestino = Number(b.dataset.subirActa); $('archivo-acta').value = ''; $('archivo-acta').click(); }));
    $('linea').querySelectorAll('[data-ver-acta]').forEach(b => b.addEventListener('click', () => verActa(Number(b.dataset.verActa))));
    $('linea').querySelectorAll('[data-retirar]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('retirar_senal', { id: Number(b.dataset.retirar) }); aviso('Señal retirada.'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
  }

  async function verActa(sid) {
    try {
      const r = await Almacen.llamar('adjunto', { id: sid });
      const a = r.adjunto;
      if (!a.data) { aviso(`En la demostración solo se guardó el nombre del archivo: ${a.nombre}.`, 'info'); return; }
      const w = window.open('', '_blank');
      if (!w) { aviso('Permita las ventanas emergentes para ver el acta.', 'aviso'); return; }
      w.document.title = a.nombre;
      w.document.body.style.margin = '0';
      w.document.body.innerHTML = /pdf/.test(a.data.slice(0, 30)) ? `<embed src="${a.data}" type="application/pdf" style="width:100vw;height:100vh">` : `<img src="${a.data}" alt="${esc(a.nombre)}" style="max-width:100%">`;
    } catch (e) { errorAmigable(e); }
  }

  $('archivo-acta').addEventListener('change', async () => {
    const f = $('archivo-acta').files[0]; if (!f || !actaDestino) return;
    try {
      const archivo = await App.leerArchivo(f, 1600);
      await Almacen.llamar('adjuntar_acta', { id: actaDestino, nombre: archivo.nombre, data: archivo.data });
      aviso('Acta firmada guardada en el expediente.'); await cargar();
    } catch (e) { errorAmigable(e); }
  });

  // ---------- Formulario de seguimiento ----------
  function prepararFormulario() {
    $('s-tipo').innerHTML = X.tipos_permitidos.map(t => `<option value="${t}">${esc(X.tipos[t].nombre)}</option>`).join('');
    $('s-asignatura').innerHTML = '<option value="">No aplica</option>' + X.asignaturas.map(a => `<option>${esc(a)}</option>`).join('');
    $('s-contacto').innerHTML = X.acudientes.map(a => `<option>${esc(a.nombre)}${PARENT(a.parentesco)}</option>`).join('') + '<option value="">Otra persona (escríbala en lo tratado)</option>';
    $('s-docentes').innerHTML = X.docentes.filter(d => d.id !== u.id).map(d => `<div class="form-check"><input class="form-check-input" type="checkbox" value="${d.id}" id="sd-${d.id}"><label class="form-check-label" for="sd-${d.id}">${esc(d.nombre)}${d.nombre === X.director ? ' (director de grupo)' : ''}</label></div>`).join('')
      + (u.rol !== 'orientacion' ? '<div class="form-check"><input class="form-check-input" type="checkbox" value="12" id="sd-12"><label class="form-check-label" for="sd-12">Orientación escolar</label></div>' : '')
      + (u.rol !== 'coordinacion' ? '<div class="form-check"><input class="form-check-input" type="checkbox" value="3" id="sd-3"><label class="form-check-label" for="sd-3">Coordinación</label></div>' : '');
    $('s-familia').innerHTML = X.acudientes.map((a, i) => `<div class="form-check"><input class="form-check-input" type="checkbox" id="sf-${i}" data-nombre="${esc(a.nombre)}" data-parentesco="${esc(a.parentesco)}"><label class="form-check-label" for="sf-${i}">${esc(a.nombre)}${PARENT(a.parentesco)}</label></div>`).join('');
    $('n-tipo').innerHTML = Object.entries(X.senales).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('n-asignatura').innerHTML = (X.asignaturas.length ? '' : '<option value="">General</option>') + X.asignaturas.map(a => `<option>${esc(a)}</option>`).join('');
    campos();
  }
  function campos() {
    const t = $('s-tipo').value;
    const ver = { asignatura: ['llamada', 'citacion', 'reunion', 'llamado_atencion'], contacto: ['llamada', 'citacion'], contesto: ['llamada'], modalidad: ['reunion', 'orientacion', 'acta_seguimiento'], motivo: ['citacion', 'reunion', 'llamado_atencion', 'orientacion', 'acta_seguimiento'], cita: ['citacion'], asistentes: ['reunion', 'llamado_atencion', 'orientacion', 'acta_seguimiento'], compromisos: ['llamada', 'reunion', 'llamado_atencion', 'orientacion', 'acta_seguimiento'], datos: ['llamada', 'reunion'], reservado: ['orientacion'] };
    document.querySelectorAll('#form-seguimiento [data-campo]').forEach(el => { el.hidden = !(ver[el.dataset.campo] || []).includes(t); });
    $('s-asignatura').closest('[data-campo]').hidden = !X.asignaturas.length || !ver.asignatura.includes(t);
    $('l-desarrollo').textContent = { llamada: 'Lo que manifestó el acudiente', citacion: 'Mensaje de la citación', llamado_atencion: 'Lo ocurrido y lo que se habló con el estudiante' }[t] || 'Lo tratado';
  }
  $('s-tipo').addEventListener('change', campos);
  $('modal-seguimiento').addEventListener('show.bs.modal', () => {
    $('form-seguimiento').reset(); $('s-fecha').value = Almacen.hoy(); $('s-hora').value = Almacen.ahora(); $('s-cita-hora').value = '07:30'; $('s-cita-lugar').value = 'Coordinación, sede principal';
    const m = new Date(); m.setDate(m.getDate() + 1); $('s-cita-fecha').value = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
    campos();
  });
  $('form-seguimiento').addEventListener('submit', async ev => {
    ev.preventDefault();
    const t = $('s-tipo').value;
    const familia = [...$('s-familia').querySelectorAll('input:checked')].map(i => ({ nombre: i.dataset.nombre, parentesco: i.dataset.parentesco }));
    const otro = $('s-familia-otro').value.trim(); if (otro) familia.push({ nombre: otro, parentesco: '' });
    const datos = {
      estudiante_id: id, tipo: t, fecha: $('s-fecha').value, hora: $('s-hora').value, asignatura: $('s-asignatura').closest('[data-campo]').hidden ? '' : $('s-asignatura').value,
      contacto: $('s-contacto').closest('[data-campo]').hidden ? '' : $('s-contacto').value, contesto: document.querySelector('[name=contesto]:checked').value, modalidad: $('s-modalidad').value, motivo: $('s-motivo').value,
      cita_fecha: $('s-cita-fecha').value, cita_hora: $('s-cita-hora').value, cita_lugar: $('s-cita-lugar').value,
      asistentes_docentes: [...$('s-docentes').querySelectorAll('input:checked')].map(i => Number(i.value)), asistentes_familia: familia, estudiante_presente: $('s-estudiante').checked,
      desarrollo: $('s-desarrollo').value, compromisos: $('s-compromisos').value, datos_reportados: $('s-datos').closest('[data-campo]').hidden ? '' : $('s-datos').value, reservado: $('s-reservado').checked
    };
    try {
      const r = await Almacen.llamar('registrar_seguimiento', datos);
      bootstrap.Modal.getInstance($('modal-seguimiento')).hide();
      aviso(r.consecutivo ? `Seguimiento guardado con el acta ${r.consecutivo}. Imprímala para las firmas.` : 'Seguimiento guardado.');
      await cargar();
    } catch (e) { errorAmigable(e); }
  });

  $('form-senal').addEventListener('submit', async ev => {
    ev.preventDefault();
    try {
      await Almacen.llamar('senal_riesgo', { estudiante_id: id, tipo: $('n-tipo').value, asignatura: $('n-asignatura').value, nota: $('n-nota').value });
      bootstrap.Modal.getInstance($('modal-senal')).hide(); $('form-senal').reset();
      aviso('Señal marcada. El director de grupo quedó informado.'); await cargar();
    } catch (e) { errorAmigable(e); }
  });

  // ---------- Acciones sobre el caso ----------
  let accionActual = null;
  function accionCaso(tipo) {
    const caso = X.caso; accionActual = tipo;
    if (tipo === 'simpade') return ejecutar('marcar_simpade', { caso_id: caso.id }, 'Caso marcado como reportado en SIMPADE.');
    if (tipo === 'autorizar') return ejecutar('autorizar_orientacion', { caso_id: caso.id, autoriza: !caso.autoriza_orientacion }, caso.autoriza_orientacion ? 'Autorización retirada.' : 'Coordinación podrá anexar su informe a la remisión.');
    const cuerpos = {
      cerrar: ['Cerrar caso', `<label class="form-label" for="c-motivo">Motivo</label><select class="form-select mb-2" id="c-motivo">${Object.entries(X.cierres).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
        <label class="form-label" for="c-nota">Observación</label><textarea class="form-control" id="c-nota" rows="3" placeholder="Por ejemplo: asiste con normalidad desde el lunes."></textarea>`],
      informe: ['Pedir informe a orientación', `<p class="small text-secondary">Orientación decide qué compartir. Sus notas reservadas no se abren.</p><label class="form-label" for="c-texto">Solicitud</label><textarea class="form-control" id="c-texto" rows="3">Solicito un informe objetivo del seguimiento realizado desde orientación.</textarea>`],
      responder: ['Responder informe a coordinación', `<p class="small text-secondary">Escriba solo lo que considere pertinente compartir. Sus notas siguen reservadas.</p><label class="form-label" for="c-texto">Informe</label><textarea class="form-control" id="c-texto" rows="5"></textarea>`],
      remision: ['Generar oficio de remisión', `<p class="small">Se genera el oficio para firma de rectoría con el expediente completo, la cronología de inasistencias y las actas como anexos.</p>
        <label class="form-label" for="c-entidad">Entidad</label><input class="form-control mb-2" id="c-entidad" value="${esc((Almacen.datosDemo.institucion || {}).comisaria || 'Comisaría de Familia')}">
        <label class="form-label" for="c-obs">Observaciones para la entidad</label><textarea class="form-control mb-2" id="c-obs" rows="3" placeholder="Situación que motiva la remisión y lo que solicita el colegio."></textarea>
        <div class="form-check"><input class="form-check-input" type="checkbox" id="c-orient" ${caso.autoriza_orientacion ? '' : 'disabled'}><label class="form-check-label" for="c-orient">Anexar el informe de orientación ${caso.autoriza_orientacion ? '(autorizado)' : '(orientación no lo ha autorizado)'}</label></div>`],
      radicado: ['Radicado y respuesta', `<div class="row g-2"><div class="col-7"><label class="form-label" for="c-rad">Número de radicado</label><input class="form-control" id="c-rad" value="${esc(caso.remision ? caso.remision.radicado || '' : '')}"></div>
        <div class="col-5"><label class="form-label" for="c-frad">Fecha</label><input type="date" class="form-control" id="c-frad" value="${esc(caso.remision ? caso.remision.fecha_radicado || Almacen.hoy() : Almacen.hoy())}"></div></div>
        <label class="form-label mt-2" for="c-resp">Respuesta de la entidad (si ya llegó)</label><textarea class="form-control" id="c-resp" rows="3">${esc(caso.remision ? caso.remision.respuesta || '' : '')}</textarea>`]
    };
    const [titulo, html] = cuerpos[tipo];
    $('t-mcaso').textContent = titulo; $('cuerpo-caso').innerHTML = html;
    bootstrap.Modal.getOrCreateInstance($('modal-caso')).show();
  }
  async function ejecutar(accion, datos, ok) {
    try { const r = await Almacen.llamar(accion, datos); aviso(typeof ok === 'function' ? ok(r) : ok); await cargar(); return true; } catch (e) { errorAmigable(e); return false; }
  }
  $('form-caso').addEventListener('submit', async ev => {
    ev.preventDefault(); const caso = X.caso; let hecho = false;
    if (accionActual === 'cerrar') hecho = await ejecutar('cerrar_caso', { id: caso.id, motivo: $('c-motivo').value, nota: $('c-nota').value }, 'Caso cerrado.');
    if (accionActual === 'informe') hecho = await ejecutar('solicitar_informe', { caso_id: caso.id, texto: $('c-texto').value }, 'Solicitud enviada a orientación.');
    if (accionActual === 'responder') hecho = await ejecutar('responder_informe', { id: caso.solicitud.id, respuesta: $('c-texto').value }, 'Informe enviado a coordinación.');
    if (accionActual === 'remision') hecho = await ejecutar('crear_remision', { caso_id: caso.id, entidad: $('c-entidad').value, observaciones: $('c-obs').value, incluir_orientacion: $('c-orient').checked }, r => `Oficio ${r.consecutivo} generado. Imprímalo para la firma de rectoría.`);
    if (accionActual === 'radicado') hecho = await ejecutar('radicar_remision', { id: caso.remision.id, radicado: $('c-rad').value, fecha_radicado: $('c-frad').value, respuesta: $('c-resp').value }, 'Remisión actualizada.');
    if (hecho) bootstrap.Modal.getInstance($('modal-caso')).hide();
  });

  $('filtro-linea').querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    filtro = b.dataset.f;
    $('filtro-linea').querySelectorAll('[data-f]').forEach(x => { x.className = `btn ${x === b ? 'btn-primary' : 'btn-outline-primary'}`; x.setAttribute('aria-pressed', x === b); });
    pintarLinea();
  }));

  if (!id) { $('cargando').textContent = 'Falta indicar el estudiante.'; return; }
  try { await cargar(); if (location.hash === '#nuevo' && X.tipos_permitidos.length) bootstrap.Modal.getOrCreateInstance($('modal-seguimiento')).show(); }
  catch (e) { $('cargando').textContent = e.message; errorAmigable(e); }
})();
