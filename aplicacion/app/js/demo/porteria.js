/* Módulo de la demostración: portería.
   Ingreso con carnet o nombre, novedades de la entrada, día sin control (lluvia) y cierre del ingreso con avisos de inasistencia.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';
  function buscarEstudiante(C, d) {
    if (d.estudiante_id) return Number(d.estudiante_id);
    const x = C.activos().find(s => s.codigo === String(d.codigo || '').trim());
    if (!x) throw new C.ErrorApp('No hay un estudiante activo con ese código.', 404);
    return x.id;
  }
  function regIngreso(C, u, d) {
    const id = buscarEstudiante(C, d);
    const f = d.fecha || C.hoy();
    if (C.e.ingresos.some(i => i.estudiante_id === id && i.fecha === f)) return { uid: d.uid, ok: true, nuevo: false };
    C.e.ingresos.push({ uid: d.uid || C.nuevoUid(), estudiante_id: id, fecha: f, hora: d.hora || C.ahora(), medio: d.medio || 'carnet', registrado_por: u.id, registrado_nombre: C.registrador(u) });
    return { uid: d.uid, ok: true, nuevo: true };
  }
  function regNovedad(C, u, d) {
    const id = buscarEstudiante(C, d);
    if (!['sin_carnet', 'tarde', 'uniforme', 'otra'].includes(d.tipo_novedad)) throw new C.ErrorApp('Tipo de novedad no válido.');
    if (d.tipo_novedad === 'uniforme' && !['correa', 'medias', 'incorrecto'].includes(d.detalle)) throw new C.ErrorApp('Indique qué falta del uniforme.');
    if (d.tipo_novedad === 'otra' && !String(d.observacion || '').trim()) throw new C.ErrorApp('La observación es obligatoria cuando elige "Otra".');
    C.antesNovedad(u, d, id);
    const n = C.nov(C.e, id, d.fecha || C.hoy(), d.hora || C.ahora(), d.tipo_novedad, d.tipo_novedad === 'uniforme' ? d.detalle : null, d.observacion || null);
    n.uid = d.uid || n.uid; n.registrado_nombre = C.registrador(u);
    C.e.novedades.push(n);
    C.avisar(id, 'anotacion', 'Anotación de convivencia registrada en portería.', n.id);
    C.bit(u, 'novedad', `${C.est(id).nombres} ${C.est(id).apellidos}: ${d.tipo_novedad}`);
    return { uid: n.uid, ok: true };
  }
  const acciones = {
    estudiantes(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria', 'docente');
      let lista = C.activos().map(C.conGrupo).map(C.extender);
      if (u.rol === 'porteria' && u.sede_id) lista = lista.filter(x => x.sede === u.sede_id);
      return { estudiantes: lista.sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es')) };
    },

    ingreso(d, C) { const u = C.exigir('porteria', 'coordinacion', 'secretaria', 'docente'); return { resultados: [regIngreso(C, u, d)] }; },

    novedad(d, C) { const u = C.exigir('porteria', 'coordinacion', 'secretaria', 'docente'); return { resultados: [regNovedad(C, u, d)] }; },

    ingresos_hoy(d, C) {
      C.exigir('porteria', 'coordinacion', 'docente', 'secretaria');
      const f = (d && d.fecha) || C.hoy();
      return { ingresos: C.e.ingresos.filter(i => i.fecha === f).sort((a, b) => b.hora.localeCompare(a.hora)).map(i => ({ ...i, ...C.conGrupo(C.est(i.estudiante_id)) })) };
    },

    // ---------- Día sin control de ingreso (lluvia u otro motivo) ----------
    dia_sin_control(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria');
      const sede = u.sede_id || d.sede || 'A';
      const motivo = d.motivo === 'otro' ? 'otro' : 'lluvia';
      const obs = String(d.observacion || '').trim();
      if (motivo === 'otro' && !obs) throw new C.ErrorApp('Escriba el motivo.');
      if (C.sinControl(C.hoy(), sede)) throw new C.ErrorApp('Hoy ya está marcado como día sin control en esta sede.');
      C.e.jornadas.push({ fecha: C.hoy(), sede, motivo, observacion: obs, registrado_por: u.nombre, hora: C.ahora() });
      C.bit(u, 'dia_sin_control', `Sede ${sede}: ${motivo}${obs ? ' · ' + obs : ''}`);
      return {};
    },

    anular_dia_sin_control(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria');
      const sede = u.sede_id || d.sede || 'A';
      if (!C.sinControl(C.hoy(), sede)) throw new C.ErrorApp('Hoy no está marcado como día sin control.');
      C.e.jornadas = C.e.jornadas.filter(j => !(j.fecha === C.hoy() && j.sede === sede));
      C.bit(u, 'anula_dia_sin_control', `Sede ${sede}`);
      return {};
    },

    jornadas_hoy(d, C) {
      C.exigir();
      return { jornadas: (C.e.jornadas || []).filter(j => j.fecha === C.hoy()) };
    },

    cerrar_ingreso(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria');
      const f = C.hoy();
      if (C.e.cierres.includes(f)) throw new C.ErrorApp('El ingreso de hoy ya se cerró.');
      if (u.sede_id && C.sinControl(f, u.sede_id)) throw new C.ErrorApp('Hoy es día sin control de ingreso: no se envían avisos de inasistencia.');
      const entraron = new Set(C.e.ingresos.filter(i => i.fecha === f).map(i => i.estudiante_id));
      const conExcusa = new Set(C.e.excusas.filter(x => x.estado === 'aprobada' && x.desde <= f && f <= x.hasta).map(x => x.estudiante_id));
      let alcance = C.activos();
      if (u.rol === 'porteria' && u.sede_id) alcance = alcance.filter(x => C.grupo(x.grupo_id).sede === u.sede_id);
      const ausentes = alcance.filter(x => !entraron.has(x.id) && !conExcusa.has(x.id) && !C.sinControl(f, C.grupo(x.grupo_id).sede));
      ausentes.forEach(x => C.avisar(x.id, 'inasistencia', 'Inasistencia registrada hoy. Puede enviar la excusa desde la aplicación.'));
      C.e.cierres.push(f);
      C.bit(u, 'cierre_ingreso', `${ausentes.length} inasistencias`);
      return { inasistencias: ausentes.length, ausentes: ausentes.map(C.conGrupo) };
    }
  };

  Almacen.modulo({ acciones });
})();
