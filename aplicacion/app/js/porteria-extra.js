/* Portería: quién registra (docente de turno o celador), cambios y permisos del día,
   salidas autorizadas con verificación de cédula, medicamentos y datos del estudiante escaneado. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  const s = await Almacen.llamar('sesion').catch(() => ({}));
  const u = s.usuario; if (!u || !['porteria', 'coordinacion', 'secretaria'].includes(u.rol)) return;
  let estudiantes = [];

  // ---------- Quién registra ----------
  async function turno() {
    const t = await Almacen.llamar('turno_hoy');
    const actual = t.actual;
    const botones = (lista, tipo) => lista.map(p => `<button class="btn btn-sm ${actual && actual.tipo === tipo && actual.id === p.id ? 'btn-primary' : 'btn-outline-primary'}" data-turno="${tipo}|${p.id}">${esc(p.nombre)}</button>`).join('');
    const fase = t.cerrado ? 'celadores' : 'docentes';
    $('porteria-turno').innerHTML = `<div class="panel py-2 d-flex flex-wrap gap-2 align-items-center">
      <span class="fw-semibold"><i class="bi bi-person-badge"></i> ${actual ? `Registra: <span class="text-primary">${esc(actual.nombre)}</span>` : '¿Quién está registrando?'}</span>
      <span class="small text-secondary">${fase === 'docentes' ? `Docentes de turno de la semana (Sede ${esc(t.sede)}):` : 'Ingreso cerrado. Celaduría:'}</span>
      ${fase === 'docentes' ? (t.docentes.length ? botones(t.docentes, 'docente') : '<span class="small text-secondary">Coordinación no ha cargado el turno de esta semana.</span>') : botones(t.celadores, 'celador')}
      ${fase === 'docentes' ? `<details class="small ms-auto"><summary>Soy celador</summary><div class="d-flex gap-1 mt-1">${botones(t.celadores, 'celador')}</div></details>` : ''}
    </div>`;
    if (!actual && u.rol === 'porteria') $('porteria-turno').querySelector('.panel').classList.add('border-warning');
    $('porteria-turno').querySelectorAll('[data-turno]').forEach(b => b.addEventListener('click', async () => {
      const [tipo, id] = b.dataset.turno.split('|');
      try { const r = await Almacen.llamar('elegir_turno', { tipo, id: Number(id) }); aviso(`Desde ahora los registros quedan a nombre de ${r.nombre}.`); await turno(); } catch (e) { errorAmigable(e); }
    }));
  }

  // ---------- Lo que portería debe saber hoy ----------
  async function hoy() {
    const r = await Almacen.llamar('hoy_info', {});
    const partes = [];
    if (!r.info.hayClase) partes.push(`<div class="destacado azul my-0 mb-2"><i class="bi bi-calendar-x"></i> <strong>Hoy no hay clase:</strong> ${esc(r.info.motivo)}.</div>`);
    r.cambios.forEach(c => partes.push(`<div class="destacado ${c.tipo === 'entra_tarde' ? '' : 'azul'} my-0 mb-2 small"><i class="bi bi-clock-history"></i> <strong>${esc(c.texto)}</strong> ${c.tipo === 'entra_tarde' ? 'No marque llegada tarde a este grupo antes de esa hora.' : ''} <span class="text-secondary">(${esc(c.motivo)})</span></div>`));
    if (r.permisos.length) partes.push(`<details class="panel py-2 mb-2"><summary class="small fw-semibold"><i class="bi bi-patch-check"></i> ${r.permisos.length} permiso(s) vigente(s) de coordinación</summary>
      <ul class="small mb-0 mt-2">${r.permisos.map(p => `<li><strong>${esc(p.estudiante.nombres)} ${esc(p.estudiante.apellidos)}</strong> (${esc(p.estudiante.grupo)}): ${esc(p.tipo_nombre.toLowerCase())} hasta el ${esc(p.hasta)}. ${esc(p.motivo)}</li>`).join('')}</ul></details>`);
    $('porteria-hoy').innerHTML = partes.join('');
  }

  // ---------- Salidas autorizadas ----------
  async function salidas() {
    const r = await Almacen.llamar('salidas', {});
    const lista = r.salidas.filter(x => ['autorizada', 'por_autorizar', 'salio'].includes(x.estado));
    $('porteria-salidas').innerHTML = lista.length ? lista.map(x => {
      if (x.estado === 'por_autorizar') return `<div class="border rounded p-2 mb-2 small"><strong>${esc(x.estudiante.nombres)} ${esc(x.estudiante.apellidos)}</strong> (${esc(x.estudiante.grupo)})<br><span class="estado aviso">Esperando autorización de coordinación</span><div class="text-secondary">No lo deje salir todavía.</div></div>`;
      if (x.estado === 'salio') return `<div class="border rounded p-2 mb-2 small text-secondary"><strong>${esc(x.estudiante.nombres)} ${esc(x.estudiante.apellidos)}</strong> salió a las ${esc(x.hora_salida)} con ${esc(x.retira.nombre)}.</div>`;
      return `<form class="border border-primary rounded p-2 mb-2 small" data-salida="${x.id}" novalidate><strong>${esc(x.estudiante.nombres)} ${esc(x.estudiante.apellidos)}</strong> (${esc(x.estudiante.grupo)})
        <div>${esc(x.motivo_nombre)} · autorizó ${esc(x.autorizado_por)}</div>
        <div class="mt-1">Solo puede retirarlo: <strong>${esc(x.retira.nombre)}</strong> (${esc(x.retira.parentesco)})</div>
        <div class="input-group input-group-sm mt-2"><label class="visually-hidden" for="ced-${x.id}">Cédula de quien retira</label><input class="form-control" id="ced-${x.id}" inputmode="numeric" placeholder="Cédula de quien retira"><button class="btn btn-primary">Verificar y dar salida</button></div></form>`;
    }).join('') : '<p class="small text-secondary mb-0">No hay salidas anticipadas hoy.</p>';
    $('porteria-salidas').querySelectorAll('[data-salida]').forEach(f => f.addEventListener('submit', async ev => {
      ev.preventDefault();
      try { const r2 = await Almacen.llamar('registrar_salida', { id: Number(f.dataset.salida), documento: $('ced-' + f.dataset.salida).value.trim() }); aviso(`Salida registrada a las ${r2.hora}. La familia recibió el aviso.`); await salidas(); } catch (e) { errorAmigable(e); }
    }));
  }

  // ---------- Estudiante escaneado: permisos y salida del día ----------
  document.addEventListener('colyarima:ultimo', ev => {
    const est = ev.detail; const partes = [];
    // Foto grande para que el docente de turno confirme que es el estudiante.
    const av = $('u-avatar');
    if (est.foto) { av.classList.add('foto-grande'); av.style.background = ''; av.innerHTML = `<img src="${est.foto}" alt="Foto de ${esc(est.nombres)}">`; }
    else av.classList.remove('foto-grande');
    (est.permisos || []).forEach(p => partes.push(`<span class="estado ok"><i class="bi bi-patch-check-fill"></i> Permiso de ${esc(p.tipo_nombre.toLowerCase())} hasta el ${esc(p.hasta)}</span>`));
    if (est.hora_limite && est.hora_limite > (window.COLYARIMA_CONFIG || {}).horaIngreso) partes.push(`<span class="estado info"><i class="bi bi-clock"></i> Su grupo entra hoy a las ${esc(est.hora_limite)}</span>`);
    if (est.salida && est.salida.estado === 'autorizada') partes.push(`<span class="estado alerta"><i class="bi bi-box-arrow-right"></i> Salida autorizada con ${esc(est.salida.retira)}</span>`);
    $('u-extra').innerHTML = partes.join(' ');
    // Botones que no aplican por permiso.
    document.querySelectorAll('.btn-novedad').forEach(b => {
      const con = (est.permisos || []).some(p => p.tipo === b.dataset.tipo || (p.tipo === 'uniforme' && b.dataset.tipo === 'uniforme'));
      b.disabled = con; b.title = con ? 'Tiene permiso de coordinación' : '';
    });
  });

  // ---------- Medicamentos ----------
  $('mp-est').addEventListener('change', async () => {
    const e = encontrar($('mp-est').value); if (!e) return;
    try { const r = await Almacen.llamar('acudientes_estudiante', { id: e.id }); $('mp-quien').innerHTML = r.acudientes.map(a => `<option value="${a.id}">${esc(a.nombre)} (${esc(a.parentesco)})</option>`).join('') + '<option value="">Otra persona</option>'; } catch (er) { errorAmigable(er); }
  });
  function encontrar(v) { return estudiantes.find(e => `${e.apellidos} ${e.nombres} · ${e.grupo} · ${e.codigo}` === v || `${e.nombres} ${e.apellidos}` === v); }
  $('form-med-p').addEventListener('submit', async ev => {
    ev.preventDefault();
    const e = encontrar($('mp-est').value); if (!e) { aviso('Elija el estudiante de la lista.', 'aviso'); return; }
    try { await Almacen.llamar('registrar_medicamento', { estudiante_id: e.id, acudiente_id: Number($('mp-quien').value), quien: $('mp-quien').value ? '' : 'Otra persona', medicamento: $('mp-med').value }); bootstrap.Modal.getInstance($('modal-med')).hide(); $('form-med-p').reset(); aviso('Medicamento registrado. La familia recibió la constancia.'); }
    catch (er) { errorAmigable(er); }
  });

  // El cierre del ingreso cambia el turno a celaduría.
  const cerrar = $('btn-cerrar'); if (cerrar) cerrar.addEventListener('click', () => setTimeout(() => turno().catch(() => {}), 800));
  try {
    estudiantes = (await Almacen.llamar('estudiantes')).estudiantes;
    await Promise.all([turno(), hoy(), salidas()]);
    setInterval(() => salidas().catch(() => {}), 30000);
  } catch (e) { errorAmigable(e); }
})();
