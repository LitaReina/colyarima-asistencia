/* Secretaría académica: estudiantes, acudientes y carga masiva desde Excel o CSV. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  const modal = new bootstrap.Modal($('modal-est'));
  const ESTADOS = { activo: ['ok', 'Activo'], retirado: ['gris', 'Retirado'], desertor: ['alerta', 'Desertor'] };
  let estudiantes = [], grupos = [], sedes = [], filasCarga = [];

  try { await App.exigirRol('secretaria'); } catch (e) { return; }

  async function cargar() {
    const [g, e] = await Promise.all([Almacen.llamar('grupos', {}, { metodo: 'GET' }), Almacen.llamar('estudiantes_admin', {}, { metodo: 'GET' })]);
    grupos = g.grupos; sedes = g.sedes; estudiantes = e.estudiantes;
    $('k-activos').textContent = estudiantes.filter(x => x.estado === 'activo').length;
    $('k-grupos').textContent = grupos.length;
    $('k-sinacu').textContent = estudiantes.filter(x => x.estado === 'activo' && !x.acudiente).length;
    $('k-retirados').textContent = estudiantes.filter(x => x.estado !== 'activo').length;
    const sedeSel = $('f-sede').value;
    $('f-sede').innerHTML = '<option value="">Todas</option>' + sedes.map(s => `<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join('');
    $('f-sede').value = sedeSel;
    pintarGrupos();
    $('e-grupo').innerHTML = grupos.map(x => `<option value="${x.id}">${esc(x.nombre)} · Sede ${esc(x.sede)}</option>`).join('');
    pintar();
  }

  function pintarGrupos() {
    const s = $('f-sede').value, actual = $('f-grupo').value;
    $('f-grupo').innerHTML = '<option value="">Todos</option>' + grupos.filter(g => !s || g.sede === s).map(g => `<option value="${g.id}">${esc(g.nombre)} · ${esc(g.sede)}</option>`).join('');
    $('f-grupo').value = actual;
  }

  const sinTildes = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function pintar() {
    const q = sinTildes($('f-buscar').value), s = $('f-sede').value, g = $('f-grupo').value, est = $('f-estado').value;
    const lista = estudiantes.filter(x => (!s || x.sede === s) && (!g || Number(x.grupo_id) === Number(g)) && (!est || x.estado === est) &&
      (!q || sinTildes(`${x.codigo} ${x.nombres} ${x.apellidos} ${x.acudiente ? x.acudiente.nombre : ''}`).includes(q)));
    $('tabla-estudiantes').innerHTML = lista.slice(0, 300).map(x => {
      const [c, t] = ESTADOS[x.estado] || ESTADOS.activo;
      const acu = x.acudiente ? `${esc(x.acudiente.nombre)}<br><small class="text-secondary">${esc(x.acudiente.parentesco || '')} · ${esc(x.acudiente.telefono || 'sin celular')}</small>` : '<span class="estado aviso">Sin acudiente</span>';
      const accion = x.estado === 'activo'
        ? `<div class="btn-group btn-group-sm"><button class="btn btn-outline-secondary" data-estado="retirado" data-id="${x.id}">Retirar</button><button class="btn btn-outline-danger" data-estado="desertor" data-id="${x.id}">Desertor</button></div>`
        : `<button class="btn btn-sm btn-outline-success" data-estado="activo" data-id="${x.id}">Reactivar</button>`;
      return `<tr><td class="mono">${esc(x.codigo)}</td><td><strong>${esc(x.apellidos)}</strong> ${esc(x.nombres)}</td><td>${esc(x.grupo)} · ${esc(x.sede)}</td><td>${acu}</td>
        <td><span class="estado ${c}">${t}</span></td>
        <td class="text-end text-nowrap"><button class="btn btn-sm btn-primary me-1" data-ficha="${x.id}"><i class="bi bi-person-lines-fill"></i> Ficha</button><a class="btn btn-sm btn-outline-danger me-1" href="expediente.html?id=${x.id}" title="Expediente de seguimiento"><i class="bi bi-folder2-open"></i></a><button class="btn btn-sm btn-outline-primary me-1" data-editar="${x.id}"><i class="bi bi-pencil"></i> Editar</button>${accion}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="text-secondary">No hay estudiantes con esos filtros.</td></tr>';
    $('conteo').textContent = `${lista.length} estudiante(s)` + (lista.length > 300 ? ' · se muestran los primeros 300; afine la búsqueda.' : '');
    $('tabla-estudiantes').querySelectorAll('[data-ficha]').forEach(b => b.addEventListener('click', () => verFicha(Number(b.dataset.ficha))));
    $('tabla-estudiantes').querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => abrir(Number(b.dataset.editar))));
    $('tabla-estudiantes').querySelectorAll('[data-estado]').forEach(b => b.addEventListener('click', async () => {
      try {
        await Almacen.llamar('cambiar_estado', { id: b.dataset.id, estado: b.dataset.estado });
        aviso(b.dataset.estado === 'activo' ? 'Estudiante reactivado.' : 'Estado actualizado. Ya no aparece en portería ni en las listas.', 'ok');
        await cargar();
      } catch (e) { errorAmigable(e); }
    }));
  }
  ['f-buscar', 'f-estado', 'f-grupo'].forEach(id => $(id).addEventListener('input', pintar));
  $('f-sede').addEventListener('change', () => { pintarGrupos(); pintar(); });

  // ---------- Ficha completa: lo que ven todos los roles sobre un estudiante ----------
  const modalFicha = new bootstrap.Modal($('modal-ficha'));
  const ESTADO_NOV = { registrada: 'Por revisar', anotacion: 'Anotación', falta_manual: 'Falta del manual', anulada: 'Anulada' };
  const ESTADO_EXC = { pendiente: ['aviso', 'En revisión'], aprobada: ['ok', 'Aprobada'], rechazada: ['alerta', 'No aprobada'], no_tramitada: ['gris', 'No tramitada'] };
  const tabla = (cab, filas, vacio) => filas.length
    ? `<div class="table-responsive tabla-colyarima"><table class="table table-sm mb-0"><thead><tr>${cab.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>`
    : `<p class="text-secondary mb-0">${vacio}</p>`;

  async function verFicha(id) {
    let f;
    try { f = await Almacen.llamar('ficha_estudiante', { id }, { metodo: 'GET' }); } catch (e) { errorAmigable(e); return; }
    const e = f.estudiante;
    const portería = f.novedades.filter(n => n.tipo !== 'otra' && n.estado !== 'anulada');
    const cuenta = t => portería.filter(n => n.tipo === t).length;
    $('t-ficha').textContent = `${e.nombres} ${e.apellidos}`;
    const pestañas = [
      ['f-novedades', `Novedades (${f.novedades.length})`, tabla(['Fecha', 'Hora', 'Novedad', 'Decisión', 'Acudiente', 'Descargos'], f.novedades.map(n =>
        `<tr><td class="mono">${esc(n.fecha)}</td><td class="mono">${esc(n.hora)}</td><td>${esc(App.textoNovedad(n))}${n.observacion ? `<br><small>"${esc(n.observacion)}"</small>` : ''}</td>
         <td>${esc(ESTADO_NOV[n.estado] || n.estado)}${n.motivo_decision ? `<br><small class="text-secondary">${esc(n.motivo_decision)}</small>` : ''}</td>
         <td>${n.enterado_en ? '<span class="estado ok">Enterado</span>' : '<span class="estado gris">Sin leer</span>'}</td><td class="small">${esc(n.descargos || '')}</td></tr>`), 'Sin novedades registradas.')],
      ['f-avisos', `Avisos al acudiente (${f.avisos.length})`, tabla(['Enviado', 'Acudiente', 'Aviso', 'Leído'], f.avisos.map(a =>
        `<tr><td class="mono">${esc(a.creado_en)}</td><td>${esc(a.acudiente)}</td><td>${esc(a.texto)}</td><td>${a.leido_en ? `<span class="estado ok">${esc(String(a.leido_en).slice(0, 16))}</span>` : '<span class="estado gris">No</span>'}</td></tr>`), 'No se han enviado avisos.')],
      ['f-excusas', `Excusas (${f.excusas.length})`, tabla(['Fechas', 'Motivo', 'Explicación', 'Estado', 'Soporte'], f.excusas.map(x => {
        const [c, t] = ESTADO_EXC[x.estado] || ESTADO_EXC.pendiente;
        return `<tr><td class="mono">${esc(x.desde)}${x.hasta !== x.desde ? ' a ' + esc(x.hasta) : ''}</td><td>${esc(App.MOTIVOS[x.motivo] || x.motivo)}</td><td class="small">${esc(x.descripcion)}${x.comentario ? `<br><em>${esc(x.comentario)}</em>` : ''}</td><td><span class="estado ${c}">${t}</span></td><td class="small">${esc(x.soporte || '—')}</td></tr>`;
      }), 'Sin excusas.')],
      ['f-ingresos', `Ingresos (${f.ingresos.length})`, tabla(['Fecha', 'Hora', 'Registro'], f.ingresos.slice(0, 60).map(i =>
        `<tr><td class="mono">${esc(i.fecha)}</td><td class="mono">${esc(i.hora)}</td><td>${i.medio === 'carnet' ? 'Carnet' : 'Por nombre'}</td></tr>`), 'Sin ingresos registrados.')],
      ['f-clases', `Asistencia en clase (${f.asistencia.length})`, tabla(['Fecha', 'Asignatura', 'Docente', 'En clase'], f.asistencia.map(a =>
        `<tr><td class="mono">${esc(a.fecha)}</td><td>${esc(a.asignatura)}</td><td>${esc(a.docente)}</td><td>${Number(a.presente) ? '<span class="estado ok">Presente</span>' : `<span class="estado alerta">Ausente${Number(a.alerta_evasion) ? ' · posible evasión' : ''}</span>`}</td></tr>`), 'Ningún docente ha tomado lista todavía.')]
    ];
    $('ficha-cuerpo').innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-md-5"><div class="panel h-100"><div class="small text-secondary">Código ${esc(e.codigo)}${e.documento ? ' · Doc. ' + esc(e.documento) : ''}</div>
          <div class="h5 titulo-serif mb-1">${esc(e.nombres)} ${esc(e.apellidos)}</div><div>Grado ${esc(e.grupo)} · Sede ${esc(e.sede)} · <span class="estado ${(ESTADOS[e.estado] || ESTADOS.activo)[0]}">${(ESTADOS[e.estado] || ESTADOS.activo)[1]}</span></div>
          <hr class="my-2"><div class="small">${f.acudientes.map(a => `<strong>${esc(a.nombre)}</strong> (${esc(a.parentesco)}) · ${esc(a.telefono || 'sin celular')}${a.documento ? ' · CC ' + esc(a.documento) : ''}`).join('<br>') || 'Sin acudiente registrado.'}</div></div></div>
        <div class="col-md-7"><div class="row g-2 text-center">
          <div class="col-3"><div class="kpi ambar"><div class="numero">${cuenta('tarde')}</div><div class="etiqueta">T</div></div></div>
          <div class="col-3"><div class="kpi verde"><div class="numero">${cuenta('uniforme')}</div><div class="etiqueta">U</div></div></div>
          <div class="col-3"><div class="kpi azul"><div class="numero">${cuenta('sin_carnet')}</div><div class="etiqueta">C</div></div></div>
          <div class="col-3"><div class="kpi rojo"><div class="numero">${f.novedades.filter(n => n.tipo === 'otra' && n.estado !== 'anulada').length}</div><div class="etiqueta">Otras</div></div></div>
        </div></div>
      </div>
      <ul class="nav nav-pills mb-3 flex-wrap" role="tablist">${pestañas.map(([id, t], i) => `<li class="nav-item" role="presentation"><button class="nav-link ${i ? '' : 'active'}" data-bs-toggle="pill" data-bs-target="#${id}" type="button" role="tab" aria-controls="${id}" aria-selected="${!i}">${t}</button></li>`).join('')}</ul>
      <div class="tab-content">${pestañas.map(([id, , html], i) => `<div class="tab-pane fade ${i ? '' : 'show active'}" id="${id}" role="tabpanel">${html}</div>`).join('')}</div>`;
    modalFicha.show();
  }

  // ---------- Bitácora ----------
  const ACCIONES = { login: 'Inició sesión', logout: 'Cerró sesión', novedad: 'Registró novedad', decision_novedad: 'Decidió novedad', revision_excusa: 'Revisó excusa',
    excusa_enviada: 'Envió excusa', enterado: 'Marcó enterado', cierre_ingreso: 'Cerró el ingreso', lista_guardada: 'Guardó lista', estudiante_creado: 'Creó estudiante',
    estudiante_editado: 'Editó estudiante', estado_estudiante: 'Cambió estado', carga_masiva: 'Carga masiva', login_fallido: 'Intento fallido de ingreso' };
  let registros = [];
  async function cargarBitacora() {
    const r = await Almacen.llamar('bitacora', {}, { metodo: 'GET' });
    registros = r.registros; pintarBitacora();
  }
  function pintarBitacora() {
    const q = sinTildes($('b-buscar').value);
    $('tabla-bitacora').innerHTML = registros.filter(r => !q || sinTildes(`${r.usuario} ${ACCIONES[r.accion] || r.accion} ${r.detalle}`).includes(q))
      .map(r => `<tr><td class="mono">${esc(r.creado_en)}</td><td>${esc(r.usuario)}</td><td>${esc(ACCIONES[r.accion] || r.accion)}</td><td class="small">${esc(r.detalle || '')}</td></tr>`).join('')
      || '<tr><td colspan="4" class="text-secondary">Sin registros.</td></tr>';
  }
  $('b-buscar').addEventListener('input', pintarBitacora);
  document.querySelector('[data-bs-target="#t-bitacora"]').addEventListener('shown.bs.tab', () => cargarBitacora().catch(errorAmigable));

  // ---------- Formulario ----------
  function abrir(id) {
    const x = estudiantes.find(e => Number(e.id) === id);
    $('form-est').reset();
    const DD = Almacen.datosDemo || {};
    $('e-vereda').innerHTML = '<option value="">Sin dato</option>' + (DD.veredas || []).map(v => `<option>${esc(v.nombre)}</option>`).join('');
    $('e-transporte').innerHTML = '<option value="">Sin dato</option>' + (DD.transportes || []).map(v => `<option>${esc(v)}</option>`).join('');
    $('t-modal-est').textContent = x ? `Editar a ${x.nombres} ${x.apellidos}` : 'Nuevo estudiante';
    $('e-id').value = x ? x.id : '';
    if (x) {
      $('e-codigo').value = x.codigo; $('e-documento').value = x.documento || ''; $('e-grupo').value = x.grupo_id;
      $('e-nombres').value = x.nombres; $('e-apellidos').value = x.apellidos;
      $('e-nacimiento').value = x.fecha_nacimiento || ''; $('e-vereda').value = x.vereda || ''; $('e-transporte').value = x.transporte || ''; $('e-repitente').checked = !!x.repitente;
      if (x.acudiente) {
        $('e-acu-nombre').value = x.acudiente.nombre; $('e-acu-doc').value = x.acudiente.documento || '';
        $('e-acu-tel').value = x.acudiente.telefono || ''; $('e-parentesco').value = x.acudiente.parentesco || 'Madre';
      }
    }
    modal.show();
  }
  $('btn-nuevo').addEventListener('click', () => abrir(0));

  $('form-est').addEventListener('submit', async ev => {
    ev.preventDefault();
    const d = {
      id: $('e-id').value, codigo: $('e-codigo').value.trim(), documento: $('e-documento').value.trim(), grupo_id: $('e-grupo').value,
      nombres: $('e-nombres').value.trim(), apellidos: $('e-apellidos').value.trim(),
      acudiente_nombre: $('e-acu-nombre').value.trim(), acudiente_documento: $('e-acu-doc').value.trim(),
      acudiente_telefono: $('e-acu-tel').value.trim(), parentesco: $('e-parentesco').value,
      fecha_nacimiento: $('e-nacimiento').value, vereda: $('e-vereda').value, transporte: $('e-transporte').value, repitente: $('e-repitente').checked, verificado: $('e-verificado').checked
    };
    if (!d.codigo || !d.nombres || !d.apellidos) { aviso('Código, nombres y apellidos son obligatorios.', 'aviso'); return; }
    if ((d.acudiente_nombre && !d.acudiente_documento) || (!d.acudiente_nombre && d.acudiente_documento)) { aviso('Para el acudiente escriba el nombre y el documento.', 'aviso'); return; }
    try {
      const r = await Almacen.llamar('guardar_estudiante', d);
      modal.hide();
      aviso(r.nuevo ? 'Estudiante creado.' : 'Cambios guardados.', 'ok');
      await cargar();
    } catch (e) { errorAmigable(e); }
  });

  // ---------- Carga masiva ----------
  const COLUMNAS = {
    codigo: ['codigo', 'codigo carnet', 'cod', 'numero carnet', 'carnet', 'codigo estudiante'],
    documento: ['documento', 'documento estudiante', 'tarjeta de identidad', 'ti', 'identificacion', 'nro documento'],
    nombres: ['nombres', 'nombre', 'nombres estudiante', 'primer nombre'],
    apellidos: ['apellidos', 'apellido', 'apellidos estudiante', 'primer apellido'],
    sede: ['sede', 'sede educativa'],
    grado: ['grado', 'curso', 'grupo', 'grado y grupo'],
    acudiente_nombre: ['acudiente', 'nombre acudiente', 'acudiente nombre', 'nombre del acudiente'],
    acudiente_documento: ['documento acudiente', 'cedula acudiente', 'acudiente documento', 'cc acudiente'],
    acudiente_telefono: ['telefono', 'celular', 'telefono acudiente', 'celular acudiente'],
    parentesco: ['parentesco']
  };
  const limpiarEncabezado = t => sinTildes(t).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

  $('btn-plantilla').addEventListener('click', () => {
    const filas = [
      ['codigo', 'documento', 'nombres', 'apellidos', 'sede', 'grado', 'acudiente', 'documento acudiente', 'celular', 'parentesco'],
      ['20601', '1098765432', 'María José', 'Pérez Gómez', 'A', '7°1', 'Luz Dary Gómez', '63555111', '3115550101', 'Madre']
    ];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), 'Estudiantes');
    XLSX.writeFile(libro, 'plantilla-estudiantes-colyarima.xlsx');
  });

  $('archivo').addEventListener('change', async () => {
    const f = $('archivo').files[0];
    if (!f) return;
    try {
      const libro = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false });
      const hoja = libro.Sheets[libro.SheetNames[0]];
      const tabla = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', raw: false });
      // Busca la fila de encabezados entre las primeras 10 (Integra a veces trae títulos arriba).
      let fe = -1, mapa = {};
      for (let i = 0; i < Math.min(10, tabla.length) && fe < 0; i++) {
        const m = {};
        tabla[i].forEach((t, c) => {
          const h = limpiarEncabezado(t);
          Object.entries(COLUMNAS).forEach(([campo, nombres]) => { if (m[campo] === undefined && nombres.includes(h)) m[campo] = c; });
        });
        if (m.codigo !== undefined && m.nombres !== undefined && m.apellidos !== undefined) { fe = i; mapa = m; }
      }
      if (fe < 0) { aviso('No encontré las columnas código, nombres y apellidos. Revise los encabezados o use la plantilla.', 'error'); return; }
      const codigos = new Map(estudiantes.map(e => [String(e.codigo), e]));
      const vistos = new Set();
      filasCarga = tabla.slice(fe + 1).map((fila, i) => {
        const r = { _fila: fe + i + 2 };
        Object.entries(mapa).forEach(([campo, c]) => { r[campo] = String(fila[c] ?? '').trim(); });
        return r;
      }).filter(r => Object.values(r).some(v => typeof v === 'string' && v));
      filasCarga.forEach(r => {
        r._problema = !/^\d{3,12}$/.test(r.codigo) ? 'Código no válido'
          : !r.nombres || !r.apellidos ? 'Faltan nombres o apellidos'
          : !r.sede || !r.grado ? 'Falta sede o grado'
          : vistos.has(r.codigo) ? 'Código repetido en el archivo' : '';
        vistos.add(r.codigo);
        r._accion = r._problema ? '' : (codigos.has(r.codigo) ? 'actualiza' : 'nuevo');
      });
      const ok = filasCarga.filter(r => !r._problema);
      $('vista-previa').hidden = false; $('resultado-carga').hidden = true;
      $('resumen-carga').innerHTML = `<strong>${filasCarga.length}</strong> filas leídas: <span class="estado ok">${ok.filter(r => r._accion === 'nuevo').length} nuevos</span>
        <span class="estado info">${ok.filter(r => r._accion === 'actualiza').length} se actualizan</span>
        <span class="estado alerta">${filasCarga.length - ok.length} con problemas (no se importan)</span>`;
      $('tabla-previa').innerHTML = filasCarga.slice(0, 200).map(r => `<tr class="${r._problema ? 'table-danger' : ''}">
        <td>${r._fila}</td><td class="mono">${esc(r.codigo)}</td><td>${esc(r.apellidos)} ${esc(r.nombres)}</td><td>${esc(r.sede)}</td><td>${esc(r.grado)}</td>
        <td>${esc(r.acudiente_nombre || '')}</td><td>${r._problema ? esc(r._problema) : r._accion === 'nuevo' ? 'Nuevo' : 'Se actualiza'}</td></tr>`).join('');
      $('btn-importar').disabled = !ok.length;
    } catch (e) { aviso('No se pudo leer el archivo. Guárdelo como .xlsx o .csv e intente de nuevo.', 'error'); }
  });

  $('btn-importar').addEventListener('click', async () => {
    const filas = filasCarga.filter(r => !r._problema).map(r => { const c = { ...r }; delete c._problema; delete c._accion; return c; });
    try {
      $('btn-importar').disabled = true;
      const r = await Almacen.llamar('importar_estudiantes', { filas, retirar_ausentes: $('retirar-ausentes').checked });
      $('resultado-carga').hidden = false;
      $('resultado-carga').innerHTML = `<h2>Resultado de la carga</h2>
        <p><span class="estado ok">${r.creados} creados</span> <span class="estado info">${r.actualizados} actualizados</span> ${r.retirados ? `<span class="estado gris">${r.retirados} no continuaron</span> ` : ''}<span class="estado ${r.errores.length ? 'alerta' : 'gris'}">${r.errores.length} con error</span></p>
        ${r.errores.length ? `<ul class="small mb-0">${r.errores.map(e => `<li>Fila ${e.fila}: ${esc(e.error)}</li>`).join('')}</ul>` : '<p class="small mb-0">Todo quedó registrado en la bitácora.</p>'}`;
      aviso('Carga terminada.', 'ok');
      $('vista-previa').hidden = true; $('archivo').value = '';
      await cargar();
    } catch (e) { errorAmigable(e); $('btn-importar').disabled = false; }
  });

  try { await cargar(); } catch (e) { errorAmigable(e); }
})();

/* Cuentas de acudientes activadas (sprint 3). */
(async function () {
  const el = document.getElementById('act-resumen'); if (!el) return;
  try {
    const r = await Almacen.llamar('activaciones');
    el.innerHTML = `<i class="bi bi-person-check" aria-hidden="true"></i> Cuentas de acudientes activadas: <strong>${r.activados}</strong> de ${r.total}. Los acudientes activan su cuenta desde la pantalla de ingreso con su cédula y los datos de un hijo.`;
  } catch (e) { /* la acción no existe en el servidor todavía */ }
})();
