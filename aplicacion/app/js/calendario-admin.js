/* Calendario escolar y años lectivos: periodos, recesos, festivos, horas de clase y paso al año siguiente. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  let u, cal;
  try { u = await App.exigirRol('secretaria', 'coordinacion'); } catch (e) { return; }
  const corta = f => new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

  async function cargar() {
    cal = await Almacen.llamar('calendario');
    $('sub-cal').textContent = `Año lectivo ${cal.anio_activo}`;
    const h = cal.hoy;
    $('hoy-cal').innerHTML = `<div class="destacado ${h.hayClase ? 'verde' : 'azul'} my-0"><strong>Hoy, ${esc(fechaLarga(Almacen.hoy()))}:</strong> ${h.hayClase ? `hay clase · periodo ${h.periodo.numero} · ${h.jornada_unica ? 'con' : 'sin'} jornada única` : esc(h.motivo)}.</div>`;
    $('lista-periodos').innerHTML = cal.periodos.map(p => `<div class="col-md-6 col-xl-3"><form class="panel h-100" data-periodo="${p.numero}" novalidate>
      <h2 class="h5">Periodo ${p.numero}</h2>
      <p class="small mb-2"><span class="estado ${p.semanas === (p.numero === 4 ? 8 : 10) ? 'ok' : 'aviso'}">${p.semanas} semanas de clase</span> <span class="estado info">${p.dias_clase} días</span></p>
      <label class="form-label small" for="pi-${p.numero}">Inicio</label><input type="date" class="form-control form-control-sm mb-2" id="pi-${p.numero}" value="${p.inicio}">
      <label class="form-label small" for="pf-${p.numero}">Cierre</label><input type="date" class="form-control form-control-sm mb-2" id="pf-${p.numero}" value="${p.fin}">
      <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" role="switch" id="pj-${p.numero}" ${p.jornada_unica !== false ? 'checked' : ''}><label class="form-check-label small" for="pj-${p.numero}">Jornada única</label></div>
      <button class="btn btn-sm btn-primary w-100"><i class="bi bi-save"></i> Guardar</button></form></div>`).join('');
    document.querySelectorAll('[data-periodo]').forEach(f => f.addEventListener('submit', async ev => {
      ev.preventDefault(); const n = f.dataset.periodo;
      try { await Almacen.llamar('guardar_periodo', { numero: Number(n), inicio: $('pi-' + n).value, fin: $('pf-' + n).value, jornada_unica: $('pj-' + n).checked }); aviso(`Periodo ${n} guardado.`); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('sc-sede').innerHTML = '<option value="">Todas</option>' + cal.sedes.map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('');
    $('tabla-sinclase').innerHTML = cal.dias_sin_clase.map(x => `<tr><td>${esc(corta(x.desde))}${x.hasta !== x.desde ? ' a ' + esc(corta(x.hasta)) : ''}</td><td><span class="estado ${x.tipo === 'receso' ? 'info' : 'aviso'}">${x.tipo === 'receso' ? 'Receso' : 'Sin clase'}</span></td><td>${esc(x.motivo)}</td><td>${x.sede_id ? 'Sede ' + esc(x.sede_id) : 'Todas'}</td>
      <td class="text-end"><button class="btn btn-sm btn-outline-danger" data-borrar="${x.id}" aria-label="Quitar ${esc(x.motivo)}"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="5" class="text-secondary">No hay recesos registrados.</td></tr>';
    $('tabla-sinclase').querySelectorAll('[data-borrar]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('borrar_dia_sin_clase', { id: Number(b.dataset.borrar) }); aviso('Quitado del calendario.'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('tabla-festivos').innerHTML = cal.festivos.map(x => `<tr><td>${esc(new Date(x.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }))}</td><td>${esc(x.nombre)}</td></tr>`).join('');
    pintarBloques();
    await anios();
  }

  // ---------- Horas de clase editables por nivel ----------
  function filaHora(i, a, z, ultima) {
    return `<tr><th scope="row" class="small text-nowrap">${i + 1}.ª</th>
      <td><input type="time" class="form-control form-control-sm" data-ini value="${a}" aria-label="Inicio de la hora ${i + 1}"></td>
      <td><input type="time" class="form-control form-control-sm" data-fin value="${z}" aria-label="Final de la hora ${i + 1}"></td>
      <td class="text-end"><button type="button" class="btn btn-sm btn-link text-danger p-0" data-quitar-hora aria-label="Quitar hora ${i + 1}"><i class="bi bi-x-lg"></i></button></td></tr>`;
  }
  function pintarBloques() {
    $('lista-bloques').innerHTML = Object.entries(cal.bloques).map(([nivel, b]) => `<div class="col-lg-4"><form class="panel h-100" data-nivel="${nivel}" novalidate>
      <div class="d-flex justify-content-between align-items-center gap-2"><h2 class="h6 mb-0">${esc(cal.niveles[nivel])}</h2>${cal.ajustados.includes(nivel) ? '<span class="estado aviso">Ajustado</span>' : '<span class="estado gris">Inducción</span>'}</div>
      <table class="table table-sm align-middle mt-2 mb-1"><thead><tr><th scope="col">Hora</th><th scope="col">Inicia</th><th scope="col">Termina</th><th scope="col"><span class="visually-hidden">Quitar</span></th></tr></thead>
      <tbody data-horas>${b.bloques.map(([a, z], i) => filaHora(i, a, z)).join('')}</tbody></table>
      <button type="button" class="btn btn-sm btn-outline-primary mb-3" data-agregar-hora><i class="bi bi-plus-lg"></i> Agregar hora</button>
      <p class="small text-secondary mb-2">La última hora solo se dicta con jornada única. En primaria, si el descanso queda dentro de una hora, esa hora queda partida.</p>
      <div class="row g-2">
        <div class="col-6"><label class="form-label small mb-0" for="dd-${nivel}">Descanso desde</label><input type="time" class="form-control form-control-sm" id="dd-${nivel}" value="${b.descanso[0]}"></div>
        <div class="col-6"><label class="form-label small mb-0" for="dh-${nivel}">Descanso hasta</label><input type="time" class="form-control form-control-sm" id="dh-${nivel}" value="${b.descanso[1]}"></div>
        <div class="col-6"><label class="form-label small mb-0" for="sc-${nivel}">Salida con jornada única</label><input type="time" class="form-control form-control-sm" id="sc-${nivel}" value="${b.salida.con}"></div>
        <div class="col-6"><label class="form-label small mb-0" for="ss-${nivel}">Salida sin jornada única</label><input type="time" class="form-control form-control-sm" id="ss-${nivel}" value="${b.salida.sin}"></div>
      </div>
      <div class="d-flex flex-wrap gap-2 mt-3"><button class="btn btn-sm btn-primary"><i class="bi bi-save"></i> Guardar</button>${cal.ajustados.includes(nivel) ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-restablecer>Volver a las de la inducción</button>' : ''}</div>
    </form></div>`).join('');
    document.querySelectorAll('[data-nivel]').forEach(f => {
      const nivel = f.dataset.nivel; const cuerpo = f.querySelector('[data-horas]');
      const renumerar = () => cuerpo.querySelectorAll('tr').forEach((tr, i) => { tr.querySelector('th').textContent = `${i + 1}.ª`; });
      cuerpo.addEventListener('click', ev => { const b = ev.target.closest('[data-quitar-hora]'); if (b) { if (cuerpo.querySelectorAll('tr').length > 1) { b.closest('tr').remove(); renumerar(); } } });
      f.querySelector('[data-agregar-hora]').addEventListener('click', () => {
        const filas = cuerpo.querySelectorAll('tr'); const ult = filas[filas.length - 1];
        const ini = ult ? ult.querySelector('[data-fin]').value : '07:00';
        const [h, m] = ini.split(':').map(Number); const fin = new Date(2000, 0, 1, h, m + 55);
        cuerpo.insertAdjacentHTML('beforeend', filaHora(filas.length, ini, `${String(fin.getHours()).padStart(2, '0')}:${String(fin.getMinutes()).padStart(2, '0')}`));
      });
      const r = f.querySelector('[data-restablecer]');
      if (r) r.addEventListener('click', async () => { try { await Almacen.llamar('restablecer_bloques', { nivel }); aviso('Se restablecieron las horas de la inducción.'); await cargar(); } catch (e) { errorAmigable(e); } });
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        const bloques = [...cuerpo.querySelectorAll('tr')].map(tr => [tr.querySelector('[data-ini]').value, tr.querySelector('[data-fin]').value]);
        try {
          const x = await Almacen.llamar('guardar_bloques', { nivel, bloques, descanso: [$('dd-' + nivel).value, $('dh-' + nivel).value], salida: { con: $('sc-' + nivel).value, sin: $('ss-' + nivel).value } });
          aviso(`Horas de ${cal.niveles[nivel].toLowerCase()} guardadas.${x.sobran ? ` Hay ${x.sobran} clases del horario en horas que ya no existen: revíselas en "Docentes y horarios".` : ''}`, x.sobran ? 'aviso' : 'ok');
          await cargar();
        } catch (e) { errorAmigable(e); }
      });
    });
  }

  async function anios() {
    const r = await Almacen.llamar('anios');
    const ESTADOS = { activo: 'Activo', promovido: 'Promovido', reprobado: 'Reprobado', graduado: 'Graduado', no_continua: 'No continuó', retirado: 'Retirado' };
    $('lista-anios').innerHTML = r.anios.slice().reverse().map(a => `<div class="border rounded p-2 mb-2"><div class="d-flex justify-content-between"><strong>${a.anio}</strong><span class="estado ${a.estado === 'activo' ? 'ok' : 'gris'}">${a.estado === 'activo' ? 'En curso' : 'Cerrado'}</span></div>
      <div class="small text-secondary">${a.matriculas} matrículas · ${Object.entries(a.por_estado).map(([k, v]) => `${v} ${(ESTADOS[k] || k).toLowerCase()}`).join(', ')}</div></div>`).join('');
    const v = r.vista_previa;
    $('panel-nuevo-anio').innerHTML = `<h2 class="h6">Iniciar el año lectivo ${v.anio_nuevo}</h2>
      <p class="small">Al iniciar el año, cada estudiante activo pasa al grado siguiente con la misma sección, los de 11.° quedan graduados y los casos abiertos se cierran por fin de año. Todo el historial de ${r.activo} queda guardado para consultar. Después se carga el Consolidado del nuevo año para crear a los estudiantes nuevos y marcar a quienes no continúan.</p>
      <p class="small mb-2">Antes de iniciar, marque a quien <strong>reprobó</strong> (se queda en el mismo grado y queda como repitente) o <strong>no continúa</strong>. Los demás se promueven solos.</p>
      <div class="accordion mb-3" id="acc-grupos">${v.grupos.map((g, i) => {
        const marcados = g.estudiantes.filter(e => e.resultado === 'reprobado' || e.resultado === 'no_continua').length;
        return `<div class="accordion-item"><h3 class="accordion-header"><button class="accordion-button collapsed py-2" type="button" data-bs-toggle="collapse" data-bs-target="#ag-${i}" aria-expanded="false" aria-controls="ag-${i}">
          <span class="fw-semibold me-2">${esc(g.grupo)}</span> → ${esc(g.pasa_a || g.grupo)} · ${g.estudiantes.length} estudiantes${marcados ? ` <span class="estado aviso ms-2">${marcados} marcado(s)</span>` : ''}</button></h3>
          <div id="ag-${i}" class="accordion-collapse collapse" data-bs-parent="#acc-grupos"><div class="accordion-body p-2"><table class="table table-sm mb-0 align-middle"><tbody>${g.estudiantes.map(e => `<tr><td class="small">${esc(e.nombre)}</td><td class="text-end">${e.resultado === 'graduado' ? '<span class="estado ok">Se gradúa</span>' : `<label class="visually-hidden" for="pr-${e.id}">Resultado de ${esc(e.nombre)}</label><select class="form-select form-select-sm w-auto d-inline-block" id="pr-${e.id}" data-promocion="${e.id}" ${u.rol === 'secretaria' ? '' : 'disabled'}><option value="promovido" ${e.resultado === 'promovido' ? 'selected' : ''}>Promovido${e.va_a && e.resultado === 'promovido' ? ' a ' + esc(e.va_a) : ''}</option><option value="reprobado" ${e.resultado === 'reprobado' ? 'selected' : ''}>Reprobó: repite ${esc(g.grupo)}</option><option value="no_continua" ${e.resultado === 'no_continua' ? 'selected' : ''}>No continúa</option></select>`}</td></tr>`).join('')}</tbody></table></div></div></div>`;
      }).join('')}</div>
      <p class="small">Después de iniciar el año puede cargar el Consolidado nuevo en "Carga masiva": actualiza grupo y sede de cada estudiante por su código, crea a los nuevos y, si lo marca, deja como "no continuó" a quien no venga en el archivo. También puede corregir a un estudiante desde su ficha.</p>
      ${u.rol === 'secretaria' ? `<div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="confirmar-anio"><label class="form-check-label small" for="confirmar-anio">Entiendo que el año ${r.activo} se cierra y no se puede deshacer.</label></div>
      <button class="btn btn-danger btn-sm" id="btn-iniciar"><i class="bi bi-calendar-plus"></i> Iniciar año ${v.anio_nuevo}</button>
      <p class="small text-secondary mt-2 mb-0">En la demostración puede volver al estado inicial con "Reiniciar datos".</p>` : '<p class="small text-secondary mb-0">Solo secretaría académica inicia el año.</p>'}`;
    document.querySelectorAll('[data-promocion]').forEach(s => s.addEventListener('change', async () => {
      try { await Almacen.llamar('marcar_promocion', { id: Number(s.dataset.promocion), resultado: s.value }); aviso('Marcado.'); } catch (e) { errorAmigable(e); }
    }));
    const b = $('btn-iniciar');
    if (b) b.addEventListener('click', async () => {
      if (!$('confirmar-anio').checked) { aviso('Marque la casilla de confirmación.', 'aviso'); return; }
      try { const x = await Almacen.llamar('iniciar_anio', { confirmar: true }); aviso(`Año ${x.anio} iniciado: ${x.resumen.promovido || 0} promovidos, ${x.resumen.reprobado || 0} repiten, ${x.resumen.no_continua || 0} no continúan y ${x.resumen.graduado || 0} graduados.`); await cargar(); } catch (e) { errorAmigable(e); }
    });
  }

  $('form-sinclase').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { await Almacen.llamar('agregar_dia_sin_clase', { desde: $('sc-desde').value, hasta: $('sc-hasta').value || $('sc-desde').value, tipo: $('sc-tipo').value, sede_id: $('sc-sede').value, motivo: $('sc-motivo').value }); $('form-sinclase').reset(); aviso('Agregado al calendario.'); await cargar(); }
    catch (e) { errorAmigable(e); }
  });
  try { await cargar(); } catch (e) { errorAmigable(e); }
})();
