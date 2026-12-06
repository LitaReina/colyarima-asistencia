/* Tablero Kanban de la página de metodología.
   Lee los issues del repositorio en GitHub (API pública, sin clave) y los reparte en columnas
   según su etiqueta "estado: ...". Los cerrados van a "Hecho". Si GitHub no responde,
   muestra la copia guardada al generar la página. */
(function () {
  'use strict';
  const REPO = 'LitaReina/colyarima-asistencia';
  const COLUMNAS = [
    { id: 'pendiente', nombre: 'Pendiente', etiqueta: 'estado: pendiente' },
    { id: 'listo', nombre: 'Listo para empezar', etiqueta: 'estado: listo' },
    { id: 'curso', nombre: 'En curso', etiqueta: 'estado: en curso', limite: 2 },
    { id: 'pruebas', nombre: 'En pruebas', etiqueta: 'estado: en pruebas', limite: 2 },
    { id: 'hecho', nombre: 'Hecho' }
  ];
  const MAX_HECHO = 6;
  const cont = document.getElementById('kanban');
  const fuente = document.getElementById('kanban-fuente');
  if (!cont) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function columnaDe(issue) {
    if (issue.state === 'closed') return 'hecho';
    const nombres = (issue.labels || []).map(l => l.name);
    const c = COLUMNAS.find(x => x.etiqueta && nombres.includes(x.etiqueta));
    return c ? c.id : 'pendiente';
  }

  function tipoDe(issue) {
    const n = (issue.labels || []).map(l => l.name);
    if (n.includes('tipo: error')) return { clase: 'error', texto: 'Error' };
    if (n.includes('tipo: prueba de usuario')) return { clase: 'prueba', texto: 'Prueba de usuario' };
    if (n.includes('tipo: mejora')) return { clase: 'mejora', texto: 'Mejora' };
    return { clase: 'historia', texto: 'Historia' };
  }

  function pintar(tarjetas, origen) {
    const grupos = {}; COLUMNAS.forEach(c => { grupos[c.id] = []; });
    tarjetas.forEach(t => grupos[t.col].push(t));
    cont.innerHTML = COLUMNAS.map(c => {
      const lista = grupos[c.id];
      const pasado = c.limite && lista.length > c.limite;
      const visibles = c.id === 'hecho' ? lista.slice(0, MAX_HECHO) : lista;
      const resto = lista.length - visibles.length;
      return `<section class="kanban-col${pasado ? ' excedida' : ''}" aria-label="${esc(c.nombre)}: ${lista.length} tarjeta(s)">
        <h3>${esc(c.nombre)} <span class="kanban-n">${lista.length}${c.limite ? ` / ${c.limite}` : ''}</span></h3>
        ${pasado ? '<p class="kanban-alerta">Se pasó del límite: termine algo antes de empezar otra tarjeta.</p>' : ''}
        <ul>${visibles.map(t => `<li class="kanban-tarjeta ${t.tipo.clase}">
          <span class="kanban-tipo">${esc(t.tipo.texto)}</span>
          ${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.titulo)}</a>` : esc(t.titulo)}</li>`).join('') || '<li class="kanban-vacia">Sin tarjetas</li>'}</ul>
        ${resto > 0 ? `<a class="small" href="https://github.com/${REPO}/issues?q=is%3Aissue+is%3Aclosed" target="_blank" rel="noopener">y ${resto} más en GitHub</a>` : ''}
      </section>`;
    }).join('');
    fuente.textContent = origen;
  }

  function desdeRespaldo() {
    try {
      const r = JSON.parse(document.getElementById('kanban-respaldo').textContent);
      const t = [...r.historias.map(h => ({ titulo: `${h.id} · ${h.titulo}`, col: h.estado === 'Hecho' ? 'hecho' : 'pendiente', tipo: { clase: 'historia', texto: 'Historia' } })),
                 ...r.errores.map(e => ({ titulo: `${e.id} · ${e.titulo}`, col: e.estado === 'Cerrado' ? 'hecho' : 'listo', tipo: { clase: 'error', texto: 'Error' } }))];
      pintar(t, 'No fue posible consultar GitHub en este momento; se muestra la copia guardada del tablero.');
    } catch (e) { fuente.textContent = 'No fue posible cargar el tablero.'; }
  }

  fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=100`, { headers: { Accept: 'application/vnd.github+json' } })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(issues => {
      const t = issues.filter(i => !i.pull_request).map(i => ({
        titulo: i.title, url: i.html_url, col: columnaDe(i), tipo: tipoDe(i),
        fecha: i.closed_at || i.updated_at
      })).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
      const ahora = new Date().toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });
      pintar(t, `Datos en vivo de GitHub, consultados el ${ahora}`);
    })
    .catch(desdeRespaldo);
})();
