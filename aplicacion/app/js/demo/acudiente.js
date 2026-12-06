/* Módulo de la demostración: acudiente.
   Hijos del acudiente, avisos, acuse de enterado con descargos y excusas.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';

  const acciones = {
    mis_estudiantes(d, C) {
      const u = C.exigir('acudiente');
      return { estudiantes: C.D.relaciones.filter(r => r.acudiente_id === u.id).map(r => C.extender(C.conGrupo(C.est(r.estudiante_id)))) };
    },

    avisos(d, C) {
      const u = C.exigir('acudiente');
      const lista = C.e.avisos.filter(a => a.usuario_id === u.id).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map(a => {
        const r = { ...a };
        if (a.tipo === 'anotacion') {
          const n = C.e.novedades.find(x => x.id === a.referencia_id);
          if (n) Object.assign(r, { novedad_tipo: n.tipo, detalle: n.detalle, observacion: n.observacion, hora: n.hora, enterado_en: n.enterado_en, estado_novedad: n.estado });
        }
        if (a.tipo === 'excusa') {
          const x = C.e.excusas.find(e => e.id === a.referencia_id);
          if (x) r.comentario = x.comentario;
        }
        return r;
      });
      return { avisos: lista };
    },

    enterado(d, C) {
      const u = C.exigir('acudiente');
      const a = C.e.avisos.find(x => x.id === Number(d.aviso_id) && x.usuario_id === u.id);
      if (!a) throw new C.ErrorApp('Aviso no encontrado.', 404);
      a.leido_en = a.leido_en || `${C.hoy()} ${C.ahora()}`;
      if (a.tipo === 'anotacion') {
        const n = C.e.novedades.find(x => x.id === a.referencia_id);
        if (n) { n.enterado_en = n.enterado_en || a.leido_en; if (d.descargos) n.descargos = String(d.descargos).slice(0, 800); }
      }
      C.bit(u, 'enterado');
      return {};
    },

    excusa(d, C) {
      const u = C.exigir('acudiente');
      const estId = Number(d.estudiante_id);
      if (!C.D.relaciones.some(r => r.acudiente_id === u.id && r.estudiante_id === estId)) throw new C.ErrorApp('Este estudiante no está a su cargo.', 403);
      const desde = d.desde || C.hoy(); const hasta = d.hasta || desde;
      if (hasta < desde) throw new C.ErrorApp('La fecha final no puede ser anterior a la inicial.');
      if (C.diasHabilesEntre(desde, C.hoy()) > 3) throw new C.ErrorApp('Pasaron más de 3 días hábiles. Acérquese a coordinación.');
      if (!String(d.descripcion || '').trim()) throw new C.ErrorApp('Describa el motivo de la inasistencia.');
      if (d.soporteNombre && !/\.(jpe?g|pdf)$/i.test(d.soporteNombre)) throw new C.ErrorApp('El soporte debe ser JPG o PDF.');
      const x = { id: C.e.seq++, estudiante_id: estId, desde, hasta, motivo: d.motivo, descripcion: String(d.descripcion).slice(0, 500), soporte: d.soporteNombre || null, estado: 'pendiente', comentario: null, enviada_en: `${C.hoy()} ${C.ahora()}` };
      C.e.excusas.push(x);
      C.bit(u, 'excusa_enviada', C.est(estId).nombres);
      return { id: x.id };
    },

    mis_excusas(d, C) {
      const u = C.exigir('acudiente');
      const mios = C.D.relaciones.filter(r => r.acudiente_id === u.id).map(r => r.estudiante_id);
      return { excusas: C.e.excusas.filter(x => mios.includes(x.estudiante_id)).map(x => ({ ...x, ...C.conGrupo(C.est(x.estudiante_id)), id: x.id })).reverse() };
    }
  };

  Almacen.modulo({ acciones });
})();
