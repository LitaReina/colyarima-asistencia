/* Coordinación: permisos, justificación de llegadas tarde, cambios de horario, comunicados y turnos de vigilancia. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  let u, estudiantes = [], grupos = [];
  try { u = await App.exigirRol('coordinacion', 'secretaria'); } catch (e) { return; }
  const coord = u.rol === 'coordinacion';
  if (!coord) document.querySelectorAll('[data-solo-coord]').forEach(x => { x.hidden = true; });
  const corta = f => new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  const nombre = e => `${e.nombres} ${e.apellidos} (${e.grupo})`;
  ['pe-desde', 'pe-hasta', 'ca-fecha'].forEach(id => { $(id).value = Almacen.hoy(); });

  async function base() {
    estudiantes = (await Almacen.llamar('estudiantes')).estudiantes;
    $('lista-est').innerHTML = estudiantes.map(e => `<option value="${esc(nombre(e))}">`).join('');
    grupos = [...new Map(estudiantes.map(e => [e.grupo_id, { id: e.grupo_id, nombre: e.grupo, sede: e.sede }])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
    const og = grupos.map(g => `<option value="${g.id}">${esc(g.nombre)} · Sede ${esc(g.sede)}</option>`).join('');
    $('ca-grupo').innerHTML = og; $('co-grupo').innerHTML = og;
    $('co-sede').innerHTML = [...new Set(grupos.map(g => g.sede))].map(s => `<option>${s}</option>`).join('');
  }

  async function permisos() {
    const r = await Almacen.llamar('permisos');
    $('tabla-permisos').innerHTML = r.permisos.map(p => `<tr><td><a href="expediente.html?id=${p.estudiante.id}">${esc(nombre(p.estudiante))}</a></td><td><span class="estado ${p.tipo === 'uniforme' ? 'ok' : 'aviso'}">${esc(p.tipo_nombre)}</span></td>
      <td class="small">${esc(corta(p.desde))} a ${esc(corta(p.hasta))}</td><td class="small">${esc(p.motivo)}<br><span class="text-secondary">${esc(p.otorgado_por)}</span></td>
      <td class="text-end">${coord ? `<button class="btn btn-sm btn-outline-danger" data-anular="${p.id}">Anular</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="text-secondary">No hay permisos vigentes.</td></tr>';
    $('tabla-permisos').querySelectorAll('[data-anular]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('anular_permiso', { id: Number(b.dataset.anular) }); aviso('Permiso anulado.'); await permisos(); } catch (e) { errorAmigable(e); }
    }));
  }
  $('form-permiso').addEventListener('submit', async ev => {
    ev.preventDefault();
    const e = estudiantes.find(x => nombre(x) === $('pe-est').value);
    if (!e) { aviso('Elija el estudiante de la lista.', 'aviso'); return; }
    try { await Almacen.llamar('crear_permiso', { estudiante_id: e.id, tipo: $('pe-tipo').value, desde: $('pe-desde').value, hasta: $('pe-hasta').value, motivo: $('pe-motivo').value }); aviso('Permiso otorgado. Portería, docentes y el acudiente ya lo ven.'); $('pe-est').value = ''; $('pe-motivo').value = ''; await permisos(); }
    catch (er) { errorAmigable(er); }
  });

  async function tardes() {
    const r = await Almacen.llamar('tardes_recientes');
    $('tabla-tardes').innerHTML = r.tardes.map(n => `<tr><td class="small">${esc(corta(n.fecha))} · ${esc(n.hora)}</td><td>${esc(nombre(n.estudiante))}</td>
      <td>${n.estado === 'justificada' ? '<span class="estado ok">Justificada</span>' : '<span class="estado aviso">Falta leve (T)</span>'}</td>
      <td>${n.estado === 'justificada' ? `<span class="small">${esc(n.motivo_decision)}<br><span class="text-secondary">${esc(n.justificada_por || '')}</span></span>`
        : `<div class="input-group input-group-sm"><label class="visually-hidden" for="j-${n.id}">Excusa</label><input class="form-control" id="j-${n.id}" placeholder="Excusa presentada"><button class="btn btn-outline-success" data-justificar="${n.id}">Justificar</button></div>`}</td></tr>`).join('') || '<tr><td colspan="4" class="text-secondary">No hay llegadas tarde recientes.</td></tr>';
    $('tabla-tardes').querySelectorAll('[data-justificar]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('justificar_tarde', { id: Number(b.dataset.justificar), motivo: $('j-' + b.dataset.justificar).value }); aviso('Llegada tarde justificada.'); await tardes(); } catch (e) { errorAmigable(e); }
    }));
  }

  async function cambios() {
    const r = await Almacen.llamar('novedades_horario');
    $('lista-cambios').innerHTML = r.cambios.map(c => `<div class="panel mb-2 d-flex flex-wrap justify-content-between gap-2 align-items-center"><div><span class="estado ${c.tipo === 'entra_tarde' ? 'aviso' : 'info'}">${c.tipo === 'entra_tarde' ? 'Entra tarde' : 'Sale temprano'}</span>
      <strong class="ms-1">${esc(c.texto)}</strong><div class="small text-secondary">${esc(c.motivo)} · ${esc(c.creado_por)}</div></div>
      <button class="btn btn-sm btn-outline-danger" data-anular-c="${c.id}">Anular</button></div>`).join('') || '<div class="panel text-secondary">No hay cambios de horario próximos.</div>';
    $('lista-cambios').querySelectorAll('[data-anular-c]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('anular_novedad_horario', { id: Number(b.dataset.anularC) }); aviso('Cambio anulado.'); await cambios(); } catch (e) { errorAmigable(e); }
    }));
  }
  $('form-cambio').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { const r = await Almacen.llamar('crear_novedad_horario', { grupo_id: Number($('ca-grupo').value), fecha: $('ca-fecha').value, tipo: $('ca-tipo').value, bloque: Number($('ca-bloque').value), motivo: $('ca-motivo').value }); aviso(`Cambio guardado. Se avisó a ${r.avisos} familias.`); $('ca-motivo').value = ''; await cambios(); }
    catch (e) { errorAmigable(e); }
  });

  async function comunicados() {
    const r = await Almacen.llamar('comunicados');
    if (!$('co-tipo').options.length) $('co-tipo').innerHTML = Object.entries(r.tipos).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('lista-com').innerHTML = r.comunicados.map(c => `<div class="panel mb-2"><div class="d-flex flex-wrap justify-content-between gap-2"><strong>${esc(c.titulo)}</strong><span class="estado ${c.urgente ? 'alerta' : 'info'}">${esc(c.tipo_nombre)}</span></div>
      <div class="small text-secondary">${esc(fechaLarga(c.fecha))} · ${esc(c.autor)} · ${c.alcance === 'todos' ? 'Todas las familias' : c.alcance === 'sede' ? 'Sede ' + esc(c.sede) : 'Grupo ' + esc(c.grupo)}</div><p class="mb-0 mt-1">${esc(c.texto)}</p></div>`).join('') || '<div class="panel text-secondary">Sin comunicados.</div>';
  }
  $('co-alcance').addEventListener('change', () => { $('co-sede-c').hidden = $('co-alcance').value !== 'sede'; $('co-grupo-c').hidden = $('co-alcance').value !== 'grupo'; });
  $('form-com').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { const r = await Almacen.llamar('crear_comunicado', { tipo: $('co-tipo').value, alcance: $('co-alcance').value, sede: $('co-sede').value, grupo_id: Number($('co-grupo').value), titulo: $('co-titulo').value, texto: $('co-texto').value, urgente: $('co-urgente').checked }); aviso(`Comunicado enviado a las familias de ${r.estudiantes} estudiantes.`); $('form-com').reset(); await comunicados(); }
    catch (e) { errorAmigable(e); }
  });

  async function turnos() {
    const r = await Almacen.llamar('turnos');
    $('t-periodo').textContent = `Planeación del periodo ${r.periodo.numero}: del ${fechaLarga(r.periodo.inicio)} al ${fechaLarga(r.periodo.fin)}.`;
    const opciones = (sede, sel) => '<option value="">—</option>' + r.docentes.filter(d => d.sede_id === sede).map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('');
    $('tabla-turnos').innerHTML = `<thead><tr><th scope="col">Semana</th><th scope="col">Sede A (3 docentes)</th><th scope="col">Sede B (2 docentes)</th></tr></thead><tbody>${r.semanas.map(s => `<tr class="${s.actual ? 'table-warning' : ''}">
      <th scope="row" class="small text-nowrap">${esc(corta(s.semana))} a ${esc(corta(s.hasta))}${s.actual ? '<br><span class="estado aviso">Esta semana</span>' : ''}</th>
      ${s.sedes.map(x => `<td><div class="d-flex flex-wrap gap-1">${[0, 1, 2].slice(0, x.sede === 'A' ? 3 : 2).map(i => `<select class="form-select form-select-sm w-auto" aria-label="Sede ${x.sede}, semana ${s.semana}, docente ${i + 1}" data-semana="${s.semana}" data-sede="${x.sede}" ${coord ? '' : 'disabled'}>${opciones(x.sede, x.docentes[i])}</select>`).join('')}</div></td>`).join('')}</tr>`).join('')}</tbody>`;
    $('tabla-turnos').querySelectorAll('select').forEach(s => s.addEventListener('change', async () => {
      const sel = [...$('tabla-turnos').querySelectorAll(`select[data-semana="${s.dataset.semana}"][data-sede="${s.dataset.sede}"]`)].map(x => Number(x.value)).filter(Boolean);
      try { await Almacen.llamar('guardar_turno', { semana: s.dataset.semana, sede: s.dataset.sede, docentes: sel }); aviso('Turno guardado.'); } catch (e) { errorAmigable(e); await turnos(); }
    }));
  }
  $('btn-generar').addEventListener('click', async () => { try { await Almacen.llamar('generar_turnos'); aviso('Turnos repartidos para todo el periodo.'); await turnos(); } catch (e) { errorAmigable(e); } });

  try { await base(); await Promise.all([permisos(), tardes(), cambios(), comunicados(), turnos()]); if (location.hash) { const b = document.querySelector(`[data-bs-target="${location.hash}"]`); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); } }
  catch (e) { errorAmigable(e); }
})();
