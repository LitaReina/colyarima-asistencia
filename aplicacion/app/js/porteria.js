/* Pantalla de portería: ingreso con carnet, novedades y cierre del ingreso. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, textoNovedad, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  const CFG = window.COLYARIMA_CONFIG;

  let usuario, estudiantes = [], ultimo = null, tipoActual = null;
  const modal = new bootstrap.Modal($('modal-novedad'));
  const novedadesHoy = new Map(); // estudiante_id -> [textos]

  try { usuario = await App.exigirRol('porteria', 'coordinacion', 'secretaria'); } catch (e) { return; }
  if (usuario.rol === 'secretaria') {
    const enlace = document.createElement('a');
    enlace.className = 'btn btn-sm btn-outline-light'; enlace.href = 'secretaria.html';
    enlace.innerHTML = '<i class="bi bi-arrow-left"></i> Secretaría';
    document.querySelector('[data-salir]').before(enlace);
  }
  $('fecha-hoy').textContent = App.fechaLarga(Almacen.hoy()) + (usuario.sede_id ? ` · Sede ${usuario.sede_id}` : '');

  async function cargar() {
    const r = await Almacen.llamar('estudiantes');
    estudiantes = r.estudiantes;
    $('lista-estudiantes').innerHTML = estudiantes.map(e => `<option value="${esc(e.apellidos)} ${esc(e.nombres)} · ${esc(e.grupo)} · ${esc(e.codigo)}"></option>`).join('');
    $('codigos-prueba').innerHTML = estudiantes.slice(0, 9).map(e =>
      `<li class="d-flex justify-content-between border-bottom py-1"><span>${esc(e.nombres)} ${esc(e.apellidos.split(' ')[0])} <span class="text-secondary">${esc(e.grupo)}</span></span>
       <button type="button" class="btn btn-link btn-sm p-0 mono" data-codigo="${esc(e.codigo)}">${esc(e.codigo)}</button></li>`).join('');
    $('codigos-prueba').querySelectorAll('[data-codigo]').forEach(b => b.addEventListener('click', () => {
      $('buscar').value = b.dataset.codigo; $('form-ingreso').requestSubmit();
    }));
    await pintarIngresos();
  }

  async function pintarIngresos() {
    const r = await Almacen.llamar('ingresos_hoy');
    const propios = r.ingresos.filter(i => estudiantes.some(e => e.id === i.estudiante_id));
    $('k-ingresaron').textContent = propios.length;
    $('k-faltan').textContent = Math.max(estudiantes.length - propios.length, 0);
    $('tabla-ingresos').innerHTML = propios.slice(0, 12).map(i => {
      const nov = (novedadesHoy.get(i.estudiante_id) || []).map(t => `<span class="estado aviso">${esc(t)}</span>`).join(' ');
      return `<tr><td class="mono">${esc(i.hora)}</td><td>${esc(i.nombres)} ${esc(i.apellidos)}</td><td>${esc(i.grupo)}</td><td>${nov || '<span class="text-secondary">—</span>'}</td></tr>`;
    }).join('') || '<tr><td colspan="4" class="text-secondary">Todavía no hay ingresos hoy.</td></tr>';
  }

  function encontrar(texto) {
    const t = texto.trim();
    if (!t) return null;
    const porCodigo = estudiantes.find(e => e.codigo === t);
    if (porCodigo) return porCodigo;
    const codigoEnTexto = t.match(/(\d{4,})\s*$/);
    if (codigoEnTexto) return estudiantes.find(e => e.codigo === codigoEnTexto[1]) || null;
    const n = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const coincide = estudiantes.filter(e => `${e.apellidos} ${e.nombres} ${e.nombres} ${e.apellidos}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(n));
    return coincide.length === 1 ? coincide[0] : null;
  }

  $('form-ingreso').addEventListener('submit', async ev => {
    ev.preventDefault();
    const texto = $('buscar').value;
    const est = encontrar(texto);
    if (!est) { aviso(texto.trim() ? 'No se encontró un estudiante con ese código o nombre. Revise o elija de la lista.' : 'Escanee el carnet o escriba el nombre.', 'aviso'); return; }
    const medio = /^\d+$/.test(texto.trim()) ? 'carnet' : 'nombre';
    try {
      const hora = Almacen.ahora();
      const r = await Almacen.llamar('ingreso', { uid: Almacen.nuevoUid(), estudiante_id: est.id, codigo: est.codigo, fecha: Almacen.hoy(), hora, medio });
      const res = r.resultados[0];
      mostrarUltimo(est, res.nuevo === false ? 'repetido' : 'nuevo', hora, r.sinConexion);
      $('buscar').value = '';
      $('buscar').focus();
      await pintarIngresos();
      const limite = est.hora_limite || CFG.horaIngreso;
      const permisoTarde = (est.permisos || []).some(p => p.tipo === 'tarde');
      if (res.nuevo !== false && hora > limite && !permisoTarde) {
        aviso(`Ingreso después de las ${limite}. Si corresponde, registre "Llegada tarde".`, 'aviso');
        document.querySelector('[data-tipo="tarde"]').classList.add('active');
      }
    } catch (e) { errorAmigable(e); }
  });

  function mostrarUltimo(est, tipo, hora, sinConexion) {
    ultimo = est;
    $('ultimo').hidden = false;
    $('u-avatar').textContent = iniciales(est.nombres, est.apellidos);
    $('u-avatar').style.background = colorAvatar(est.id);
    $('u-nombre').textContent = `${est.nombres} ${est.apellidos}`;
    $('u-grupo').textContent = `Grado ${est.grupo} · Sede ${est.sede} · Código ${est.codigo}`;
    $('u-hora').textContent = hora;
    const e = $('u-estado');
    if (tipo === 'repetido') { e.className = 'estado info'; e.innerHTML = '<i class="bi bi-info-circle-fill"></i> Ya había ingresado'; }
    else if (sinConexion) { e.className = 'estado aviso'; e.innerHTML = '<i class="bi bi-cloud-arrow-up"></i> Guardado sin conexión'; }
    else { e.className = 'estado ok'; e.innerHTML = '<i class="bi bi-check-circle-fill"></i> Ingresó'; }
    document.querySelectorAll('.btn-novedad').forEach(b => b.classList.remove('active'));
    // Otros módulos (permisos, foto, salidas) muestran lo suyo sobre el estudiante escaneado.
    document.dispatchEvent(new CustomEvent('colyarima:ultimo', { detail: est }));
  }

  document.querySelectorAll('.btn-novedad').forEach(b => b.addEventListener('click', () => {
    if (!ultimo) return;
    tipoActual = b.dataset.tipo;
    $('t-modal').textContent = 'Registrar: ' + App.TIPOS[tipoActual];
    $('m-estudiante').innerHTML = `<strong>${esc(ultimo.nombres)} ${esc(ultimo.apellidos)}</strong> · ${esc(ultimo.grupo)}`;
    $('m-uniforme').hidden = tipoActual !== 'uniforme';
    $('m-otra').hidden = tipoActual !== 'otra';
    $('form-novedad').reset();
    modal.show();
  }));

  $('form-novedad').addEventListener('submit', async ev => {
    ev.preventDefault();
    const datos = { uid: Almacen.nuevoUid(), estudiante_id: ultimo.id, codigo: ultimo.codigo, tipo_novedad: tipoActual, fecha: Almacen.hoy(), hora: Almacen.ahora() };
    if (tipoActual === 'uniforme') {
      const d = document.querySelector('input[name="detalle"]:checked');
      if (!d) { aviso('Indique qué falta del uniforme.', 'aviso'); return; }
      datos.detalle = d.value;
    }
    if (tipoActual === 'otra') {
      datos.observacion = $('observacion').value.trim();
      if (!datos.observacion) { aviso('Escriba qué pasó. Es obligatorio en "Otra".', 'aviso'); $('observacion').focus(); return; }
    }
    try {
      const r = await Almacen.llamar('novedad', datos);
      const res = r.resultados[0];
      if (res.ok === false) throw new Error(res.error);
      modal.hide();
      const lista = novedadesHoy.get(ultimo.id) || [];
      lista.push(textoNovedad({ tipo: tipoActual, detalle: datos.detalle }));
      novedadesHoy.set(ultimo.id, lista);
      aviso(r.sinConexion ? 'Novedad guardada sin conexión. Se enviará al volver la señal.' : `Novedad registrada. El acudiente de ${ultimo.nombres} ya recibió el aviso.`, 'ok');
      if (tipoActual === 'otra') aviso('Coordinación recibió la alerta para revisar el caso.', 'info');
      await pintarIngresos();
      $('buscar').focus();
    } catch (e) { errorAmigable(e); }
  });

  // Cierre del ingreso: pide confirmar con un segundo clic.
  let confirmar = false;
  $('btn-cerrar').addEventListener('click', async () => {
    const b = $('btn-cerrar');
    if (!confirmar) {
      confirmar = true; b.classList.replace('btn-outline-danger', 'btn-danger');
      b.innerHTML = '<i class="bi bi-exclamation-triangle"></i> Clic de nuevo para confirmar';
      setTimeout(() => { confirmar = false; b.classList.replace('btn-danger', 'btn-outline-danger'); b.innerHTML = '<i class="bi bi-lock"></i> Cerrar ingreso y avisar inasistencias'; }, 4000);
      return;
    }
    try {
      const r = await Almacen.llamar('cerrar_ingreso', {}, { metodo: 'POST' });
      aviso(`Ingreso cerrado. Se avisó a los acudientes de ${r.inasistencias} estudiante(s) que no llegaron.`, 'ok');
      b.disabled = true; b.innerHTML = '<i class="bi bi-lock-fill"></i> Ingreso cerrado';
    } catch (e) { errorAmigable(e); }
  });

  // Novedades ya registradas hoy (para la tabla).
  if (Almacen.modo === 'demo') {
    try {
      const st = JSON.parse(localStorage.getItem('colyarima_demo_v5'));
      st.novedades.filter(n => n.fecha === Almacen.hoy()).forEach(n => {
        const l = novedadesHoy.get(n.estudiante_id) || []; l.push(textoNovedad(n)); novedadesHoy.set(n.estudiante_id, l);
      });
      if (st.cierres.includes(Almacen.hoy())) { $('btn-cerrar').disabled = true; $('btn-cerrar').innerHTML = '<i class="bi bi-lock-fill"></i> Ingreso cerrado'; }
    } catch (e) { /* sin datos previos */ }
  }

  // ---------- Día sin control (lluvia) ----------
  const MOTIVO = { lluvia: 'lluvia', otro: 'otro motivo' };
  async function pintarLluvia() {
    const r = await Almacen.llamar('jornadas_hoy', {}, { metodo: 'GET' });
    const j = r.jornadas.find(x => !usuario.sede_id || x.sede === usuario.sede_id);
    $('btn-lluvia').hidden = !!j;
    $('aviso-lluvia').innerHTML = j ? `<div class="destacado azul d-flex flex-wrap justify-content-between align-items-center gap-2" role="status">
      <div><i class="bi bi-cloud-rain-heavy"></i> <strong>Hoy es día sin control de ingreso por ${esc(MOTIVO[j.motivo])}</strong> (Sede ${esc(j.sede)})${j.observacion ? ': ' + esc(j.observacion) : ''}.
      <br><span class="small">Marcado por ${esc(j.registrado_por)} a las ${esc(j.hora)}. No se envían avisos de inasistencia; la asistencia la toman los docentes en el salón.</span></div>
      <button class="btn btn-sm btn-outline-secondary" id="btn-deshacer-lluvia">Deshacer</button></div>` : '';
    if (j) {
      $('btn-cerrar').disabled = true;
      $('btn-deshacer-lluvia').addEventListener('click', async () => {
        try { await Almacen.llamar('anular_dia_sin_control', { sede: j.sede }); aviso('Se quitó la marca del día sin control.', 'info'); $('btn-cerrar').disabled = false; await pintarLluvia(); }
        catch (e) { errorAmigable(e); }
      });
    }
  }
  $('form-lluvia').addEventListener('submit', async ev => {
    ev.preventDefault();
    const motivo = document.querySelector('input[name="motivo"]:checked').value;
    const observacion = $('lluvia-obs').value.trim();
    if (motivo === 'otro' && !observacion) { aviso('Escriba el motivo en la observación.', 'aviso'); return; }
    try {
      await Almacen.llamar('dia_sin_control', { motivo, observacion });
      bootstrap.Modal.getInstance($('modal-lluvia')).hide();
      aviso('Día marcado sin control de ingreso. Coordinación y los docentes ya lo ven.', 'ok');
      await pintarLluvia();
    } catch (e) { errorAmigable(e); }
  });

  try { await cargar(); await pintarLluvia(); } catch (e) { errorAmigable(e); }
})();
