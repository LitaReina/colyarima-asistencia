/* Panel de coordinación: indicadores, novedades, alertas, reincidencia y excusas. */
(async function () {
  'use strict';
  const { esc, textoNovedad, aviso, errorAmigable, MOTIVOS } = App;
  const $ = id => document.getElementById(id);
  let usuario;
  try { usuario = await App.exigirRol('coordinacion', 'secretaria'); } catch (e) { return; }
  // La secretaría entra a este panel desde su módulo; las decisiones disciplinarias son de coordinación.
  const esSecretaria = usuario.rol === 'secretaria';
  if (esSecretaria) {
    const enlace = document.createElement('a');
    enlace.className = 'btn btn-sm btn-outline-light'; enlace.href = 'secretaria.html';
    enlace.innerHTML = '<i class="bi bi-arrow-left"></i> Secretaría';
    document.querySelector('[data-salir]').before(enlace);
  }
  $('fecha-hoy').textContent = App.fechaLarga(Almacen.hoy());

  const ESTADO_NOV = { registrada: ['aviso', 'Por revisar'], anotacion: ['info', 'Anotación'], falta_manual: ['alerta', 'Falta del manual'], anulada: ['gris', 'Anulada'] };

  async function cargar() {
    const p = await Almacen.llamar('panel');
    const pct = p.total ? Math.round(p.ingresaron * 100 / p.total) : 0;
    $('k-asistencia').textContent = `${pct} %`;
    $('k-faltan').textContent = p.total - p.ingresaron;
    $('k-novedades').textContent = p.novedades.length;
    $('k-excusas').textContent = p.excusas.length;

    // Alertas que piden decisión hoy: "Otra novedad" sin revisar y posibles evasiones.
    const otras = p.novedades.filter(n => n.tipo === 'otra' && n.estado === 'registrada');
    const lluvia = (p.jornadas || []).map(j => `<div class="destacado azul" role="status"><i class="bi bi-cloud-rain-heavy"></i>
      <strong>Hoy, Sede ${esc(j.sede)}: día sin control de ingreso por ${j.motivo === 'lluvia' ? 'lluvia' : 'otro motivo'}</strong>${j.observacion ? ' · ' + esc(j.observacion) : ''}
      <span class="small text-secondary">(marcado por ${esc(j.registrado_por)} a las ${esc(j.hora)}). No se envían avisos de inasistencia de esa sede.</span></div>`).join('');
    $('alertas').innerHTML = lluvia + otras.map(n => `
      <div class="destacado rojo d-flex flex-wrap gap-3 justify-content-between align-items-center" role="alert">
        <div><span class="estado alerta mb-1"><i class="bi bi-exclamation-octagon-fill"></i> Otra novedad · revisar hoy</span><br>
          <strong>${esc(n.nombres)} ${esc(n.apellidos)} · ${esc(n.grupo)} · ${esc(n.hora)}</strong><br>
          Portería: "${esc(n.observacion)}"</div>
        ${esSecretaria ? '<span class="small text-secondary">La decisión la toma coordinación.</span>' : `<div class="d-flex flex-wrap gap-2 align-items-center">
          <label class="visually-hidden" for="mot-${n.id}">Motivo para anular</label>
          <input class="form-control form-control-sm w-auto" id="mot-${n.id}" placeholder="Motivo (solo si anula)">
          <button class="btn btn-sm btn-primary" data-decidir="${n.id}" data-decision="anotacion">Dejar como anotación</button>
          <button class="btn btn-sm btn-danger" data-decidir="${n.id}" data-decision="falta_manual">Falta del manual</button>
          <button class="btn btn-sm btn-outline-secondary" data-decidir="${n.id}" data-decision="anulada">Anular con motivo</button>
        </div>`}
      </div>`).join('') + p.evasiones.map(a => `
      <div class="destacado d-flex flex-wrap justify-content-between gap-2" role="alert">
        <div><span class="estado aviso"><i class="bi bi-person-exclamation"></i> Posible evasión de clase</span><br>
        <strong>${esc(a.nombres)} ${esc(a.apellidos)} · ${esc(a.grupo)}</strong>: ingresó por portería pero no estaba en ${esc(a.asignatura)}.</div></div>`).join('');

    $('tabla-novedades').innerHTML = p.novedades.map(n => {
      const [c, t] = ESTADO_NOV[n.estado] || ESTADO_NOV.registrada;
      return `<tr><td class="mono">${esc(n.hora)}</td><td>${esc(n.nombres)} ${esc(n.apellidos)}<br><small class="text-secondary">${esc(n.grupo)}</small></td>
        <td>${esc(textoNovedad(n))}<br><span class="estado ${c}">${t}</span></td>
        <td>${n.enterado_en ? '<span class="estado ok"><i class="bi bi-check2-all"></i> Enterado</span>' : '<span class="estado gris">Sin leer</span>'}</td></tr>`;
    }).join('') || '<tr><td colspan="4" class="text-secondary">Sin novedades hoy. Registre una desde portería para verla aquí.</td></tr>';

    $('lista-reincidentes').innerHTML = p.reincidentes.map(r => `<li class="list-group-item d-flex justify-content-between align-items-center px-0">
      <span><strong>${esc(r.nombres)} ${esc(r.apellidos)}</strong><br><small class="text-secondary">${esc(r.grupo)}</small></span>
      <span class="estado alerta">${r.anotaciones} anotaciones</span></li>`).join('') || '<li class="list-group-item px-0 text-secondary">Ningún estudiante en reincidencia.</li>';

    $('lista-excusas').innerHTML = p.excusas.map(x => `<article class="aviso-item info">
      <div class="d-flex justify-content-between flex-wrap gap-2"><strong>${esc(x.nombres)} ${esc(x.apellidos)} · ${esc(x.grupo)}</strong>
      <span class="small text-secondary">${esc(x.desde)}${x.hasta !== x.desde ? ' a ' + esc(x.hasta) : ''}</span></div>
      <div class="small">${esc(MOTIVOS[x.motivo])}: ${esc(x.descripcion)}</div>
      <div class="small mt-1">${x.tiene_soporte ? '<i class="bi bi-paperclip"></i> Con soporte' : '<span class="text-secondary">Sin soporte</span>'}</div>
      <label class="visually-hidden" for="com-${x.id}">Comentario para el acudiente</label>
      <input class="form-control form-control-sm my-2" id="com-${x.id}" placeholder="Comentario para el acudiente (obligatorio si no aprueba)">
      <div class="d-flex gap-2"><button class="btn btn-sm btn-success" data-excusa="${x.id}" data-estado="aprobada"><i class="bi bi-check2"></i> Aprobar</button>
      <button class="btn btn-sm btn-outline-danger" data-excusa="${x.id}" data-estado="rechazada"><i class="bi bi-x"></i> No aprobar</button></div></article>`).join('')
      || '<p class="text-secondary mb-0">No hay excusas pendientes.</p>';

    {
      const b = await Almacen.llamar('bitacora');
      const ACC = { login: 'inició sesión', logout: 'cerró sesión', novedad: 'registró novedad', decision_novedad: 'decidió novedad', revision_excusa: 'revisó excusa', excusa_enviada: 'envió excusa', enterado: 'marcó enterado', cierre_ingreso: 'cerró el ingreso', lista_guardada: 'guardó lista' };
      $('lista-bitacora').innerHTML = b.registros.slice(0, 10).map(r => `<li class="border-bottom py-1"><span class="mono text-secondary">${esc(r.creado_en.slice(11))}</span> <strong>${esc(r.usuario)}</strong> ${esc(ACC[r.accion] || r.accion)} <span class="text-secondary">${esc(r.detalle)}</span></li>`).join('');
    }
    conectarBotones();
  }

  function conectarBotones() {
    document.querySelectorAll('[data-decidir]').forEach(b => b.addEventListener('click', async () => {
      const motivo = document.getElementById('mot-' + b.dataset.decidir).value.trim();
      if (b.dataset.decision === 'anulada' && !motivo) { aviso('Para anular hay que escribir el motivo.', 'aviso'); document.getElementById('mot-' + b.dataset.decidir).focus(); return; }
      try {
        await Almacen.llamar('decidir_novedad', { id: b.dataset.decidir, decision: b.dataset.decision, motivo });
        aviso('Decisión guardada en el historial del estudiante.', 'ok');
        await cargar();
      } catch (e) { errorAmigable(e); }
    }));
    document.querySelectorAll('[data-excusa]').forEach(b => b.addEventListener('click', async () => {
      const comentario = document.getElementById('com-' + b.dataset.excusa).value.trim();
      try {
        await Almacen.llamar('revisar_excusa', { id: b.dataset.excusa, estado: b.dataset.estado, comentario });
        aviso(b.dataset.estado === 'aprobada' ? 'Excusa aprobada. La falta queda justificada para todos los docentes.' : 'Excusa no aprobada. El acudiente recibe el comentario.', 'ok');
        await cargar();
      } catch (e) { errorAmigable(e); }
    }));
  }

  $('btn-actualizar').addEventListener('click', () => cargar().catch(errorAmigable));
  try { await cargar(); } catch (e) { errorAmigable(e); }
})();
