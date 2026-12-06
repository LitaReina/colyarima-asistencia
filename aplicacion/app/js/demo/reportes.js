/* Módulo de la demostración: reportes.
   Planillas por fechas con T, U y C, resúmenes por grupo y ficha completa de un estudiante.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';

  const acciones = {
    // ---------- Reportes (coordinación y secretaría) ----------
    reporte(d, C) {
      C.exigir('coordinacion', 'secretaria');
      const desde = d.desde || C.hoy(), hasta = d.hasta || C.hoy();
      if (hasta < desde) throw new C.ErrorApp('La fecha final no puede ser anterior a la inicial.');
      const enFiltro = x => {
        const g = C.grupo(x.grupo_id);
        return (!d.sede || g.sede === d.sede) && (!d.grupo_id || g.id === Number(d.grupo_id));
      };
      const ests = C.D.estudiantes.filter(x => enFiltro(x) && (x.estado || 'activo') === 'activo');
      const ids = new Set(ests.map(x => x.id));
      const novedades = C.e.novedades.filter(n => ids.has(n.estudiante_id) && n.fecha >= desde && n.fecha <= hasta && n.estado !== 'anulada')
        .map(n => ({ fecha: n.fecha, hora: n.hora, estudiante_id: n.estudiante_id, tipo: n.tipo, detalle: n.detalle, observacion: n.observacion, estado: n.estado, enterado: !!n.enterado_en }));
      // Días de clase = días en que portería registró ingresos.
      // Hoy solo cuenta para inasistencias cuando ya se cerró el ingreso.
      const jornadas = (C.e.jornadas || []).filter(j => j.fecha >= desde && j.fecha <= hasta);
      const dias = [...new Set(C.e.ingresos.filter(i => i.fecha >= desde && i.fecha <= hasta).map(i => i.fecha).concat(jornadas.map(j => j.fecha)))].sort()
        .filter(f => f !== C.hoy() || C.e.cierres.includes(f));
      const inasistencias = [];
      dias.forEach(f => ests.forEach(x => {
        if (C.sinControl(f, C.grupo(x.grupo_id).sede)) return; // día de lluvia: no cuenta como inasistencia
        if (C.e.ingresos.some(i => i.estudiante_id === x.id && i.fecha === f)) return;
        const just = C.e.excusas.some(e => e.estudiante_id === x.id && e.estado === 'aprobada' && e.desde <= f && f <= e.hasta);
        inasistencias.push({ fecha: f, estudiante_id: x.id, justificada: just });
      }));
      return { desde, hasta, dias, jornadas, estudiantes: ests.map(C.conGrupo), novedades, inasistencias };
    },

    // ---------- Ficha completa de un estudiante (secretaría y coordinación) ----------
    ficha_estudiante(d, C) {
      C.exigir('secretaria', 'coordinacion');
      const x = C.D.estudiantes.find(e => e.id === Number(d.id));
      if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      const acus = C.D.relaciones.filter(r => r.estudiante_id === x.id).map(r => ({ ...C.D.acudientes.find(a => a.id === r.acudiente_id), parentesco: r.parentesco }));
      const nombreAcu = id => (C.D.acudientes.find(a => a.id === id) || {}).nombre || '';
      const nombreDoc = id => (C.D.personal.find(p => p.id === id) || {}).nombre || '';
      return {
        estudiante: { ...C.conGrupo(x), estado: x.estado || 'activo' },
        acudientes: acus.map(a => ({ nombre: a.nombre, documento: a.documento, telefono: a.telefono, parentesco: a.parentesco })),
        ingresos: C.e.ingresos.filter(i => i.estudiante_id === x.id).map(i => ({ fecha: i.fecha, hora: i.hora, medio: i.medio })).sort((a, b) => b.fecha.localeCompare(a.fecha)),
        novedades: C.e.novedades.filter(n => n.estudiante_id === x.id).map(n => ({ fecha: n.fecha, hora: n.hora, tipo: n.tipo, detalle: n.detalle, observacion: n.observacion, estado: n.estado, motivo_decision: n.motivo_decision, enterado_en: n.enterado_en, descargos: n.descargos })).sort((a, b) => b.fecha.localeCompare(a.fecha)),
        avisos: C.e.avisos.filter(a => a.estudiante_id === x.id).map(a => ({ tipo: a.tipo, texto: a.texto, creado_en: a.creado_en, leido_en: a.leido_en, acudiente: nombreAcu(a.usuario_id) })).sort((a, b) => b.creado_en.localeCompare(a.creado_en)),
        excusas: C.e.excusas.filter(e => e.estudiante_id === x.id).map(e => ({ desde: e.desde, hasta: e.hasta, motivo: e.motivo, descripcion: e.descripcion, estado: e.estado, comentario: e.comentario, soporte: e.soporte })),
        asistencia: C.e.asistencia.filter(a => a.estudiante_id === x.id).map(a => ({ fecha: a.fecha, asignatura: a.asignatura, docente: nombreDoc(a.docente_id), presente: a.presente, alerta_evasion: a.alerta_evasion }))
      };
    }
  };

  Almacen.modulo({ acciones });
})();
