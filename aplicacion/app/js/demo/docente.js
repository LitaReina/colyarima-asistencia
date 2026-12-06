/* Módulo de la demostración: docente.
   Grupos del docente, lista de clase cruzada con portería y alertas de evasión.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';

  const acciones = {
    mis_grupos(d, C) {
      const u = C.exigir('docente', 'secretaria');
      // La secretaría consulta las listas de todos los docentes.
      const asig = u.rol === 'secretaria' ? C.D.docente_grupo : C.D.docente_grupo.filter(x => x.docente_id === u.id);
      return { grupos: asig.map(x => ({ id: x.grupo_id, nombre: C.grupo(x.grupo_id).nombre, sede: C.grupo(x.grupo_id).sede, asignatura: x.asignatura, docente_id: x.docente_id, docente: (C.D.personal.find(p => p.id === x.docente_id) || {}).nombre })) };
    },

    lista(d, C) {
      const u = C.exigir('docente', 'secretaria');
      const g = Number(d.grupo_id);
      const docente = u.rol === 'secretaria' ? Number(d.docente_id) : u.id;
      if (!C.D.docente_grupo.some(x => x.docente_id === docente && x.grupo_id === g)) throw new C.ErrorApp('Este grupo no está asignado a usted.', 403);
      const f = C.hoy();
      return {
        sin_control: C.sinControl(f, C.grupo(g).sede) || null,
        estudiantes: C.activos().filter(x => x.grupo_id === g).sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es')).map(x => {
          const i = C.e.ingresos.find(y => y.estudiante_id === x.id && y.fecha === f);
          const exc = C.e.excusas.some(y => y.estudiante_id === x.id && y.estado === 'aprobada' && y.desde <= f && f <= y.hasta);
          const previa = C.e.asistencia.find(a => a.estudiante_id === x.id && a.fecha === f && a.docente_id === docente && a.asignatura === d.asignatura);
          const ext = C.extender({ ...x });
          return { id: x.id, codigo: x.codigo, nombres: x.nombres, apellidos: x.apellidos, ingreso: i ? i.hora : null, excusa: exc, presente: previa ? previa.presente : null, permisos: ext.permisos || [], salida: ext.salida || null, foto: ext.foto || null };
        })
      };
    },

    guardar_lista(d, C) {
      const u = C.exigir('docente');
      const g = Number(d.grupo_id); const f = C.hoy(); let alertas = 0;
      if (!C.D.docente_grupo.some(x => x.docente_id === u.id && x.grupo_id === g)) throw new C.ErrorApp('Este grupo no está asignado a usted.', 403);
      (d.marcas || []).forEach(m => {
        const entro = C.e.ingresos.some(i => i.estudiante_id === m.estudiante_id && i.fecha === f);
        if (m.presente && !entro) {
          C.e.ingresos.push({ uid: C.nuevoUid(), estudiante_id: m.estudiante_id, fecha: f, hora: C.ahora(), medio: 'nombre', registrado_por: u.id });
          C.e.avisos = C.e.avisos.filter(a => !(a.estudiante_id === m.estudiante_id && a.tipo === 'inasistencia' && a.creado_en.startsWith(f)));
        }
        const evasion = !m.presente && entro;
        alertas += evasion ? 1 : 0;
        C.e.asistencia = C.e.asistencia.filter(a => !(a.estudiante_id === m.estudiante_id && a.fecha === f && a.docente_id === u.id && a.asignatura === d.asignatura));
        C.e.asistencia.push({ estudiante_id: m.estudiante_id, grupo_id: g, docente_id: u.id, asignatura: d.asignatura, fecha: f, presente: !!m.presente, alerta_evasion: evasion });
      });
      C.bit(u, 'lista_guardada', `${C.grupo(g).nombre}, ${d.asignatura}`);
      return { alertas };
    }
  };

  Almacen.modulo({ acciones });
})();
