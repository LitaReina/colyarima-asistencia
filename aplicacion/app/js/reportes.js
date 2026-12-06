/* Reportes por fechas para coordinación y secretaría académica.
   Planilla por grupo con una fila por estudiante y las letras de portería:
   T llegada tarde, U uniforme, C sin carnet. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  const LETRA = { tarde: 'T', uniforme: 'U', sin_carnet: 'C' };
  const ORDEN = ['T', 'U', 'C'];
  const DECISION = { registrada: 'Por revisar', anotacion: 'Anotación', falta_manual: 'Falta del manual' };
  let usuario, grupos = [], datos = null, hojas = {};

  try { usuario = await App.exigirRol('coordinacion', 'secretaria'); } catch (e) { return; }
  if (usuario.rol === 'secretaria') $('volver').href = 'secretaria.html';

  // ---------- Filtros ----------
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function rango(tipo) {
    const h = new Date(); h.setHours(12); const d = new Date(h);
    if (tipo === 'semana') d.setDate(h.getDate() - ((h.getDay() + 6) % 7));
    if (tipo === 'mes') d.setDate(1);
    if (tipo === '15') d.setDate(h.getDate() - 14);
    $('desde').value = iso(d); $('hasta').value = iso(h);
  }
  rango('15');
  document.querySelectorAll('[data-rango]').forEach(b => b.addEventListener('click', () => { rango(b.dataset.rango); vistaElegida = false; generar(); }));
  // La persona puede cambiar la vista; si no la ha tocado, se ajusta al tamaño del rango.
  let vistaElegida = false;
  document.querySelectorAll('input[name="vista"]').forEach(r => r.addEventListener('change', () => { vistaElegida = true; if (datos) { hojas = {}; pintarTodo(); } }));
  ['desde', 'hasta'].forEach(id => $(id).addEventListener('change', () => { vistaElegida = false; }));
  const porDia = () => document.querySelector('input[name="vista"]:checked').value === 'dias';

  try {
    const r = await Almacen.llamar('grupos', {}, { metodo: 'GET' });
    grupos = r.grupos;
    $('sede').innerHTML = '<option value="">Todas</option>' + r.sedes.map(s => `<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join('');
  } catch (e) { errorAmigable(e); }
  function pintarGrupos() {
    const s = $('sede').value;
    $('grupo').innerHTML = '<option value="">Todos</option>' + grupos.filter(g => !s || g.sede === s)
      .map(g => `<option value="${g.id}">${esc(g.nombre)} · Sede ${esc(g.sede)}</option>`).join('');
  }
  pintarGrupos();
  $('sede').addEventListener('change', pintarGrupos);

  // ---------- Generar ----------
  $('filtros').addEventListener('submit', ev => { ev.preventDefault(); generar(); });

  const corto = f => { const [y, m, d] = f.split('-'); return `${d}/${m}`; };
  const diaSemana = f => new Date(f + 'T12:00').toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
  const nombre = e => `${e.apellidos} ${e.nombres}`;

  async function generar() {
    if (!$('desde').value || !$('hasta').value) { aviso('Elija las dos fechas.', 'aviso'); return; }
    try {
      datos = await Almacen.llamar('reporte', { desde: $('desde').value, hasta: $('hasta').value, sede: $('sede').value, grupo_id: $('grupo').value }, { metodo: 'GET' });
    } catch (e) { errorAmigable(e); return; }
    const filtroTxt = [$('sede').value ? $('sede').selectedOptions[0].text : 'Todas las sedes', $('grupo').value ? 'Grupo ' + $('grupo').selectedOptions[0].text : 'todos los grupos'].join(' · ');
    const nLluvia = (datos.jornadas || []).length;
    $('titulo-reporte').innerHTML = `<strong>Del ${esc(datos.desde)} al ${esc(datos.hasta)}</strong> · ${esc(filtroTxt)} · ${datos.dias.length} día(s) de clase`
      + (nLluvia ? ` · <i class="bi bi-cloud-rain-heavy"></i> ${nLluvia} día(s) sin control de ingreso (${(datos.jornadas).map(j => `${corto(j.fecha)} sede ${esc(j.sede)}`).join(', ')}), que no cuentan como inasistencia` : '');
    $('resultado').hidden = false;
    if (!vistaElegida) $(datos.dias.length > 15 ? 'v-totales' : 'v-dias').checked = true;
    hojas = {};
    pintarTodo();
  }
  function pintarTodo() { pintarPlanillas(); pintarResumen(); pintarOtras(); pintarInasistencias(); }

  // Agrupa estudiantes por grupo, en orden de sede y grado.
  function porGrupo() {
    const m = new Map();
    datos.estudiantes.forEach(e => {
      const k = `${e.sede}|${e.grupo}`;
      if (!m.has(k)) m.set(k, { sede: e.sede, grupo: e.grupo, estudiantes: [] });
      m.get(k).estudiantes.push(e);
    });
    return [...m.values()].sort((a, b) => (a.sede + a.grupo).localeCompare(b.sede + b.grupo, 'es', { numeric: true }));
  }

  function letrasDe(estId) {
    const mapa = {}; const tot = { T: 0, U: 0, C: 0 };
    datos.novedades.forEach(n => {
      const l = LETRA[n.tipo];
      if (!l || Number(n.estudiante_id) !== Number(estId)) return;
      (mapa[n.fecha] = mapa[n.fecha] || new Set()).add(l);
      tot[l]++;
    });
    return { mapa, tot };
  }

  function pintarPlanillas() {
    const dias = porDia() ? datos.dias : [];
    const filasExcel = [];
    const html = porGrupo().map(g => {
      filasExcel.push([`Grupo ${g.grupo} · Sede ${g.sede}`]);
      filasExcel.push(['N.°', 'Estudiante', ...dias.map(f => corto(f) + ((datos.jornadas || []).some(j => j.fecha === f && j.sede === g.sede) ? ' (lluvia)' : '')), 'T', 'U', 'C', 'Total']);
      const lluvia = f => (datos.jornadas || []).some(j => j.fecha === f && j.sede === g.sede);
      const filas = g.estudiantes.sort((a, b) => nombre(a).localeCompare(nombre(b), 'es')).map((e, i) => {
        const { mapa, tot } = letrasDe(e.id);
        const celdas = dias.map(f => lluvia(f) ? '·' : ORDEN.filter(l => mapa[f] && mapa[f].has(l)).join(''));
        const total = tot.T + tot.U + tot.C;
        filasExcel.push([i + 1, nombre(e), ...celdas, tot.T, tot.U, tot.C, total]);
        return `<tr><td>${i + 1}</td><td class="col-nombre">${esc(nombre(e))}</td>
          ${celdas.map(c => c === '·' ? '<td class="dia sin-control" title="Día sin control de ingreso"></td>' : `<td class="dia">${c.split('').map(l => `<span class="letra letra-${l.toLowerCase()}">${l}</span>`).join('')}</td>`).join('')}
          <td class="total">${tot.T || ''}</td><td class="total">${tot.U || ''}</td><td class="total">${tot.C || ''}</td><td class="total">${total || ''}</td></tr>`;
      }).join('');
      filasExcel.push([]);
      return `<h2 class="h5 mt-4">Grupo ${esc(g.grupo)} · Sede ${esc(g.sede)}</h2>
        <div class="table-responsive tabla-colyarima mb-3"><table class="table table-sm table-bordered mb-0 planilla">
          <thead><tr><th scope="col">N.°</th><th scope="col" class="col-nombre">Estudiante</th>
          ${dias.map(f => `<th scope="col" class="dia">${esc(diaSemana(f))}<br>${esc(corto(f))}${lluvia(f) ? '<br><i class="bi bi-cloud-rain-heavy" title="Sin control de ingreso"></i> Lluvia' : ''}</th>`).join('')}
          <th scope="col" class="dia">T</th><th scope="col" class="dia">U</th><th scope="col" class="dia">C</th><th scope="col" class="dia">Total</th></tr></thead>
          <tbody>${filas}</tbody></table></div>`;
    }).join('');
    $('planillas').innerHTML = html || '<p class="text-secondary">No hay estudiantes con esos filtros.</p>';
    hojas['Planilla T-U-C'] = filasExcel;
  }

  function pintarResumen() {
    const filasExcel = [['Grupo', 'Sede', 'Estudiantes', 'T', 'U', 'C', 'Total portería', 'Otras novedades', 'Inasistencias sin excusa', 'Inasistencias con excusa']];
    const tot = { n: 0, T: 0, U: 0, C: 0, O: 0, I: 0, J: 0 };
    const filas = porGrupo().map(g => {
      const ids = new Set(g.estudiantes.map(e => Number(e.id)));
      const nov = datos.novedades.filter(n => ids.has(Number(n.estudiante_id)));
      const c = l => nov.filter(n => LETRA[n.tipo] === l).length;
      const T = c('T'), U = c('U'), C = c('C'), O = nov.filter(n => n.tipo === 'otra').length;
      const ina = datos.inasistencias.filter(x => ids.has(Number(x.estudiante_id)));
      const I = ina.filter(x => !x.justificada).length, J = ina.length - I;
      Object.entries({ n: g.estudiantes.length, T, U, C, O, I, J }).forEach(([k, v]) => { tot[k] += v; });
      filasExcel.push([g.grupo, g.sede, g.estudiantes.length, T, U, C, T + U + C, O, I, J]);
      return `<tr><th scope="row">${esc(g.grupo)}</th><td>${esc(g.sede)}</td><td class="text-center">${g.estudiantes.length}</td>
        <td class="text-center">${T}</td><td class="text-center">${U}</td><td class="text-center">${C}</td><td class="text-center fw-bold">${T + U + C}</td>
        <td class="text-center">${O}</td><td class="text-center">${I}</td><td class="text-center">${J}</td></tr>`;
    }).join('');
    filasExcel.push(['Total', '', tot.n, tot.T, tot.U, tot.C, tot.T + tot.U + tot.C, tot.O, tot.I, tot.J]);
    $('resumen').innerHTML = `<div class="table-responsive tabla-colyarima"><table class="table table-sm mb-0 align-middle">
      <caption>Totales por grupo en el rango de fechas</caption>
      <thead><tr><th scope="col">Grupo</th><th scope="col">Sede</th><th scope="col" class="text-center">Estudiantes</th>
      <th scope="col" class="text-center">T</th><th scope="col" class="text-center">U</th><th scope="col" class="text-center">C</th><th scope="col" class="text-center">Total portería</th>
      <th scope="col" class="text-center">Otras novedades</th><th scope="col" class="text-center">Inasistencias sin excusa</th><th scope="col" class="text-center">Con excusa</th></tr></thead>
      <tbody>${filas}<tr class="fw-bold"><th scope="row">Total</th><td></td><td class="text-center">${tot.n}</td><td class="text-center">${tot.T}</td><td class="text-center">${tot.U}</td><td class="text-center">${tot.C}</td>
      <td class="text-center">${tot.T + tot.U + tot.C}</td><td class="text-center">${tot.O}</td><td class="text-center">${tot.I}</td><td class="text-center">${tot.J}</td></tr></tbody></table></div>`;
    hojas['Resumen por grupo'] = filasExcel;
  }

  function pintarOtras() {
    const est = id => datos.estudiantes.find(e => Number(e.id) === Number(id));
    const otras = datos.novedades.filter(n => n.tipo === 'otra');
    const filasExcel = [['Fecha', 'Hora', 'Estudiante', 'Grupo', 'Lo que registró portería', 'Decisión de coordinación', 'Acudiente enterado']];
    const filas = otras.map(n => {
      const e = est(n.estudiante_id);
      filasExcel.push([n.fecha, n.hora, nombre(e), e.grupo, n.observacion || '', DECISION[n.estado] || n.estado, n.enterado ? 'Sí' : 'No']);
      return `<tr><td class="mono">${esc(n.fecha)}</td><td class="mono">${esc(n.hora)}</td><td>${esc(nombre(e))}</td><td>${esc(e.grupo)}</td>
        <td>${esc(n.observacion || '')}</td><td>${esc(DECISION[n.estado] || n.estado)}</td><td>${n.enterado ? 'Sí' : 'No'}</td></tr>`;
    }).join('');
    $('otras').innerHTML = otras.length ? `<p class="small text-secondary">Novedades disciplinarias registradas en portería con la opción "Otra". Las anuladas no aparecen.</p>
      <div class="table-responsive tabla-colyarima"><table class="table table-sm mb-0"><thead><tr><th scope="col">Fecha</th><th scope="col">Hora</th><th scope="col">Estudiante</th><th scope="col">Grupo</th>
      <th scope="col">Lo que registró portería</th><th scope="col">Decisión</th><th scope="col">Acudiente enterado</th></tr></thead><tbody>${filas}</tbody></table></div>`
      : '<p class="text-secondary">No hay otras novedades en ese rango.</p>';
    hojas['Otras novedades'] = filasExcel;
  }

  function pintarInasistencias() {
    const filasExcel = [['Estudiante', 'Grupo', 'Sede', 'Sin excusa', 'Con excusa', 'Fechas sin excusa']];
    const filas = [];
    porGrupo().forEach(g => g.estudiantes.forEach(e => {
      const ina = datos.inasistencias.filter(x => Number(x.estudiante_id) === Number(e.id));
      if (!ina.length) return;
      const sin = ina.filter(x => !x.justificada);
      filasExcel.push([nombre(e), g.grupo, g.sede, sin.length, ina.length - sin.length, sin.map(x => corto(x.fecha)).join(', ')]);
      filas.push(`<tr><td>${esc(nombre(e))}</td><td>${esc(g.grupo)}</td><td class="text-center">${sin.length ? `<span class="estado alerta">${sin.length}</span>` : 0}</td>
        <td class="text-center">${ina.length - sin.length}</td><td class="small">${esc(sin.map(x => corto(x.fecha)).join(', '))}</td></tr>`);
    }));
    $('inasistencias').innerHTML = filas.length ? `<div class="table-responsive tabla-colyarima"><table class="table table-sm mb-0 align-middle">
      <caption>Estudiantes con inasistencias en el rango</caption>
      <thead><tr><th scope="col">Estudiante</th><th scope="col">Grupo</th><th scope="col" class="text-center">Sin excusa</th><th scope="col" class="text-center">Con excusa</th><th scope="col">Fechas sin excusa</th></tr></thead>
      <tbody>${filas.join('')}</tbody></table></div>` : '<p class="text-secondary">No hay inasistencias en ese rango.</p>';
    hojas['Inasistencias'] = filasExcel;
  }

  // ---------- Exportar ----------
  $('btn-excel').addEventListener('click', () => {
    if (!window.XLSX) { aviso('No se pudo cargar el generador de Excel.', 'error'); return; }
    const libro = XLSX.utils.book_new();
    Object.entries(hojas).forEach(([nombreHoja, filas]) => {
      const hoja = XLSX.utils.aoa_to_sheet([[`Colegio Integrado Yarima · Del ${datos.desde} al ${datos.hasta}`], [], ...filas]);
      hoja['!cols'] = [{ wch: 6 }, { wch: 32 }];
      XLSX.utils.book_append_sheet(libro, hoja, nombreHoja.slice(0, 31));
    });
    XLSX.writeFile(libro, `reporte-colyarima-${datos.desde}-a-${datos.hasta}.xlsx`);
  });
  $('btn-imprimir').addEventListener('click', () => window.print());

  generar();
})();
