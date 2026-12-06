/* Llamadas a la familia, salidas anticipadas autorizadas por coordinación y medicamentos. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  let u, estudiantes = [];
  try { u = await App.exigirRol('docente', 'coordinacion', 'secretaria', 'orientacion'); } catch (e) { return; }
  const nombre = e => `${e.nombres} ${e.apellidos} (${e.grupo})`;
  const ESTADO = { por_autorizar: ['aviso', 'Por autorizar'], autorizada: ['info', 'Autorizada: espera en portería'], salio: ['ok', 'Salió'], negada: ['gris', 'No autorizada'] };
  if (u.rol === 'docente') $('form-med').hidden = true;
  const buscar = v => estudiantes.find(x => nombre(x) === v);

  async function acudientesEn(inputId, selectId) {
    const e = buscar($(inputId).value); if (!e) return;
    const r = await Almacen.llamar('acudientes_estudiante', { id: e.id });
    $(selectId).innerHTML = r.acudientes.map(a => `<option value="${a.id}">${esc(a.nombre)} (${esc(a.parentesco)}) · ${esc(a.telefono || '')}</option>`).join('') + (selectId === 'me-quien' ? '<option value="">Otra persona</option>' : '');
  }
  $('ll-est').addEventListener('change', () => acudientesEn('ll-est', 'll-acu').catch(errorAmigable));
  $('me-est').addEventListener('change', () => acudientesEn('me-est', 'me-quien').catch(errorAmigable));

  async function cargar() {
    const r = await Almacen.llamar('salidas', { todas: $('ver-todas').checked });
    if (!$('ll-motivo').options.length) $('ll-motivo').innerHTML = Object.entries(r.motivos).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('lista-salidas').innerHTML = r.salidas.map(s => {
      const [c, t] = ESTADO[s.estado];
      let acc = '';
      if (s.estado === 'por_autorizar' && u.rol === 'coordinacion') acc = `<div class="row g-2 mt-1 align-items-end"><div class="col-sm-7"><label class="form-label small" for="ret-${s.id}">Se va con</label><select class="form-select form-select-sm" id="ret-${s.id}">${s.acudientes.map(a => `<option value="${a.id}">${esc(a.nombre)} (${esc(a.parentesco)}) · C. C. …${esc(a.documento_final)}</option>`).join('')}</select></div>
        <div class="col-sm-5 d-flex gap-1"><button class="btn btn-sm btn-success flex-fill" data-autorizar="${s.id}">Autorizar</button><button class="btn btn-sm btn-outline-danger" data-negar="${s.id}">No</button></div></div>`;
      else if (s.estado === 'por_autorizar') acc = '<div class="small text-secondary mt-1">Esperando la autorización de coordinación.</div>';
      return `<div class="border rounded p-2 mb-2 bg-white"><div class="d-flex flex-wrap justify-content-between gap-2"><strong>${esc(nombre(s.estudiante))}</strong><span class="estado ${c}">${t}</span></div>
        <div class="small">${esc(s.motivo_nombre)} · ${esc(fechaLarga(s.fecha))} · llamada ${esc(s.hora_llamada)} (${esc(s.solicitada_por)})</div>
        <div class="small text-secondary">${esc(s.detalle || '')}</div>
        ${s.retira ? `<div class="small mt-1"><i class="bi bi-person-check"></i> Se va con <strong>${esc(s.retira.nombre)}</strong> (${esc(s.retira.parentesco)}) · autorizó ${esc(s.autorizado_por)} a las ${esc(s.hora_autorizacion)}${s.hora_salida ? ` · <strong>salió a las ${esc(s.hora_salida)}</strong>, verificó ${esc(s.verificada_por)}` : ''}</div>` : ''}
        ${acc}</div>`;
    }).join('') || '<p class="text-secondary mb-0">No hay salidas.</p>';
    $('lista-salidas').querySelectorAll('[data-autorizar]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('autorizar_salida', { id: Number(b.dataset.autorizar), retira_id: Number($('ret-' + b.dataset.autorizar).value) }); aviso('Salida autorizada. Portería y la familia ya fueron avisadas.'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('lista-salidas').querySelectorAll('[data-negar]').forEach(b => b.addEventListener('click', async () => {
      try { await Almacen.llamar('autorizar_salida', { id: Number(b.dataset.negar), autoriza: false }); aviso('Salida no autorizada.'); await cargar(); } catch (e) { errorAmigable(e); }
    }));
    $('lista-llamadas').innerHTML = r.llamadas.map(l => `<div class="motivo-riesgo"><span class="pts text-secondary">${esc(l.hora)}</span><span><strong>${esc(nombre(l.estudiante))}</strong> · ${esc(l.motivo_nombre)} · ${esc(l.por)} llamó a ${esc(l.a)}${l.contesto ? '' : ' <span class="text-danger">(no contestó)</span>'}<br><span class="small">${esc(l.nota)}</span></span></div>`).join('') || '<p class="text-secondary mb-0">Sin llamadas.</p>';
    $('lista-med').innerHTML = r.medicamentos.map(m => `<div class="motivo-riesgo"><span class="pts text-secondary">${esc(m.hora)}</span><span><strong>${esc(nombre(m.estudiante))}</strong>: ${esc(m.medicamento)}, lo trajo ${esc(m.quien)} (${esc(fechaLarga(m.fecha))}). <span class="small text-secondary">${esc(m.entrega)} Registró ${esc(m.registrado_por)}.</span></span></div>`).join('') || '<p class="text-secondary mb-0">Sin registros.</p>';
  }

  $('form-llamada').addEventListener('submit', async ev => {
    ev.preventDefault();
    const e = buscar($('ll-est').value); if (!e) { aviso('Elija el estudiante de la lista.', 'aviso'); return; }
    try {
      const r = await Almacen.llamar('registrar_llamada', { estudiante_id: e.id, acudiente_id: Number($('ll-acu').value), motivo: $('ll-motivo').value, contesto: document.querySelector('[name=ll-contesto]:checked').value, nota: $('ll-nota').value, solicita_salida: $('ll-salida').checked, viene: $('ll-viene').value });
      aviso(r.salida_id ? 'Llamada guardada. Coordinación recibió la solicitud de salida.' : 'Llamada guardada.'); $('form-llamada').reset(); await cargar();
    } catch (er) { errorAmigable(er); }
  });
  $('form-med').addEventListener('submit', async ev => {
    ev.preventDefault();
    const e = buscar($('me-est').value); if (!e) { aviso('Elija el estudiante de la lista.', 'aviso'); return; }
    try { await Almacen.llamar('registrar_medicamento', { estudiante_id: e.id, acudiente_id: Number($('me-quien').value), quien: $('me-quien').value ? '' : 'Otra persona', medicamento: $('me-med').value }); aviso('Medicamento registrado.'); $('form-med').reset(); await cargar(); }
    catch (er) { errorAmigable(er); }
  });
  $('ver-todas').addEventListener('change', () => cargar().catch(errorAmigable));
  try {
    estudiantes = (await Almacen.llamar(u.rol === 'docente' || u.rol === 'orientacion' ? 'riesgo' : 'estudiantes')).estudiantes;
    $('lista-est').innerHTML = estudiantes.map(e => `<option value="${esc(nombre(e))}">`).join('');
    await cargar();
  } catch (e) { errorAmigable(e); }
})();
