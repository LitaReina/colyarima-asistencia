/* Docentes, carga académica, directores de grupo y horario semanal de cada grupo. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
  let u, datos, horario;
  try { u = await App.exigirRol('secretaria', 'coordinacion'); } catch (e) { return; }
  if (u.rol !== 'secretaria') document.querySelectorAll('[data-solo-sec]').forEach(x => { x.hidden = true; });
  const modalDoc = new bootstrap.Modal($('modal-doc'));
  const ACCESO = { activo: ['ok', 'Cuenta activa'], sin_activar: ['gris', 'Sin activar'], codigo_pendiente: ['aviso', 'Código entregado'] };

  async function cargar() {
    datos = await Almacen.llamar('docentes_admin');
    const sec = u.rol === 'secretaria';
    $('tabla-docentes').innerHTML = datos.docentes.map(d => {
      const [c, t] = ACCESO[d.acceso] || ACCESO.activo;
      return `<tr><td><strong>${esc(d.nombre)}</strong><br><small class="text-secondary">${esc(d.usuario)}${d.documento ? ' · C. C. ' + esc(d.documento) : ''}</small></td><td>${esc(d.sede_id || '—')}</td>
        <td class="small">${d.carga.length ? `${d.horas} h · ${d.carga.length} asignaciones` : '<span class="text-secondary">Sin carga</span>'}</td><td>${d.director_de.map(g => `<span class="estado info">${esc(g)}</span>`).join(' ') || '—'}</td>
        <td><span class="estado ${c}">${t}</span></td>
        <td class="text-end text-nowrap">${sec ? `<button class="btn btn-sm btn-outline-primary me-1" data-editar="${d.id}" aria-label="Editar ${esc(d.nombre)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-outline-secondary" data-codigo="${d.id}"><i class="bi bi-key"></i> Código</button>` : ''}</td></tr>`;
    }).join('');
    $('tabla-docentes').querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => abrirDoc(Number(b.dataset.editar))));
    $('tabla-docentes').querySelectorAll('[data-codigo]').forEach(b => b.addEventListener('click', async () => {
      try { const r = await Almacen.llamar('generar_codigo', { id: Number(b.dataset.codigo) }); aviso(`Código de activación: ${r.codigo} (usuario ${r.usuario}). Vence el ${r.vence}. Entréguelo al docente; no se volverá a mostrar.`, 'info'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('c-docente').innerHTML = datos.docentes.map(d => `<option value="${d.id}">${esc(d.nombre)}</option>`).join('');
    $('c-grupo').innerHTML = datos.grupos.map(g => `<option value="${g.id}">${esc(g.nombre)} · Sede ${esc(g.sede)}</option>`).join('');
    const asigs = [...new Set(datos.docentes.flatMap(d => d.carga.map(c => c.asignatura)))].sort();
    $('lista-asig').innerHTML = asigs.map(a => `<option value="${esc(a)}">`).join('');
    $('carga-grupos').innerHTML = datos.grupos.map(g => {
      const filas = datos.docentes.flatMap(d => d.carga.filter(c => c.grupo_id === g.id).map(c => ({ ...c, docente: d.nombre }))).sort((a, b) => a.asignatura.localeCompare(b.asignatura));
      const total = filas.reduce((s, c) => s + (c.intensidad || 0), 0);
      return `<div class="col-lg-6"><div class="panel h-100"><div class="d-flex justify-content-between flex-wrap gap-2 align-items-center"><h2 class="h6 mb-0">${esc(g.nombre)} · Sede ${esc(g.sede)}</h2><span class="estado info">${total} h semanales</span></div>
        <div class="d-flex align-items-center gap-2 my-2"><label class="small fw-semibold" for="dir-${g.id}">Director(a) de grupo</label><select class="form-select form-select-sm w-auto" id="dir-${g.id}" data-director="${g.id}" ${sec ? '' : 'disabled'}><option value="">Sin asignar</option>${datos.docentes.map(d => `<option value="${d.id}" ${Number(datos.directores[g.id]) === d.id ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></div>
        <table class="table table-sm mb-0"><tbody>${filas.map(c => `<tr><td>${esc(c.asignatura)}</td><td class="small">${esc(c.docente)}</td><td class="small">${c.intensidad || '—'} h</td><td class="text-end">${sec ? `<button class="btn btn-sm btn-link text-danger p-0" data-quitar="${g.id}|${esc(c.asignatura)}" aria-label="Quitar ${esc(c.asignatura)}"><i class="bi bi-x-lg"></i></button>` : ''}</td></tr>`).join('') || '<tr><td class="text-secondary">Sin carga</td></tr>'}</tbody></table></div></div>`;
    }).join('');
    $('carga-grupos').querySelectorAll('[data-director]').forEach(s => s.addEventListener('change', async () => {
      try { await Almacen.llamar('asignar_director', { grupo_id: Number(s.dataset.director), docente_id: s.value ? Number(s.value) : null }); aviso('Director de grupo actualizado.'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('carga-grupos').querySelectorAll('[data-quitar]').forEach(b => b.addEventListener('click', async () => {
      const [g, a] = b.dataset.quitar.split('|');
      try { await Almacen.llamar('borrar_carga', { grupo_id: Number(g), asignatura: a }); aviso(`${a} quitada de la carga y del horario.`); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    if (!$('h-grupo').options.length) $('h-grupo').innerHTML = datos.grupos.map(g => `<option value="${g.id}">${esc(g.nombre)} · Sede ${esc(g.sede)}</option>`).join('');
    await cargarHorario();
  }

  async function cargarHorario() {
    horario = await Almacen.llamar('horario_grupo', { grupo_id: Number($('h-grupo').value) });
    const celda = (dia, b) => horario.celdas.find(c => c.dia === dia && c.bloque === b);
    const opciones = sel => '<option value="">—</option>' + horario.carga.map(c => `<option ${c.asignatura === sel ? 'selected' : ''}>${esc(c.asignatura)}</option>`).join('');
    $('tabla-horario').innerHTML = `<thead><tr><th scope="col">Hora</th>${[1, 2, 3, 4, 5].map(d => `<th scope="col">${DIAS[d]}</th>`).join('')}</tr></thead><tbody>${horario.bloques.map(([a, z], i) => `<tr><th scope="row" class="small text-nowrap">${i + 1}.ª<br><span class="fw-normal">${a}–${z}</span></th>${[1, 2, 3, 4, 5].map(d => { const c = celda(d, i + 1); return `<td><label class="visually-hidden" for="h-${d}-${i + 1}">${DIAS[d]} hora ${i + 1}</label><select class="form-select form-select-sm" id="h-${d}-${i + 1}" data-dia="${d}" data-bloque="${i + 1}" ${u.rol === 'secretaria' ? '' : 'disabled'}>${opciones(c && c.asignatura)}</select>${c ? `<div class="small text-secondary text-truncate" style="max-width:9rem">${esc(c.docente || '')}</div>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
    resumen();
    $('tabla-horario').querySelectorAll('select').forEach(s => s.addEventListener('change', resumen));
  }
  function resumen() {
    const usadas = {}; $('tabla-horario').querySelectorAll('select').forEach(s => { if (s.value) usadas[s.value] = (usadas[s.value] || 0) + 1; });
    $('h-resumen').innerHTML = `<span class="small fw-semibold">${esc(horario.nivel)}:</span> ` + horario.carga.map(c => { const n = usadas[c.asignatura] || 0; const ok = !c.intensidad || n === c.intensidad; return `<span class="estado ${ok ? 'ok' : 'aviso'} me-1 mb-1">${esc(c.asignatura)} ${n}/${c.intensidad || '?'} h</span>`; }).join('');
  }
  $('h-grupo').addEventListener('change', () => cargarHorario().catch(errorAmigable));
  $('btn-guardar-horario').addEventListener('click', async () => {
    const celdas = [...$('tabla-horario').querySelectorAll('select')].filter(s => s.value).map(s => ({ dia: Number(s.dataset.dia), bloque: Number(s.dataset.bloque), asignatura: s.value }));
    try { const r = await Almacen.llamar('guardar_horario', { grupo_id: Number($('h-grupo').value), celdas }); aviso(`Horario guardado: ${r.horas} horas.`); await cargar(); } catch (e) { errorAmigable(e); }
  });

  function abrirDoc(id) {
    const d = datos.docentes.find(x => x.id === id);
    $('form-doc').reset(); $('d-id').value = d ? d.id : '';
    $('t-mdoc').textContent = d ? `Editar a ${d.nombre}` : 'Nuevo docente';
    $('d-sede').innerHTML = datos.sedes.map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('');
    if (d) { $('d-nombre').value = d.nombre; $('d-doc').value = d.documento || ''; $('d-sede').value = d.sede_id || 'A'; $('d-correo').value = d.correo || ''; }
    modalDoc.show();
  }
  $('btn-nuevo-doc').addEventListener('click', () => abrirDoc(0));
  $('form-doc').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { const r = await Almacen.llamar('guardar_docente', { id: $('d-id').value || null, nombre: $('d-nombre').value, documento: $('d-doc').value, sede_id: $('d-sede').value, correo: $('d-correo').value }); modalDoc.hide(); aviso(r.nuevo ? 'Docente creado. Genere su código de activación.' : 'Cambios guardados.'); await cargar(); }
    catch (e) { errorAmigable(e); }
  });
  $('form-carga').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { await Almacen.llamar('guardar_carga', { docente_id: Number($('c-docente').value), grupo_id: Number($('c-grupo').value), asignatura: $('c-asig').value, intensidad: Number($('c-horas').value) }); aviso('Carga asignada.'); $('c-asig').value = ''; await cargar(); }
    catch (e) { errorAmigable(e); }
  });
  try { await cargar(); } catch (e) { errorAmigable(e); }
})();
