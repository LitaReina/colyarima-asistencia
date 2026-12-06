/* Lista de clase: cruza la asistencia del salón con el ingreso por portería. */
(async function () {
  'use strict';
  const { esc, iniciales, colorAvatar, aviso, errorAmigable } = App;
  const $ = id => document.getElementById(id);
  let grupos = [];
  let usuario;
  try { usuario = await App.exigirRol('docente', 'secretaria'); } catch (e) { return; }
  // La secretaría consulta las listas de todos los docentes, sin modificarlas.
  const consulta = usuario.rol === 'secretaria';
  if (consulta) {
    $('btn-guardar').hidden = true;
    document.querySelector('h1').textContent = 'Listas de clase (consulta)';
    const enlace = document.createElement('a');
    enlace.className = 'btn btn-sm btn-outline-light'; enlace.href = 'secretaria.html';
    enlace.innerHTML = '<i class="bi bi-arrow-left"></i> Secretaría';
    document.querySelector('[data-salir]').before(enlace);
  }
  $('fecha-hoy').textContent = App.fechaLarga(Almacen.hoy());

  const actual = () => grupos[Number($('grupo').value)];

  async function cargarGrupos() {
    const r = await Almacen.llamar('mis_grupos');
    grupos = r.grupos;
    $('grupo').innerHTML = grupos.map((g, i) => `<option value="${i}">${esc(g.nombre)} · ${esc(g.asignatura)} · Sede ${esc(g.sede)}${consulta ? ' · ' + esc(g.docente) : ''}</option>`).join('');
    // Abre la clase que el docente tiene ahora según el horario.
    if (!consulta) {
      const c = await Almacen.llamar('clase_actual').catch(() => null);
      if (c && c.actual) { const i = grupos.findIndex(g => g.id === c.actual.grupo_id && g.asignatura === c.actual.asignatura); if (i >= 0) $('grupo').value = i; }
      document.dispatchEvent(new CustomEvent('colyarima:clases', { detail: c }));
    }
    await cargarLista();
  }

  async function cargarLista() {
    const g = actual();
    const r = await Almacen.llamar('lista', { grupo_id: g.id, asignatura: g.asignatura, docente_id: g.docente_id || '' }, { metodo: 'GET' });
    $('aviso-lluvia').innerHTML = r.sin_control ? `<div class="destacado azul small" role="status"><i class="bi bi-cloud-rain-heavy"></i>
      <strong>Hoy no hubo control en portería (${r.sin_control.motivo === 'lluvia' ? 'lluvia' : 'otro motivo'}).</strong> Marque la asistencia aquí en el salón: al guardar, quien quede presente se registra como ingreso.</div>` : '';
    $('tabla-lista').innerHTML = r.estudiantes.map(e => {
      const presente = e.presente !== null && e.presente !== undefined ? e.presente : !!e.ingreso;
      const porteria = e.ingreso ? `<span class="estado ok"><i class="bi bi-door-open"></i> ${esc(e.ingreso)}</span>`
        : e.excusa ? '<span class="estado info"><i class="bi bi-file-earmark-check"></i> Excusa</span>' : '<span class="estado gris">Sin registro</span>';
      return `<tr class="fila-lista ${presente ? '' : 'ausente'}" data-id="${e.id}" data-ingreso="${e.ingreso ? 1 : 0}">
        <td><div class="d-flex align-items-center gap-2">${e.foto ? `<img class="avatar chico" src="${e.foto}" alt="">` : `<span class="avatar chico" style="background:${colorAvatar(e.id)}">${esc(iniciales(e.nombres, e.apellidos))}</span>`}
          ${consulta ? `<span>${esc(e.apellidos)}, ${esc(e.nombres)}</span>` : `<a href="expediente.html?id=${e.id}" title="Ver expediente">${esc(e.apellidos)}, ${esc(e.nombres)}</a>`}</div></td>
        <td>${porteria}${(e.permisos || []).map(p => ` <span class="estado ok" title="${esc(p.motivo)}"><i class="bi bi-patch-check"></i> Permiso ${esc(p.tipo_nombre.toLowerCase())}</span>`).join('')}${e.salida && e.salida.estado === 'salio' ? ` <span class="estado gris"><i class="bi bi-box-arrow-right"></i> Salió ${esc(e.salida.hora_salida)}</span>` : e.salida && e.salida.estado === 'autorizada' ? ' <span class="estado alerta">Salida autorizada</span>' : ''}</td>
        <td class="text-center"><div class="form-check form-switch d-inline-block">
          <input class="form-check-input" type="checkbox" role="switch" id="p-${e.id}" ${presente ? 'checked' : ''} ${(e.excusa && !e.ingreso) || consulta ? 'disabled' : ''}>
          <label class="visually-hidden" for="p-${e.id}">Presente ${esc(e.nombres)}</label></div></td></tr>`;
    }).join('');
    $('tabla-lista').querySelectorAll('input[type=checkbox]').forEach(c => c.addEventListener('change', () => {
      c.closest('tr').classList.toggle('ausente', !c.checked); resumen();
    }));
    resumen();
  }

  function resumen() {
    const filas = [...$('tabla-lista').querySelectorAll('tr')];
    const presentes = filas.filter(f => f.querySelector('input').checked).length;
    const evasion = filas.filter(f => !f.querySelector('input').checked && f.dataset.ingreso === '1').length;
    $('resumen').innerHTML = `<strong>${presentes}</strong> de ${filas.length} presentes` + (evasion ? ` · <span class="text-danger fw-semibold"><i class="bi bi-exclamation-triangle"></i> ${evasion} entró por portería y no está en clase</span>` : '');
  }

  $('grupo').addEventListener('change', () => cargarLista().catch(errorAmigable));
  $('btn-guardar').addEventListener('click', async () => {
    const g = actual();
    const marcas = [...$('tabla-lista').querySelectorAll('tr')].filter(f => !f.querySelector('input').disabled)
      .map(f => ({ estudiante_id: Number(f.dataset.id), presente: f.querySelector('input').checked }));
    try {
      const r = await Almacen.llamar('guardar_lista', { grupo_id: g.id, asignatura: g.asignatura, marcas });
      aviso(r.alertas ? `Lista guardada. Coordinación recibió ${r.alertas} alerta(s) de posible evasión.` : 'Lista guardada.', r.alertas ? 'aviso' : 'ok');
      await cargarLista();
    } catch (e) { errorAmigable(e); }
  });

  try { await cargarGrupos(); } catch (e) { errorAmigable(e); }
})();
