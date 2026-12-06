/* Tablero de cifras: asistencia y riesgo por sede, grupo, vereda y medio de transporte. */
(async function () {
  'use strict';
  const { esc, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  try { await App.exigirRol('coordinacion', 'secretaria', 'orientacion'); } catch (e) { return; }

  // Tabla con barra en línea: la tabla es a la vez la vista de datos accesible.
  function tabla(filas, opciones) {
    const { medida, etiqueta, formato, maximo, clase, compacto } = opciones;
    const extra = f => compacto ? '' : `<td>${f.tardes}</td><td>${f.evasiones}</td>`;
    const max = maximo || Math.max(1, ...filas.map(medida));
    return `<div class="table-responsive tabla-colyarima"><table class="table table-sm align-middle mb-0">
      <thead><tr><th scope="col">${esc(opciones.columna)}</th><th scope="col">Est.</th><th scope="col" style="min-width:${compacto ? 140 : 180}px">${esc(etiqueta)}</th><th scope="col">Faltas sin excusa</th>${compacto ? '' : '<th scope="col">Tarde</th><th scope="col">Evasiones</th>'}<th scope="col">Riesgo alto / medio</th><th scope="col">Casos</th></tr></thead>
      <tbody>${filas.map(f => { const v = medida(f); return `<tr><th scope="row">${esc(f.nombre)}</th><td>${f.estudiantes}</td>
        <td><div class="d-flex align-items-center gap-2" title="${esc(f.nombre)}: ${formato(v)}"><div class="barra-dato ${typeof clase === 'function' ? clase(v) : ''} flex-grow-1"><span style="width:${Math.round(v * 100 / max)}%"></span></div><span class="small fw-semibold" style="min-width:3.2rem">${formato(v)}</span></div></td>
        <td>${f.faltas}</td>${extra(f)}<td>${f.alto ? `<span class="riesgo alto">${f.alto}</span>` : '0'} / ${f.medio}</td><td>${f.casos}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  const pct = { medida: f => f.pct_asistencia, etiqueta: 'Asistencia', formato: v => `${v} %`, maximo: 100, clase: v => v < 85 ? 'roja' : 'verde' };
  const tasa = { medida: f => f.estudiantes ? f.faltas / f.estudiantes : 0, etiqueta: 'Faltas por estudiante', formato: v => v.toFixed(1), clase: () => 'roja' };

  try {
    const t = await Almacen.llamar('tablero');
    $('sub-tablero').textContent = `${t.periodo ? 'Periodo ' + t.periodo.numero + ' · ' : ''}Datos desde el ${App.fechaLarga(t.desde)} hasta hoy.`;
    const asis = t.por_sede.reduce((a, s) => ({ ev: a.ev + s.evaluados, f: a.f + s.faltas, j: a.j + s.justificadas }), { ev: 0, f: 0, j: 0 });
    const k = (cls, n, et) => `<div class="col-6 col-lg"><div class="kpi ${cls}"><div class="numero">${n}</div><div class="etiqueta">${et}</div></div></div>`;
    $('kpis').innerHTML = k('azul', t.totales.estudiantes, 'Estudiantes activos') + k('verde', `${asis.ev ? Math.round((asis.ev - asis.f - asis.j) * 1000 / asis.ev) / 10 : 100} %`, 'Asistencia general')
      + k('rojo', t.totales.alto, 'En riesgo alto') + k('ambar', t.totales.casos, 'Casos abiertos') + k('azul', t.totales.remisiones, 'Remisiones a Comisaría');
    $('por-sede').innerHTML = tabla(t.por_sede, { ...pct, columna: 'Sede', compacto: true });
    $('por-grupo').innerHTML = tabla(t.por_grupo, { ...pct, columna: 'Grupo' });
    $('por-vereda').innerHTML = tabla(t.por_vereda.sort((a, b) => b.faltas / b.estudiantes - a.faltas / a.estudiantes), { ...tasa, columna: 'Vereda o sector', compacto: true });
    $('por-transporte').innerHTML = tabla(t.por_transporte.sort((a, b) => b.faltas / b.estudiantes - a.faltas / a.estudiantes), { ...tasa, columna: 'Cómo llega', compacto: true });
    $('por-nivel').innerHTML = `<ol class="escalera">${t.por_nivel.map(n => `<li class="${n.casos ? 'actual' : ''}"><span class="num">${n.nivel}</span><strong>${n.casos} caso(s)</strong><span class="umbral">${esc(n.nombre)}</span></li>`).join('')}
      <li><span class="num">✓</span><strong>${t.totales.cerrados} cerrado(s)</strong><span class="umbral">Reintegro, traslado o retiro</span></li></ol>
      <p class="small text-secondary mt-3 mb-0">El escalón 1 (aviso al acudiente) no abre caso: se ve en la lista de estudiantes en riesgo.</p>`;
  } catch (e) { errorAmigable(e); }
})();
