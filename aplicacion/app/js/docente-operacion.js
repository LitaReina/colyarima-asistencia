/* Docente: horario de hoy, cambios de horario y, para el director de grupo, aseo y comunicados al grupo. */
(function () {
  'use strict';
  const { esc, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);

  // Horario del día y cambios que afectan sus grupos.
  document.addEventListener('colyarima:clases', ev => {
    const c = ev.detail; if (!c || !$('clases-hoy')) return;
    const partes = c.cambios.map(x => `<div class="destacado ${x.tipo === 'entra_tarde' ? '' : 'azul'} my-0 mb-2 small"><i class="bi bi-clock-history"></i> <strong>${esc(x.texto)}</strong> ${esc(x.motivo)}</div>`);
    if (c.hoy.length) partes.push(`<div class="panel py-2 mb-3 small d-flex flex-wrap gap-2 align-items-center"><strong><i class="bi bi-calendar-day"></i> Hoy:</strong>${c.hoy.map(h => `<span class="estado ${c.actual && c.actual.bloque === h.bloque && c.actual.grupo_id === h.grupo_id ? 'alerta' : 'gris'}">${h.bloque}.ª ${esc(h.inicio)} · ${esc(h.grupo)} ${esc(h.asignatura)}</span>`).join('')}
      <a class="ms-auto" href="salidas.html"><i class="bi bi-telephone"></i> Llamada o salida anticipada</a></div>`);
    $('clases-hoy').innerHTML = partes.join('');
  });

  // Aseo y comunicados del director de grupo (se muestran dentro de "Dirección de grupo").
  window.DireccionExtra = async function (dir, cont) {
    let a;
    try { a = await Almacen.llamar('aseo_grupo', {}); } catch (e) { return; }
    const dias = [1, 2, 3, 4, 5];
    cont.innerHTML = `<div class="row g-3">
      <div class="col-lg-7"><section class="panel h-100" aria-labelledby="t-aseo"><h2 id="t-aseo" class="h5"><i class="bi bi-bucket"></i> Turnos de aseo</h2>
        <p class="small text-secondary">Marque quién hace el aseo cada día. Al guardar, el acudiente recibe el aviso de que ese día su hijo sale unos minutos más tarde.</p>
        <div class="table-responsive tabla-colyarima"><table class="table table-sm align-middle mb-0"><thead><tr><th scope="col">Estudiante</th>${dias.map(d => `<th scope="col" class="text-center">${esc(a.nombres_dias[d].slice(0, 3))}</th>`).join('')}</tr></thead>
        <tbody>${a.estudiantes.map(x => `<tr><td class="small">${esc(x.apellidos)}, ${esc(x.nombres.split(' ')[0])}</td>${dias.map(d => `<td class="text-center"><input class="form-check-input" type="checkbox" aria-label="${esc(x.nombres)} ${esc(a.nombres_dias[d])}" data-aseo="${d}|${x.id}" ${(a.dias[d] || []).includes(x.id) ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <button class="btn btn-primary btn-sm mt-2" id="btn-aseo"><i class="bi bi-save"></i> Guardar y avisar a las familias</button>
        ${a.actualizado ? `<span class="small text-secondary ms-2">Última actualización: ${esc(a.actualizado)}</span>` : ''}</section></div>
      <div class="col-lg-5"><form class="panel h-100" id="form-com-dir" novalidate><h2 class="h5"><i class="bi bi-megaphone"></i> Comunicado a las familias de ${esc(dir.grupo.nombre)}</h2>
        <label class="form-label" for="cd-titulo">Título</label><input class="form-control mb-2" id="cd-titulo" maxlength="80" placeholder="Por ejemplo: salida pedagógica">
        <label class="form-label" for="cd-texto">Mensaje</label><textarea class="form-control mb-2" id="cd-texto" rows="3" maxlength="1200"></textarea>
        <p class="small text-secondary">Llega al resumen del día de cada acudiente, sin sonar.</p>
        <button class="btn btn-outline-primary btn-sm"><i class="bi bi-send"></i> Enviar</button></form></div></div>`;
    $('btn-aseo').addEventListener('click', async () => {
      const sel = {}; dias.forEach(d => { sel[d] = []; });
      cont.querySelectorAll('[data-aseo]:checked').forEach(c => { const [d, id] = c.dataset.aseo.split('|'); sel[d].push(Number(id)); });
      try { await Almacen.llamar('guardar_aseo', { dias: sel }); aviso('Turnos de aseo guardados. Las familias recibieron el aviso.'); } catch (e) { errorAmigable(e); }
    });
    $('form-com-dir').addEventListener('submit', async ev => {
      ev.preventDefault();
      try { const r = await Almacen.llamar('crear_comunicado', { tipo: 'general', titulo: $('cd-titulo').value, texto: $('cd-texto').value }); aviso(`Comunicado enviado a ${r.estudiantes} familias.`); ev.target.reset(); } catch (e) { errorAmigable(e); }
    });
  };
})();
