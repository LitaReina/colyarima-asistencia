/* Ruta de deserción: casos por escalón, estudiantes en riesgo, informes, remisiones y escalera. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  let u, riesgo = [];
  try { u = await App.exigirRol('coordinacion', 'secretaria', 'orientacion'); } catch (e) { return; }

  const enlaces = {
    coordinacion: [['coordinacion.html', 'bi-speedometer2', 'Panel del día'], ['tablero.html', 'bi-bar-chart', 'Tablero'], ['reportes.html', 'bi-file-earmark-bar-graph', 'Reportes']],
    secretaria: [['secretaria.html', 'bi-arrow-left', 'Secretaría'], ['tablero.html', 'bi-bar-chart', 'Tablero']],
    orientacion: [['tablero.html', 'bi-bar-chart', 'Tablero']]
  };
  $('enlaces-rol').innerHTML = enlaces[u.rol].map(([h, i, t]) => `<a class="btn btn-sm btn-outline-primary" href="${h}"><i class="bi ${i}"></i> ${t}</a>`).join('');
  $('tab-remisiones').hidden = u.rol === 'orientacion';
  $('tab-informes').hidden = u.rol === 'secretaria';
  const persona = e => `<span class="d-flex align-items-center gap-2"><span class="avatar chico" style="background:${colorAvatar(e.id)}">${esc(iniciales(e.nombres, e.apellidos))}</span><span><a href="expediente.html?id=${e.id}" class="fw-semibold">${esc(e.nombres)} ${esc(e.apellidos)}</a><br><small class="text-secondary">${esc(e.grupo)} · Sede ${esc(e.sede)}</small></span></span>`;
  const diasDesde = f => Math.max(0, Math.round((new Date(Almacen.hoy() + 'T12:00') - new Date(f.slice(0, 10) + 'T12:00')) / 86400000));

  async function kpis() {
    const t = await Almacen.llamar('tablero');
    const k = (cls, n, et) => `<div class="col-6 col-lg"><div class="kpi ${cls}"><div class="numero">${n}</div><div class="etiqueta">${et}</div></div></div>`;
    $('kpis').innerHTML = t.por_nivel.map(n => k(n.nivel === 4 ? "rojo" : n.nivel === 3 ? "ambar" : "azul", n.casos, `Casos en escalón ${n.nivel}: ${n.nombre.toLowerCase()}`)).join('')
      + k('rojo', t.totales.alto, 'Estudiantes en riesgo alto') + k('verde', t.totales.cerrados, 'Casos cerrados');
  }

  async function casos() {
    const r = await Almacen.llamar('casos', { estado: $('f-estado').value });
    if (!r.casos.length) { $('lista-casos').innerHTML = '<div class="panel text-secondary">No hay casos con este filtro.</div>'; return; }
    const porNivel = [4, 3, 2].map(n => [n, r.casos.filter(c => c.nivel === n)]).filter(([, l]) => l.length);
    $('lista-casos').innerHTML = porNivel.map(([n, lista]) => `<h2 class="h6 mt-3 text-uppercase text-secondary">Escalón ${n}: ${esc(r.niveles[n].nombre)} <span class="badge text-bg-secondary">${lista.length}</span></h2>
      <div class="row g-3">${lista.map(c => `<div class="col-md-6 col-xl-4"><div class="panel h-100 d-flex flex-column gap-2">
        <div class="d-flex justify-content-between gap-2 align-items-start">${persona(c.estudiante)}<span class="estado ${c.estado === 'abierto' ? (n === 4 ? 'alerta' : n === 3 ? 'aviso' : 'info') : 'gris'}">${esc(c.consecutivo)}</span></div>
        <div class="small">Abierto hace ${diasDesde(c.abierto_en)} días · ${c.seguimientos} seguimiento(s)${c.ultimo_seguimiento ? ', el último ' + esc(fechaLarga(c.ultimo_seguimiento)) : ''}</div>
        ${c.estado === 'abierto' && !c.seguimientos ? '<div class="small text-danger fw-semibold"><i class="bi bi-exclamation-triangle"></i> Sin seguimiento todavía</div>' : ''}
        ${n === 4 && c.estado === 'abierto' ? `<div class="small">${c.simpade ? '<span class="estado ok">SIMPADE reportado</span>' : '<span class="estado alerta">SIMPADE pendiente</span>'} ${c.remision ? `<span class="estado info">${esc(c.remision.consecutivo)} · ${esc(c.remision.estado)}</span>` : '<span class="estado alerta">Sin remisión</span>'}</div>` : ''}
        ${c.solicitud && c.solicitud.estado === 'pendiente' ? '<div class="small"><span class="estado aviso">Informe de orientación pendiente</span></div>' : ''}
        <a class="btn btn-sm btn-outline-primary mt-auto" href="expediente.html?id=${c.estudiante.id}"><i class="bi bi-folder2-open"></i> Abrir expediente</a>
      </div></div>`).join('')}</div>`).join('');
  }

  async function cargarRiesgo() { riesgo = (await Almacen.llamar('riesgo')).estudiantes; pintarRiesgo(); }
  function pintarRiesgo() {
    const niveles = $('f-riesgo').value.split(','); const b = $('f-buscar').value.trim().toLowerCase();
    const lista = riesgo.filter(x => niveles.includes(x.riesgo.nivel) && (!b || `${x.nombres} ${x.apellidos} ${x.grupo}`.toLowerCase().includes(b)));
    $('tabla-riesgo').innerHTML = lista.length ? lista.map(x => `<tr>
      <td>${persona(x)}</td>
      <td><span class="riesgo ${x.riesgo.nivel}">${x.riesgo.nivel} · ${x.riesgo.puntos}</span></td>
      <td><div class="d-flex align-items-center gap-2"><div class="barra-dato ${x.metricas.pct_asistencia < 85 ? 'roja' : 'verde'}" style="width:90px"><span style="width:${x.metricas.pct_asistencia}%"></span></div><span class="small">${x.metricas.pct_asistencia} %</span></div>
        <small class="text-secondary">${x.metricas.faltas} sin excusa${x.metricas.seguidas ? ` · ${x.metricas.seguidas} seguidas` : ''}</small></td>
      <td class="small">${x.riesgo.motivos.slice(0, 3).map(m => esc(m.texto)).join('<br>')}</td>
      <td>${x.caso ? `<span class="estado ${x.caso.nivel === 4 ? 'alerta' : x.caso.nivel === 3 ? 'aviso' : 'info'}">Escalón ${x.caso.nivel}</span>` : x.nivel_escalera === 1 ? '<span class="estado aviso">Aviso enviado</span>' : '<span class="estado gris">Sin caso</span>'}</td></tr>`).join('')
      : '<tr><td colspan="5" class="text-secondary">No hay estudiantes con este filtro.</td></tr>';
  }

  async function informes() {
    if (u.rol === 'secretaria') return;
    const r = await Almacen.llamar('solicitudes');
    const pend = r.solicitudes.filter(s => s.estado === 'pendiente').length;
    $('n-informes').hidden = !pend; $('n-informes').textContent = pend;
    $('lista-informes').innerHTML = r.solicitudes.length ? r.solicitudes.map(s => `<div class="panel mb-2">
      <div class="d-flex flex-wrap justify-content-between gap-2">${persona(s.estudiante)}<span class="estado ${s.estado === 'pendiente' ? 'aviso' : 'ok'}">${esc(s.caso || '')} · ${s.estado === 'pendiente' ? 'Pendiente' : 'Respondido'}</span></div>
      <p class="small mb-1 mt-2"><strong>${esc(s.solicitado_por)}</strong>, ${esc(fechaLarga(s.fecha))}: ${esc(s.texto)}</p>
      ${s.respuesta ? `<div class="destacado azul small my-2"><strong>Informe de ${esc(s.respondido_por)}:</strong> ${esc(s.respuesta)}</div>` : ''}
      ${u.rol === 'orientacion' && s.estado === 'pendiente' ? `<a class="btn btn-sm btn-primary" href="expediente.html?id=${s.estudiante.id}"><i class="bi bi-reply"></i> Responder desde el expediente</a>` : ''}
    </div>`).join('') : '<div class="panel text-secondary">No hay solicitudes de informe.</div>';
  }

  async function remisiones() {
    if (u.rol === 'orientacion') return;
    const r = await Almacen.llamar('remisiones');
    $('tabla-remisiones').innerHTML = r.remisiones.length ? r.remisiones.map(x => `<tr><td><strong>${esc(x.consecutivo)}</strong><br><small>${esc(x.fecha)}</small></td><td>${persona(x.estudiante)}</td><td class="small">${esc(x.entidad)}</td>
      <td><span class="estado ${x.estado === 'respondida' ? 'ok' : x.estado === 'radicada' ? 'info' : 'aviso'}">${esc(x.estado)}</span>${x.radicado ? `<br><small>Radicado ${esc(x.radicado)}</small>` : ''}</td>
      <td><a class="btn btn-sm btn-outline-secondary" target="_blank" rel="noopener" href="documento.html?tipo=remision&id=${x.id}"><i class="bi bi-printer"></i> Oficio</a></td></tr>`).join('')
      : '<tr><td colspan="5" class="text-secondary">Todavía no hay remisiones. Se generan desde el expediente cuando un caso llega a coordinación.</td></tr>';
  }

  async function escalera() {
    const r = await Almacen.llamar('escalera');
    Object.entries(r.escalera).forEach(([k, v]) => { const el = $('e-' + k); if (el) { el.value = v; el.disabled = u.rol !== 'coordinacion'; } });
    $('btn-escalera').hidden = u.rol !== 'coordinacion';
  }
  $('form-escalera').addEventListener('submit', async ev => {
    ev.preventDefault();
    const d = {}; document.querySelectorAll('#form-escalera input').forEach(i => { d[i.id.slice(2)] = i.value; });
    try { await Almacen.llamar('guardar_escalera', d); aviso('Escalera guardada. Los casos se recalcularon.'); await todo(); } catch (e) { errorAmigable(e); }
  });

  $('f-estado').addEventListener('change', () => casos().catch(errorAmigable));
  $('f-riesgo').addEventListener('change', pintarRiesgo);
  $('f-buscar').addEventListener('input', pintarRiesgo);
  async function todo() { await Promise.all([kpis(), casos(), cargarRiesgo(), informes(), remisiones(), escalera()]); }
  try { await todo(); if (location.hash) { const b = document.querySelector(`[data-bs-target="${location.hash}"]`); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); } } catch (e) { errorAmigable(e); }
})();
