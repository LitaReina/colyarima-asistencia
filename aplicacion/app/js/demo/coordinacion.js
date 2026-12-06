/* Módulo de la demostración: coordinación.
   Panel del día, decisión sobre las novedades de portería, revisión de excusas y bitácora.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';
  function esReincidente(diasIngreso, diasNovedad) {
    let seguidos = 0;
    for (const dia of [...new Set(diasIngreso)].sort()) {
      if (diasNovedad.includes(dia)) { if (++seguidos >= 3) return true; } else seguidos = 0;
    }
    return false;
  }
  const acciones = {
    panel(d, C) {
      C.exigir('coordinacion', 'secretaria');
      const f = C.hoy();
      const novedades = C.e.novedades.filter(n => n.fecha === f).sort((a, b) => b.hora.localeCompare(a.hora)).map(n => ({ ...n, ...C.conGrupo(C.est(n.estudiante_id)), id: n.id }));
      const excusas = C.e.excusas.filter(x => x.estado === 'pendiente').map(x => ({ ...x, ...C.conGrupo(C.est(x.estudiante_id)), id: x.id, tiene_soporte: !!x.soporte }));
      const evasiones = C.e.asistencia.filter(a => a.fecha === f && a.alerta_evasion).map(a => ({ ...a, ...C.conGrupo(C.est(a.estudiante_id)) }));
      const reincidentes = [];
      C.D.estudiantes.forEach(x => {
        const ns = C.e.novedades.filter(n => n.estudiante_id === x.id && n.estado !== 'anulada');
        const diasNov = [...new Set(ns.map(n => n.fecha))];
        if (diasNov.length < 3) return;
        const diasIng = C.e.ingresos.filter(i => i.estudiante_id === x.id).map(i => i.fecha).concat(diasNov);
        if (esReincidente(diasIng, diasNov)) reincidentes.push({ ...C.conGrupo(x), anotaciones: ns.length });
      });
      return { jornadas: (C.e.jornadas || []).filter(j => j.fecha === f), total: C.activos().length, ingresaron: C.e.ingresos.filter(i => i.fecha === f).length, novedades, excusas, evasiones, reincidentes, cerrado: C.e.cierres.includes(f) };
    },

    decidir_novedad(d, C) {
      const u = C.exigir('coordinacion');
      const n = C.e.novedades.find(x => x.id === Number(d.id));
      if (!n) throw new C.ErrorApp('Novedad no encontrada.', 404);
      if (!['anotacion', 'falta_manual', 'anulada'].includes(d.decision)) throw new C.ErrorApp('Decisión no válida.');
      if (d.decision === 'anulada' && !String(d.motivo || '').trim()) throw new C.ErrorApp('Escriba el motivo para anular.');
      n.estado = d.decision; n.motivo_decision = d.motivo || null;
      C.bit(u, 'decision_novedad', `${C.est(n.estudiante_id).nombres}: ${d.decision}`);
      return {};
    },

    revisar_excusa(d, C) {
      const u = C.exigir('coordinacion', 'secretaria');
      const x = C.e.excusas.find(e => e.id === Number(d.id));
      if (!x) throw new C.ErrorApp('Excusa no encontrada.', 404);
      if (!['aprobada', 'rechazada'].includes(d.estado)) throw new C.ErrorApp('Estado no válido.');
      if (d.estado === 'rechazada' && !String(d.comentario || '').trim()) throw new C.ErrorApp('Escriba un comentario para el acudiente.');
      x.estado = d.estado; x.comentario = d.comentario || null; x.revisada_en = `${C.hoy()} ${C.ahora()}`;
      C.avisar(x.estudiante_id, 'excusa', d.estado === 'aprobada' ? 'Su excusa fue aprobada.' : 'Su excusa fue revisada. Consulte el comentario en la aplicación.', x.id);
      C.bit(u, 'revision_excusa', `${C.est(x.estudiante_id).nombres}: ${d.estado}`);
      return {};
    },

    bitacora(d, C) { C.exigir('coordinacion', 'secretaria'); return { registros: C.e.bitacora.slice(0, 200) }; }
  };

  Almacen.modulo({ acciones });
})();
