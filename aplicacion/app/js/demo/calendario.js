/* Módulo de la demostración: calendario y año lectivo.
   Periodos, recesos, días sin clase, festivos, horas de clase, inicio del año y promoción de los estudiantes.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra } = window.DemoBase;

  const acciones = {
    // ===== Calendario =====
    calendario(d, C) {
      C.exigir(); asegurar(C.e);
      const anio = Number(d.anio) || anioActivo(C.e);
      const per = (C.e.calendario.periodos || []).map(p => ({ ...p, semanas: semanasDelPeriodo(p).filter(s => diasClase(C, s < p.inicio ? p.inicio : s, mas(s, 4) > p.fin ? p.fin : mas(s, 4)) > 0).length, dias_clase: diasClase(C, p.inicio, p.fin) }));
      return {
        anio, anio_activo: anioActivo(C.e), periodos: per, dias_sin_clase: C.e.calendario.dias_sin_clase.slice().sort((a, b) => a.desde.localeCompare(b.desde)),
        festivos: Calendario.festivos(anio), bloques: Calendario.bloquesActuales(), ajustados: Object.keys(C.e.bloques || {}), niveles: Calendario.NOMBRE_NIVEL, sedes: C.D.sedes,
        hoy: { ...Calendario.infoDia(C.hoy(), C.e.calendario), jornada_unica: jornadaUnica(C.e, C.hoy()) }
      };
    },
    guardar_periodo(d, C) {
      const u = C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      const n = Number(d.numero); const p = C.e.calendario.periodos.find(x => x.numero === n);
      if (!p) throw new C.ErrorApp('Periodo no encontrado.', 404);
      if (!d.inicio || !d.fin || d.inicio >= d.fin) throw new C.ErrorApp('La fecha de inicio debe ser anterior a la de cierre.');
      const otro = C.e.calendario.periodos.find(x => x.numero !== n && !(d.fin < x.inicio || d.inicio > x.fin));
      if (otro) throw new C.ErrorApp(`Las fechas se cruzan con el periodo ${otro.numero}.`);
      Object.assign(p, { inicio: d.inicio, fin: d.fin, jornada_unica: d.jornada_unica !== false && d.jornada_unica !== 'no' });
      C.bit(u, 'periodo', `P${n}: ${d.inicio} a ${d.fin}${p.jornada_unica ? '' : ' sin jornada única'}`);
      return {};
    },
    agregar_dia_sin_clase(d, C) {
      const u = C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      if (!d.desde || !(d.hasta || d.desde)) throw new C.ErrorApp('Indique las fechas.');
      const hasta = d.hasta || d.desde; if (hasta < d.desde) throw new C.ErrorApp('La fecha final es anterior a la inicial.');
      const motivo = txt(d.motivo); if (!motivo) throw new C.ErrorApp('Escriba el motivo.');
      const x = { id: C.e.seq++, desde: d.desde, hasta, tipo: d.tipo === 'receso' ? 'receso' : 'sin_clase', motivo, sede_id: d.sede_id || null };
      C.e.calendario.dias_sin_clase.push(x); C.bit(u, 'dia_sin_clase', `${x.desde} a ${x.hasta}: ${motivo}`);
      return { id: x.id };
    },
    borrar_dia_sin_clase(d, C) {
      const u = C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      C.e.calendario.dias_sin_clase = C.e.calendario.dias_sin_clase.filter(x => x.id !== Number(d.id)); C.bit(u, 'borra_dia_sin_clase', String(d.id));
      return {};
    },
    /** Lo que todos deben saber hoy: si hay clase, cambios de horario, permisos y comunicados. */
    hoy_info(d, C) {
      const u = C.exigir(); asegurar(C.e); const f = C.hoy();
      const sede = u.sede_id || d.sede || null;
      const info = Calendario.infoDia(f, C.e.calendario, sede);
      const cambios = C.e.novedades_horario.filter(n => n.fecha === f && !n.anulada && (!sede || C.grupo(n.grupo_id).sede === sede)).map(n => vistaCambio(C, n));
      const permisos = C.e.permisos.filter(p => p.desde <= f && f <= p.hasta && !p.anulado).map(p => ({ ...p, tipo_nombre: TIPOS_PERMISO[p.tipo], estudiante: C.conGrupo(C.est(p.estudiante_id)) })).filter(p => !sede || p.estudiante.sede === sede);
      const comunicados = C.e.comunicados.filter(c => c.fecha === f && (!sede || c.alcance === 'todos' || c.sede === sede || (c.grupo_id && C.grupo(c.grupo_id).sede === sede)));
      return { fecha: f, info, jornada_unica: jornadaUnica(C.e, f), cambios, permisos, comunicados };
    },

    // ===== Año lectivo =====
    anios(d, C) {
      C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      return { anios: C.e.anios.map(a => ({ ...a, matriculas: C.e.matriculas.filter(m => m.anio === a.anio).length, por_estado: contar(C.e.matriculas.filter(m => m.anio === a.anio), 'estado') })), activo: anioActivo(C.e), vista_previa: vistaPrevia(C) };
    },
    iniciar_anio(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const actual = anioActivo(C.e); const nuevo = actual + 1;
      if (d.confirmar !== true) return { vista_previa: vistaPrevia(C) };
      const plan = planPromocion(C);
      // Cierra el año: cada matrícula queda con su estado final.
      C.e.matriculas.filter(m => m.anio === actual).forEach(m => { const p = plan.find(x => x.id === m.estudiante_id); if (p) m.estado = p.estado_final; });
      plan.forEach(p => {
        const x = C.est(p.id);
        if (p.estado_final === 'graduado') { x.estado = 'graduado'; return; }
        if (p.estado_final === 'no_continua') { x.estado = 'retirado'; return; }
        let g = C.D.grupos.find(y => y.nombre === p.nuevo_grupo);
        if (!g) { g = { id: Math.max(...C.D.grupos.map(y => y.id)) + 1, sede: p.nueva_sede, nombre: p.nuevo_grupo }; C.D.grupos.push(g); }
        x.grupo_id = g.id; x.repitente = p.estado_final === 'reprobado';
        C.e.matriculas.push({ estudiante_id: x.id, anio: nuevo, grupo: g.nombre, sede: g.sede, estado: 'activo' });
      });
      C.e.marcas_promocion = {};
      C.e.anios.forEach(a => { if (a.anio === actual) { a.estado = 'cerrado'; a.cerrado_en = `${C.hoy()} ${C.ahora()}`; } });
      C.e.anios.push({ anio: nuevo, estado: 'activo', iniciado_en: `${C.hoy()} ${C.ahora()}`, iniciado_por: u.nombre });
      // El año nuevo empieza limpio: la ruta, los casos y las cifras cuentan desde hoy.
      C.e.calendario = Calendario.calendarioEjemplo(nuevo);
      C.e.inicio = C.hoy();
      (C.e.casos || []).filter(c => c.estado === 'abierto').forEach(c => { c.estado = 'cerrado'; c.cerrado_en = `${C.hoy()} ${C.ahora()}`; c.cierre = { motivo: 'otro', nota: `Cierre por fin del año lectivo ${actual}.`, por: u.nombre }; c.eventos.push({ fecha: c.cerrado_en, tipo: 'cierre', nivel: c.nivel, texto: `Caso cerrado por fin del año lectivo ${actual}. El historial se conserva.` }); });
      C.bit(u, 'iniciar_anio', `${actual} → ${nuevo}`);
      return { anio: nuevo, resumen: contar(plan, 'estado_final') };
    },
    /** Antes de iniciar el año: marcar a quien reprobó o no continúa (los demás se promueven solos). */
    marcar_promocion(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const x = C.est(Number(d.id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      if (!['promovido', 'reprobado', 'no_continua'].includes(d.resultado)) throw new C.ErrorApp('Resultado no válido.');
      C.e.marcas_promocion = C.e.marcas_promocion || {};
      if (d.resultado === 'promovido') delete C.e.marcas_promocion[x.id]; else C.e.marcas_promocion[x.id] = d.resultado;
      C.bit(u, 'marca_promocion', `${x.nombres} ${x.apellidos}: ${d.resultado}`);
      return {};
    },
    /** Cambia las horas de clase, el descanso y la salida de un nivel. */
    guardar_bloques(d, C) {
      const u = C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      if (!Calendario.NOMBRE_NIVEL[d.nivel]) throw new C.ErrorApp('Elija el nivel.');
      const hora = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
      const bloques = (d.bloques || []).map(b => [String(b[0] || ''), String(b[1] || '')]);
      if (!bloques.length) throw new C.ErrorApp('Debe haber al menos una hora de clase.');
      if (bloques.length > 10) throw new C.ErrorApp('Máximo 10 horas de clase por día.');
      bloques.forEach(([a, z], i) => {
        if (!hora(a) || !hora(z)) throw new C.ErrorApp(`Revise la hora ${i + 1}: use el formato de 24 horas, por ejemplo 07:00.`);
        if (a >= z) throw new C.ErrorApp(`En la hora ${i + 1}, el inicio debe ser antes del final.`);
        if (i && a < bloques[i - 1][1]) throw new C.ErrorApp(`La hora ${i + 1} empieza antes de que termine la hora ${i}.`);
      });
      const des = [String((d.descanso || [])[0] || ''), String((d.descanso || [])[1] || '')];
      if (!hora(des[0]) || !hora(des[1]) || des[0] >= des[1]) throw new C.ErrorApp('Revise las horas del descanso.');
      if (des[0] < bloques[0][0] || des[1] > bloques[bloques.length - 1][1]) throw new C.ErrorApp('El descanso debe quedar dentro de la jornada.');
      const sal = { con: String((d.salida || {}).con || ''), sin: String((d.salida || {}).sin || '') };
      if (!hora(sal.con) || !hora(sal.sin)) throw new C.ErrorApp('Revise las horas de salida.');
      if (sal.sin > sal.con) throw new C.ErrorApp('La salida sin jornada única no puede ser después de la salida con jornada única.');
      C.e.bloques = C.e.bloques || {};
      C.e.bloques[d.nivel] = { bloques, descanso: des, salida: sal };
      Calendario.configurarBloques(C.e.bloques);
      const sobran = C.D.horario.filter(h => h.bloque > bloques.length && Calendario.nivel(C.grupo(h.grupo_id).nombre) === d.nivel).length;
      C.bit(u, 'horas_clase', `${Calendario.NOMBRE_NIVEL[d.nivel]}: ${bloques.length} horas, descanso ${des.join('-')}`);
      return { sobran };
    },
    restablecer_bloques(d, C) {
      const u = C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      if (C.e.bloques) delete C.e.bloques[d.nivel];
      Calendario.configurarBloques(C.e.bloques);
      C.bit(u, 'horas_clase', `${Calendario.NOMBRE_NIVEL[d.nivel] || d.nivel}: horas de la inducción`);
      return {};
    },
    historial_estudiante(d, C) {
      C.exigir('secretaria', 'coordinacion', 'orientacion', 'docente'); asegurar(C.e);
      return { matriculas: C.e.matriculas.filter(m => m.estudiante_id === Number(d.id)).sort((a, b) => b.anio - a.anio) };
    }
  };
  /** Promoción al año siguiente: sube un grado con la misma sección; 11.° se gradúa. */
  /** Promoción al año siguiente. Por defecto cada estudiante sube un grado con la misma sección y 11.° se gradúa;
      secretaría marca antes a quien reprobó (repite el grado) o no continúa. */
  const RESULTADOS = { promovido: 'Promovido', reprobado: 'Reprobó: repite el grado', no_continua: 'No continúa', graduado: 'Se gradúa' };
  function planPromocion(C) {
    const marcas = C.e.marcas_promocion || {};
    return C.D.estudiantes.filter(x => (x.estado || 'activo') === 'activo').map(x => {
      const g = C.grupo(x.grupo_id); const grado = Calendario.grado(g.nombre); const seccion = (g.nombre.match(/°(\d+)/) || [, '1'])[1];
      const marca = marcas[x.id];
      const base = { id: x.id, nombres: x.nombres, apellidos: x.apellidos, grupo: g.nombre };
      if (marca === 'no_continua') return { ...base, estado_final: 'no_continua' };
      if (marca === 'reprobado') return { ...base, estado_final: 'reprobado', nuevo_grupo: g.nombre, nueva_sede: g.sede };
      if (grado >= 11) return { ...base, estado_final: 'graduado' };
      const ng = grado + 1; const sede = ['A', 'B'].includes(g.sede) ? (ng >= 4 ? 'A' : 'B') : g.sede;
      return { ...base, estado_final: 'promovido', nuevo_grupo: `${ng}°${seccion}`, nueva_sede: sede };
    });
  }
  function vistaPrevia(C) {
    const plan = planPromocion(C);
    const porGrupo = {};
    plan.forEach(p => {
      const k = p.grupo;
      porGrupo[k] = porGrupo[k] || { grupo: k, pasa_a: null, estudiantes: [] };
      if (p.estado_final === 'promovido') porGrupo[k].pasa_a = p.nuevo_grupo;
      if (p.estado_final === 'graduado') porGrupo[k].pasa_a = 'Graduados';
      porGrupo[k].estudiantes.push({ id: p.id, nombre: `${p.apellidos}, ${p.nombres}`, resultado: p.estado_final, va_a: p.nuevo_grupo || null });
    });
    Object.values(porGrupo).forEach(g => g.estudiantes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
    return { anio_nuevo: anioActivo(C.e) + 1, resumen: contar(plan, 'estado_final'), resultados: RESULTADOS, grupos: Object.values(porGrupo).sort((a, b) => a.grupo.localeCompare(b.grupo, 'es', { numeric: true })) };
  }
  // Historia de ejemplo: el año anterior cerrado y la matrícula de cada estudiante.
  function sembrar(e, C) {
    asegurar(e);
    const anio = new Date().getFullYear();
    e.anios = [{ anio: anio - 1, estado: 'cerrado', iniciado_en: `${anio - 1}-01-19 08:00`, cerrado_en: `${anio - 1}-12-04 17:00` }, { anio, estado: 'activo', iniciado_en: `${anio}-01-19 08:00`, iniciado_por: 'Secretaría académica' }];
    C.D.estudiantes.forEach(x => {
      const g = C.grupo(x.grupo_id); const grado = Calendario.grado(g.nombre); const sec = (g.nombre.match(/°(\d+)/) || [, '1'])[1];
      e.matriculas.push({ estudiante_id: x.id, anio, grupo: g.nombre, sede: g.sede, estado: 'activo' });
      const gAnt = x.repitente ? grado : grado - 1;
      if (gAnt >= 0) e.matriculas.push({ estudiante_id: x.id, anio: anio - 1, grupo: gAnt === 0 ? `Transición ${sec}` : `${gAnt}°${sec}`, sede: gAnt >= 4 || gAnt === 0 ? 'A' : 'B', estado: x.repitente ? 'reprobado' : 'promovido' });
    });
  }

  Almacen.modulo({
    acciones,
    // Las horas ajustadas por secretaría rigen para todos los módulos (portería, listas, cambios de horario).
    alCargar(C) { Calendario.configurarBloques(C.e.bloques); },
    sembrar
  });
})();
