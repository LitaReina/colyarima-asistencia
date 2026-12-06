/* Documentos para imprimir: acta de seguimiento, oficio de remisión y expediente completo. */
(async function () {
  'use strict';
  const { esc, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  try { await App.exigirRol('docente', 'coordinacion', 'secretaria', 'orientacion'); } catch (e) { return; }

  const FUNDAMENTO = 'Constitución Política de Colombia, artículos 44 y 67; Ley 115 de 1994 (Ley General de Educación); Ley 1098 de 2006 (Código de la Infancia y la Adolescencia), artículo 42, numerales 1 y 5, y artículo 44, numerales 2 y 9; Ley 1620 de 2013 y Decreto 1075 de 2015; Pacto de Convivencia institucional.';
  const DATOS = 'Este documento contiene datos personales de un menor de edad protegidos por la Ley 1581 de 2012. Su uso se limita al seguimiento escolar y a las autoridades competentes.';
  const largo = f => new Date(f.slice(0, 10) + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  const P = s => s ? ` (${s})` : '';

  function membrete(i, titulo, consecutivo) {
    return `${Almacen.modo === 'demo' ? '<div class="marca-demo" aria-hidden="true">DEMOSTRACIÓN · DATOS FICTICIOS</div>' : ''}
      <header class="membrete"><img src="../img/escudo.png" alt="Escudo del colegio"><div><div class="inst">${esc(i.nombre)}</div>
      <div class="small">${esc(i.municipio)}, ${esc(i.departamento)} · Ruta de prevención de la deserción escolar</div></div></header>
      <h1>${esc(titulo)}</h1>${consecutivo ? `<p class="consecutivo">${esc(consecutivo)}</p>` : ''}`;
  }
  function tablaEstudiante(e, extra) {
    const filas = [['Estudiante', `${e.nombres} ${e.apellidos}`], ['Grado y sede', `${e.grupo} · Sede ${e.sede}`], ['Documento', e.documento || '—'], ['Edad', e.edad != null ? e.edad + ' años' : '—']].concat(extra || []);
    return `<table class="datos"><tbody>${filas.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;
  }
  const firma = (nombre, cargo, conDoc) => `<div class="firma"><strong>${esc(nombre)}</strong><br>${esc(cargo)}${conDoc ? '<div class="cc">C. C. ____________________</div>' : ''}</div>`;

  function acta(d) {
    const s = d.seguimiento, e = d.estudiante, i = d.institucion;
    const filas = [['Fecha y hora', `${largo(s.fecha)}, ${s.hora}`], ['Modalidad', { presencial: 'Presencial', virtual: 'Virtual', telefonica: 'Telefónica' }[s.modalidad] || '—'], ['Registrado por', `${s.autor} · ${d.autor_cargo}`]];
    if (s.asignatura) filas.push(['Asignatura', s.asignatura]);
    if (d.caso) filas.push(['Caso de la ruta', `${d.caso.consecutivo} · ${d.caso.nivel}`]);
    if (s.contacto) filas.push([s.tipo === 'llamada' ? 'Llamada a' : 'Dirigida a', s.contacto + (s.tipo === 'llamada' ? (s.contesto ? ' · contestó' : ' · no contestó') : '')]);
    if (s.cita) filas.push(['Cita', `${largo(s.cita.fecha)}, ${s.cita.hora}, ${s.cita.lugar}`]);
    // Firmas: quien registra, cada docente asistente, cada familiar y el estudiante si estuvo.
    const autor = s.autor_rol === 'coordinacion' ? i.coordinador : s.autor;
    const firmas = [firma(autor, d.autor_cargo)];
    (s.asistentes_docentes || []).forEach(n => firmas.push(firma(n, 'Asistente por el colegio')));
    const familia = s.asistentes_familia && s.asistentes_familia.length ? s.asistentes_familia : (['reunion', 'citacion', 'llamado_atencion'].includes(s.tipo) ? d.acudientes.slice(0, 1) : []);
    familia.forEach(a => firmas.push(firma(a.nombre, `Acudiente${P(a.parentesco)}`, true)));
    if (s.estudiante_presente || s.tipo === 'llamado_atencion') firmas.push(firma(`${e.nombres} ${e.apellidos}`, `Estudiante, ${e.grupo}`, false));
    const esLlamada = s.tipo === 'llamada' || s.tipo === 'citacion';
    return `${membrete(i, s.acta ? 'Acta de ' + s.tipo_nombre.toLowerCase() : 'Constancia de ' + s.tipo_nombre.toLowerCase(), s.consecutivo)}
      ${tablaEstudiante(e)}
      <table class="datos"><tbody>${filas.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
      ${s.motivo ? `<h2>Motivo</h2><p>${esc(s.motivo)}</p>` : ''}
      <h2>${s.tipo === 'llamada' ? 'Lo que manifestó el acudiente' : s.tipo === 'citacion' ? 'Mensaje de la citación' : 'Desarrollo'}</h2><p>${esc(s.desarrollo)}</p>
      ${s.compromisos ? `<h2>Compromisos y acuerdos</h2><p>${esc(s.compromisos)}</p>` : ''}
      ${s.proxima ? `<p><strong>Próxima revisión:</strong> ${esc(largo(s.proxima))}</p>` : ''}
      <p class="norma"><strong>Fundamento:</strong> ${FUNDAMENTO}<br>${DATOS}</p>
      ${esLlamada ? `<div class="firmas">${firma(autor, d.autor_cargo)}</div>` : `<p class="small">En constancia firman quienes participaron:</p><div class="firmas">${firmas.join('')}</div>`}`;
  }

  function cronologia(d) {
    const segs = d.seguimientos;
    if (!segs.length) return '<p>No hay seguimientos registrados.</p>';
    return `<table class="datos"><thead><tr><th>Fecha</th><th>Acción</th><th>Responsable</th><th>Resultado</th></tr></thead><tbody>${segs.map(s => `<tr>
      <td>${esc(s.fecha)}</td><td>${esc(s.tipo_nombre)}${s.consecutivo ? '<br><small>' + esc(s.consecutivo) + '</small>' : ''}</td><td>${esc(s.autor)}</td>
      <td>${s.oculto ? 'Reservado de orientación escolar.' : esc(s.desarrollo) + (s.compromisos ? '<br><em>Compromisos:</em> ' + esc(s.compromisos) : '')}${s.tiene_adjunto ? '<br><small>Acta firmada anexa.</small>' : ''}</td></tr>`).join('')}</tbody></table>`;
  }
  function fechasFaltas(m) {
    if (!m.fechas_faltas.length) return '<p>Sin faltas sin excusa.</p>';
    return `<p>${m.fechas_faltas.map(f => esc(new Date(f.fecha + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }))).join(', ')}.</p>`;
  }

  function remision(d) {
    const r = d.remision, e = d.estudiante, i = d.institucion, m = d.metricas;
    const acus = d.acudientes.map(a => `${a.nombre}${P(a.parentesco)}, C. C. ${a.documento}, tel. ${a.telefono}`).join('; ');
    const anexos = d.seguimientos.filter(s => s.tiene_adjunto).map(s => `${s.consecutivo || s.tipo_nombre} del ${s.fecha}`);
    return `${membrete(i, 'Oficio de remisión', r.consecutivo)}
      <p>${esc(i.municipio)}, ${esc(largo(r.fecha))}</p>
      <p>Señores<br><strong>${esc(r.entidad)}</strong><br>${esc(i.municipio)}, ${esc(i.departamento)}</p>
      <p><strong>Asunto:</strong> Remisión por inasistencia escolar reiterada. Solicitud de verificación y restablecimiento del derecho a la educación.</p>
      <p>Respetados señores:</p>
      <p>En cumplimiento de la Ruta de prevención de la deserción escolar y como garante de derechos, el ${esc(i.nombre)} remite el caso del estudiante que se identifica a continuación. El colegio agotó las acciones de seguimiento con la familia sin lograr que el estudiante regrese de manera regular a clases.</p>
      ${tablaEstudiante(e, [['Vereda o sector', e.vereda || '—'], ['Acudientes', acus || '—'], ['Director de grupo', d.director || '—']])}
      <h2>Situación de asistencia</h2>
      <p>En los registros de asistencia del colegio, el estudiante tiene <strong>${m.faltas} faltas sin excusa</strong> de ${m.evaluados} días de clase evaluados, con <strong>${m.seguidas} días seguidos</strong> sin asistir a la fecha de este oficio (asistencia: ${m.pct_asistencia} %).</p>
      <p><strong>Fechas de inasistencia sin excusa:</strong> ${fechasFaltas(m).replace(/<\/?p>/g, '')}</p>
      <h2>Acciones realizadas por el colegio</h2>${cronologia(d)}
      ${d.informe_orientacion ? `<h2>Informe de orientación escolar</h2><p>${esc(d.informe_orientacion.respuesta)}</p><p class="small">Compartido con autorización de la docente orientadora el ${esc(d.informe_orientacion.respondido_en.slice(0, 10))}.</p>` : ''}
      ${r.observaciones ? `<h2>Observaciones</h2><p>${esc(r.observaciones)}</p>` : ''}
      <h2>Solicitud</h2>
      <p>Solicitamos verificar la garantía de derechos del estudiante, en especial el derecho a la educación, y adoptar las medidas que correspondan con la familia. Agradecemos informar al colegio las decisiones tomadas para continuar el acompañamiento.</p>
      <p><strong>Anexos:</strong> ${anexos.length ? esc(anexos.join('; ')) + '; ' : ''}expediente de seguimiento del estudiante.</p>
      <p class="norma"><strong>Fundamento:</strong> ${FUNDAMENTO}<br>${DATOS}</p>
      <p>Atentamente,</p>
      <div class="firmas">${firma(i.rector, 'Rector(a)')}${firma(i.coordinador, 'Coordinador(a)')}</div>`;
  }

  function expediente(d) {
    const e = d.estudiante, m = d.metricas, r = d.riesgo, c = d.caso;
    return `${membrete(d.institucion, 'Expediente de seguimiento del estudiante', c ? c.consecutivo : null)}
      ${tablaEstudiante(e, [['Vereda o sector', e.vereda || '—'], ['Cómo llega', e.transporte || '—'], ['Director de grupo', d.director || '—'], ['Acudientes', d.acudientes.map(a => `${a.nombre}${P(a.parentesco)} · ${a.telefono}`).join('; ')]])}
      <h2>Asistencia</h2>
      <p>${m.evaluados} días de clase evaluados · ${m.faltas} faltas sin excusa · ${m.justificadas} justificadas · ${m.seguidas} seguidas a la fecha · ${m.tardes} llegadas tarde y ${m.evasiones} clases evadidas en el periodo · asistencia ${m.pct_asistencia} %.</p>
      <p><strong>Fechas sin excusa:</strong> ${fechasFaltas(m).replace(/<\/?p>/g, '')}</p>
      <h2>Índice de riesgo: ${esc(r.nivel)} (${r.puntos} puntos)</h2>
      ${r.motivos.length ? `<ul>${r.motivos.map(x => `<li>${esc(x.texto)} (+${x.puntos})</li>`).join('')}</ul>` : '<p>Sin señales.</p>'}
      ${c ? `<h2>Caso ${esc(c.consecutivo)}</h2><p>Estado: ${esc(c.estado)} · nivel actual: ${esc(c.nivel_nombre)} · abierto el ${esc(largo(c.abierto_en))}${c.simpade ? ' · reportado en SIMPADE el ' + esc(c.simpade.fecha.slice(0, 10)) : ''}.</p>
        <ul>${c.eventos.map(ev => `<li>${esc(ev.fecha.slice(0, 16))}: ${esc(ev.texto)}</li>`).join('')}</ul>` : ''}
      ${d.informe_orientacion ? `<h2>Informe de orientación escolar</h2><p>${esc(d.informe_orientacion.respuesta)}</p>` : ''}
      <h2>Seguimientos</h2>${cronologia(d)}
      ${d.senales.length ? `<h2>Señales de los docentes</h2><ul>${d.senales.map(s => `<li>${esc(s.fecha)} · ${esc(s.autor_nombre)}${s.asignatura ? ' (' + esc(s.asignatura) + ')' : ''}: ${esc(s.tipo_nombre)}. ${esc(s.nota)}</li>`).join('')}</ul>` : ''}
      <h2>Avisos enviados a la familia</h2>
      ${d.avisos.length ? `<table class="datos"><thead><tr><th>Fecha</th><th>Aviso</th><th>Leído</th></tr></thead><tbody>${d.avisos.slice(-25).map(a => `<tr><td>${esc(a.creado_en.slice(0, 16))}</td><td>${esc(a.texto)}</td><td>${a.leido_en ? esc(a.leido_en.slice(0, 16)) : 'No'}</td></tr>`).join('')}</tbody></table>` : '<p>Sin avisos.</p>'}
      <p class="norma">${DATOS}</p>
      <p class="small text-secondary">Generado el ${esc(largo(Almacen.hoy()))} a las ${esc(Almacen.ahora())}.</p>`;
  }

  try {
    const tipo = q.get('tipo'); const d = await Almacen.llamar('documento', { tipo, id: q.get('id') });
    const html = tipo === 'acta' ? acta(d) : tipo === 'remision' ? remision(d) : expediente(d);
    $('hoja').innerHTML = html;
    document.title = (tipo === 'acta' ? (d.seguimiento.consecutivo || 'Constancia') : tipo === 'remision' ? d.remision.consecutivo : 'Expediente') + ' · ' + d.estudiante.nombres + ' ' + d.estudiante.apellidos;
  } catch (e) { $('hoja').innerHTML = `<p class="text-danger">${esc(e.message)}</p>`; }
})();
