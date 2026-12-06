/* Docente: pestañas de Seguimientos y Dirección de grupo. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  const u = (await Almacen.llamar('sesion').catch(() => ({}))).usuario;
  if (!u) return;
  if (u.rol !== 'docente') { document.querySelectorAll('[data-solo-docente]').forEach(x => { x.hidden = true; }); return; }
  document.querySelector('h1').textContent = 'Mi trabajo de hoy';
  const persona = e => `<span class="d-flex align-items-center gap-2"><span class="avatar chico" style="background:${colorAvatar(e.id)}">${esc(iniciales(e.nombres, e.apellidos))}</span><a href="expediente.html?id=${e.id}">${esc(e.apellidos)}, ${esc(e.nombres)}</a></span>`;
  const rutaEstado = (caso, nv) => caso ? `<span class="estado ${caso.nivel === 4 ? 'alerta' : caso.nivel === 3 ? 'aviso' : 'info'}">Escalón ${caso.nivel}</span>` : nv === 1 ? '<span class="estado aviso">Aviso enviado</span>' : '<span class="estado gris">Sin caso</span>';

  function tarjetaSeg(s, conEstudiante) {
    return `<div class="border rounded p-2 mb-2 bg-white">
      <div class="d-flex flex-wrap justify-content-between gap-2"><strong>${esc(s.tipo_nombre)}</strong>${s.consecutivo ? `<span class="estado info">${esc(s.consecutivo)}</span>` : ''}</div>
      <div class="small text-secondary">${esc(fechaLarga(s.fecha))} · ${esc(s.autor)}${s.asignatura ? ' · ' + esc(s.asignatura) : ''}${conEstudiante ? ` · <a href="expediente.html?id=${s.estudiante.id}">${esc(s.estudiante.nombres)} ${esc(s.estudiante.apellidos)} (${esc(s.estudiante.grupo)})</a>` : ''}</div>
      ${s.oculto ? '<div class="small text-secondary"><i class="bi bi-lock"></i> Reservado de orientación escolar.</div>' : `<div class="small mt-1">${esc((s.desarrollo || '').slice(0, 220))}${(s.desarrollo || '').length > 220 ? '…' : ''}</div>`}
      ${s.acta && !s.oculto ? `<div class="small mt-1">${s.tiene_adjunto ? '<span class="text-success"><i class="bi bi-paperclip"></i> Acta firmada</span>' : '<span class="text-danger"><i class="bi bi-exclamation-circle"></i> Falta el acta firmada</span>'} · <a target="_blank" rel="noopener" href="documento.html?tipo=acta&id=${s.id}">Imprimir</a></div>` : ''}
    </div>`;
  }

  // ---------- Seguimientos ----------
  async function seguimientos() {
    const r = await Almacen.llamar('mis_seguimientos');
    $('sel-estudiante').innerHTML = r.estudiantes.map(e => `<option value="${e.id}">${esc(e.grupo)} · ${esc(e.nombre)}</option>`).join('');
    const enlaces = () => { const id = $('sel-estudiante').value; $('btn-nuevo-seg').href = `expediente.html?id=${id}#nuevo`; $('btn-ver-exp').href = `expediente.html?id=${id}`; };
    $('sel-estudiante').onchange = enlaces; enlaces();
    $('lista-mis-seg').innerHTML = r.seguimientos.length ? r.seguimientos.map(s => tarjetaSeg(s, true) + (!s.soy_autor ? '<div class="small text-secondary mt-n1 mb-2"><i class="bi bi-person-check"></i> Usted figura como asistente.</div>' : '')).join('') : '<p class="text-secondary mb-0">Todavía no ha registrado seguimientos.</p>';
    $('lista-mis-senales').innerHTML = r.senales.length ? r.senales.map(s => `<div class="motivo-riesgo"><span class="pts"><i class="bi bi-flag-fill text-warning"></i></span><span><a href="expediente.html?id=${s.estudiante.id}">${esc(s.estudiante.nombres)} ${esc(s.estudiante.apellidos)}</a> (${esc(s.estudiante.grupo)}): ${esc(s.tipo_nombre)}${s.asignatura ? ' en ' + esc(s.asignatura) : ''}. ${esc(s.nota)}</span></div>`).join('') : '<p class="text-secondary mb-0">No tiene señales activas.</p>';
  }

  // ---------- Dirección de grupo ----------
  async function direccion() {
    let r;
    try { r = await Almacen.llamar('direccion_grupo', {}); } catch (e) { return false; }
    $('tab-direccion').hidden = false;
    document.querySelector('[data-bs-target="#p-direccion"]').innerHTML = `<i class="bi bi-people"></i> Dirección de grupo ${esc(r.grupo.nombre)} <span class="badge text-bg-danger" id="b-direccion" hidden></span>`;
    const alto = r.estudiantes.filter(x => x.riesgo.nivel === 'alto').length, casos = r.estudiantes.filter(x => x.caso).length;
    const k = (cls, n, et) => `<div class="col-6 col-lg-3"><div class="kpi ${cls}"><div class="numero">${n}</div><div class="etiqueta">${et}</div></div></div>`;
    $('dir-kpis').innerHTML = k('azul', r.estudiantes.length, `Estudiantes de ${esc(r.grupo.nombre)}`) + k('verde', r.hoy_ingresaron, 'Ingresaron hoy por portería') + k('rojo', alto, 'En riesgo alto') + k('ambar', casos, 'Casos abiertos');
    $('dir-tabla').innerHTML = r.estudiantes.map(x => `<tr><td>${persona(x)}</td><td><span class="riesgo ${x.riesgo.nivel}">${x.riesgo.nivel}</span>${x.senales ? ` <i class="bi bi-flag-fill text-warning" title="${x.senales} señal(es) de docentes"></i>` : ''}</td>
      <td><div class="d-flex align-items-center gap-2"><div class="barra-dato ${x.metricas.pct_asistencia < 85 ? 'roja' : 'verde'}" style="width:80px"><span style="width:${x.metricas.pct_asistencia}%"></span></div><small>${x.metricas.pct_asistencia} %</small></div></td>
      <td>${x.metricas.faltas}${x.metricas.seguidas >= 2 ? ` <small class="text-danger">(${x.metricas.seguidas} seguidas)</small>` : ''}</td><td>${rutaEstado(x.caso, x.metricas.seguidas >= 3 ? 1 : 0)}</td></tr>`).join('');
    $('dir-materias').innerHTML = `<thead><tr><th class="col-nombre" scope="col">Estudiante</th>${r.asignaturas.map(a => `<th scope="col" class="dia">${esc(a)}</th>`).join('')}</tr></thead>
      <tbody>${r.estudiantes.map(x => `<tr><th scope="row" class="col-nombre fw-normal">${esc(x.apellidos)}, ${esc(x.nombres.split(' ')[0])}</th>${r.asignaturas.map(a => {
        const m = x.por_materia[a]; if (!m.clases) return '<td class="dia text-secondary">—</td>';
        return `<td class="dia ${m.faltas ? 'celda-parcial' : ''}" title="${esc(a)}: ${m.faltas} faltas de ${m.clases} clases">${m.faltas}/${m.clases}${m.evasiones ? ' <i class="bi bi-exclamation-triangle-fill text-danger" aria-label="evadió"></i>' : ''}</td>`;
      }).join('')}</tr>`).join('')}</tbody>`;
    const nombre = id => { const x = r.estudiantes.find(y => y.id === id); return x ? x.nombres.split(' ')[0] + ' ' + x.apellidos.split(' ')[0] : ''; };
    $('dir-hoy').innerHTML = r.horas.length ? `<ol class="list-unstyled mb-0">${r.horas.map(h => `<li class="d-flex gap-2 py-1 border-bottom"><span class="estado ${h.tomada ? 'ok' : 'gris'}" style="min-width:4.5rem">Hora ${h.bloque}</span>
      <span><strong>${esc(h.asignatura)}</strong> · ${esc(h.docente || '')}<br><small>${h.tomada ? (h.ausentes.length ? 'No estuvieron: ' + h.ausentes.map(nombre).map(esc).join(', ') : 'Todos presentes') + (h.evasiones.length ? ` · <span class="text-danger">Evadieron: ${h.evasiones.map(nombre).map(esc).join(', ')}</span>` : '') : 'Lista sin tomar todavía'}</small></span></li>`).join('')}</ol>`
      : '<p class="text-secondary mb-0">Hoy no hay clases en el horario de este grupo.</p>';
    $('dir-seg').innerHTML = r.seguimientos.length ? r.seguimientos.slice(0, 8).map(s => tarjetaSeg(s, true)).join('') : '<p class="text-secondary mb-0">Sin seguimientos registrados.</p>';
    $('b-tipo').innerHTML = Object.entries(r.tipos_bitacora).map(([k2, v]) => `<option value="${k2}">${esc(v)}</option>`).join('');
    $('dir-bitacora').innerHTML = r.bitacora.length ? r.bitacora.map(b => `<div class="border-start border-3 border-primary ps-3 mb-3"><div class="small text-secondary">${esc(fechaLarga(b.fecha))} · ${esc(r.tipos_bitacora[b.tipo])}</div><strong>${esc(b.titulo)}</strong><div>${esc(b.texto)}</div></div>`).join('') : '<p class="text-secondary mb-0">La bitácora está vacía.</p>';
    if (window.DireccionExtra) window.DireccionExtra(r, $('dir-extra'));
    return true;
  }

  $('form-bitacora').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { await Almacen.llamar('bitacora_grupo', { tipo: $('b-tipo').value, titulo: $('b-titulo').value, texto: $('b-texto').value }); $('form-bitacora').reset(); aviso('Registro agregado a la bitácora.'); await direccion(); }
    catch (e) { errorAmigable(e); }
  });

  async function insignias() {
    const n = await Almacen.llamar('mis_notificaciones');
    const pend = n.notificaciones.filter(x => !x.leido);
    const dir = pend.filter(x => ['caso', 'ruta', 'senal', 'datos'].includes(x.tipo)).length, seg = pend.filter(x => x.tipo === 'seguimiento').length;
    const b1 = $('b-direccion'), b2 = $('b-seguimientos');
    if (b1) { b1.hidden = !dir; b1.textContent = dir; }
    b2.hidden = !seg; b2.textContent = seg;
  }

  try { await Promise.all([seguimientos(), direccion()]); await insignias(); if (location.hash) { const b = document.querySelector(`[data-bs-target="${location.hash}"]`); if (b && !b.closest('[hidden]')) bootstrap.Tab.getOrCreateInstance(b).show(); } }
  catch (e) { errorAmigable(e); }
})();
