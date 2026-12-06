/* Módulo de la demostración: permisos, cambios de horario, comunicados y aseo.
   Coordinación da permisos de uniforme y llegada tarde, justifica llegadas tarde y anuncia cambios de horario; los directores organizan el aseo.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra } = window.DemoBase;
  const TIPOS_COMUNICADO = { general: 'Aviso general', acumulativas: 'Evaluaciones acumulativas', restaurante: 'Restaurante escolar', evento: 'Evento o actividad', reunion: 'Reunión de padres' };

  const acciones = {
    // ===== Permisos y justificación de llegadas tarde (coordinación) =====
    permisos(d, C) {
      C.exigir('coordinacion', 'secretaria', 'porteria', 'docente'); asegurar(C.e);
      return { permisos: C.e.permisos.filter(p => !p.anulado && p.hasta >= C.hoy()).map(p => ({ ...p, tipo_nombre: TIPOS_PERMISO[p.tipo], estudiante: C.conGrupo(C.est(p.estudiante_id)) })).sort((a, b) => a.desde.localeCompare(b.desde)) };
    },
    crear_permiso(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Elija el estudiante.');
      if (!TIPOS_PERMISO[d.tipo]) throw new C.ErrorApp('Elija el tipo de permiso.');
      if (!d.desde || !d.hasta || d.hasta < d.desde) throw new C.ErrorApp('Revise las fechas del permiso.');
      const motivo = txt(d.motivo); if (!motivo) throw new C.ErrorApp('Escriba el motivo del permiso.');
      const p = { id: C.e.seq++, estudiante_id: x.id, tipo: d.tipo, desde: d.desde, hasta: d.hasta, motivo, otorgado_por: u.nombre, creado_en: `${C.hoy()} ${C.ahora()}` };
      C.e.permisos.push(p);
      C.avisar(x.id, 'permiso', `Coordinación otorgó permiso de ${TIPOS_PERMISO[p.tipo].toLowerCase()} del ${p.desde} al ${p.hasta}: ${motivo}.`, p.id);
      C.bit(u, 'permiso', `${x.nombres} ${x.apellidos}: ${p.tipo}`);
      return { id: p.id };
    },
    anular_permiso(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const p = C.e.permisos.find(y => y.id === Number(d.id)); if (!p) throw new C.ErrorApp('Permiso no encontrado.', 404);
      p.anulado = true; C.bit(u, 'anula_permiso', String(p.id));
      return {};
    },
    tardes_recientes(d, C) {
      C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const desde = mas(C.hoy(), -14);
      return { tardes: C.e.novedades.filter(n => n.tipo === 'tarde' && n.fecha >= desde && n.estado !== 'anulada').sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora)).map(n => ({ ...n, estudiante: C.conGrupo(C.est(n.estudiante_id)) })) };
    },
    justificar_tarde(d, C) {
      const u = C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const n = C.e.novedades.find(y => y.id === Number(d.id) && y.tipo === 'tarde'); if (!n) throw new C.ErrorApp('Llegada tarde no encontrada.', 404);
      const motivo = txt(d.motivo); if (!motivo) throw new C.ErrorApp('Escriba la excusa presentada.');
      n.estado = 'justificada'; n.motivo_decision = motivo; n.justificada_por = u.nombre;
      C.avisar(n.estudiante_id, 'excusa', `La llegada tarde del ${n.fecha} quedó justificada: ${motivo}.`, n.id);
      C.bit(u, 'justifica_tarde', `${n.fecha} ${C.est(n.estudiante_id).nombres}`);
      return {};
    },

    // ===== Cambios de horario de un grupo =====
    novedades_horario(d, C) {
      C.exigir(); asegurar(C.e);
      return { cambios: C.e.novedades_horario.filter(n => !n.anulada && n.fecha >= mas(C.hoy(), -7)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(n => vistaCambio(C, n)) };
    },
    crear_novedad_horario(d, C) {
      const u = C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const g = C.grupo(Number(d.grupo_id)); if (!g) throw new C.ErrorApp('Elija el grupo.');
      if (!['entra_tarde', 'sale_temprano'].includes(d.tipo)) throw new C.ErrorApp('Elija si el grupo entra tarde o sale temprano.');
      const bloque = Number(d.bloque); const nb = Calendario.bloquesDe(g.nombre, jornadaUnica(C.e, d.fecha || C.hoy())).bloques.length;
      if (!Number.isInteger(bloque) || bloque < 1 || bloque > nb) throw new C.ErrorApp(`Elija una hora entre 1 y ${nb}.`);
      const fecha = d.fecha || C.hoy(); const motivo = txt(d.motivo); if (!motivo) throw new C.ErrorApp('Escriba el motivo.');
      const n = { id: C.e.seq++, grupo_id: g.id, fecha, tipo: d.tipo, bloque, motivo, creado_por: u.nombre, creado_en: `${C.hoy()} ${C.ahora()}` };
      C.e.novedades_horario.push(n);
      const v = vistaCambio(C, n);
      C.activos().filter(x => x.grupo_id === g.id).forEach(x => C.avisar(x.id, 'horario', `${v.texto} Motivo: ${motivo}.`, n.id, null, { prioridad: 'urgente' }));
      C.bit(u, 'cambio_horario', v.texto);
      return { avisos: C.activos().filter(x => x.grupo_id === g.id).length };
    },
    anular_novedad_horario(d, C) {
      const u = C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const n = C.e.novedades_horario.find(y => y.id === Number(d.id)); if (!n) throw new C.ErrorApp('No encontrado.', 404);
      n.anulada = true; C.bit(u, 'anula_cambio_horario', String(n.id));
      return {};
    },

    // ===== Comunicados y novedades del día =====
    comunicados(d, C) {
      const u = C.exigir(); asegurar(C.e);
      return { comunicados: C.e.comunicados.slice().reverse().slice(0, 40).map(c => ({ ...c, tipo_nombre: TIPOS_COMUNICADO[c.tipo], grupo: c.grupo_id ? C.grupo(c.grupo_id).nombre : null })), tipos: TIPOS_COMUNICADO };
    },
    crear_comunicado(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'docente'); asegurar(C.e);
      const titulo = txt(d.titulo), texto = txt(d.texto);
      if (!titulo || !texto) throw new C.ErrorApp('Escriba el título y el mensaje.');
      if (!TIPOS_COMUNICADO[d.tipo]) throw new C.ErrorApp('Elija el tipo de comunicado.');
      let alcance = d.alcance, sede = d.sede || null, grupoId = d.grupo_id ? Number(d.grupo_id) : null;
      if (u.rol === 'docente') {
        const propio = Object.entries(C.D.directores).find(([, v]) => Number(v) === u.id);
        if (!propio) throw new C.ErrorApp('Los docentes envían comunicados solo a su grupo de dirección.', 403);
        alcance = 'grupo'; grupoId = Number(propio[0]);
      }
      const destinatarios = C.activos().filter(x => alcance === 'todos' || (alcance === 'sede' && C.grupo(x.grupo_id).sede === sede) || (alcance === 'grupo' && x.grupo_id === grupoId));
      if (!destinatarios.length) throw new C.ErrorApp('No hay estudiantes con ese alcance.');
      const c = { id: C.e.seq++, titulo, texto: texto.slice(0, 1200), tipo: d.tipo, alcance, sede, grupo_id: grupoId, fecha: d.fecha || C.hoy(), autor: u.nombre, creado_en: `${C.hoy()} ${C.ahora()}`, urgente: !!d.urgente };
      C.e.comunicados.push(c);
      destinatarios.forEach(x => C.avisar(x.id, 'comunicado', `${titulo}: ${c.texto}`, c.id, null, c.urgente ? { prioridad: 'urgente' } : null));
      C.bit(u, 'comunicado', `${titulo} (${destinatarios.length})`);
      return { estudiantes: destinatarios.length };
    },

    // ===== Turnos de aseo (director de grupo) =====
    aseo_grupo(d, C) {
      const u = C.exigir('docente', 'coordinacion', 'secretaria'); asegurar(C.e);
      let gid = Number(d.grupo_id);
      if (u.rol === 'docente') { const propio = Object.entries(C.D.directores).find(([, v]) => Number(v) === u.id); if (!propio) throw new C.ErrorApp('Solo el director de grupo organiza el aseo.', 403); gid = Number(propio[0]); }
      const a = C.e.aseo.find(y => y.grupo_id === gid) || { grupo_id: gid, dias: {} };
      return { grupo: C.grupo(gid), dias: a.dias, actualizado: a.actualizado || null, estudiantes: C.activos().filter(x => x.grupo_id === gid).map(C.conGrupo).sort((x, y) => x.apellidos.localeCompare(y.apellidos, 'es')), nombres_dias: DIAS };
    },
    guardar_aseo(d, C) {
      const u = C.exigir('docente'); asegurar(C.e);
      const propio = Object.entries(C.D.directores).find(([, v]) => Number(v) === u.id); if (!propio) throw new C.ErrorApp('Solo el director de grupo organiza el aseo.', 403);
      const gid = Number(propio[0]); const ids = new Set(C.activos().filter(x => x.grupo_id === gid).map(x => x.id));
      const dias = {}; [1, 2, 3, 4, 5].forEach(n => { dias[n] = ((d.dias || {})[n] || []).map(Number).filter(id => ids.has(id)); });
      let a = C.e.aseo.find(y => y.grupo_id === gid); if (!a) { a = { grupo_id: gid }; C.e.aseo.push(a); }
      a.dias = dias; a.actualizado = `${C.hoy()} ${C.ahora()}`; a.por = u.nombre;
      const salida = Calendario.bloquesDe(C.grupo(gid).nombre, jornadaUnica(C.e, C.hoy())).salida;
      ids.forEach(id => {
        const mis = [1, 2, 3, 4, 5].filter(n => dias[n].includes(id)).map(n => DIAS[n].toLowerCase());
        if (mis.length) C.avisar(id, 'aseo', `Turno de aseo del salón: ${mis.join(' y ')}. Esos días sale unos 20 minutos después de las ${salida}.`, null);
      });
      C.bit(u, 'aseo', C.grupo(gid).nombre);
      return {};
    },
    /** Lo que el acudiente ve en la tarjeta de cada hijo: aseo, permisos y cambios de horario. */
    familia_extra(d, C) {
      const u = C.exigir('acudiente'); asegurar(C.e); const f = C.hoy();
      const hijos = C.D.relaciones.filter(r => r.acudiente_id === u.id).map(r => C.est(r.estudiante_id)).filter(Boolean);
      return {
        hijos: hijos.map(x => {
          const a = C.e.aseo.find(y => y.grupo_id === x.grupo_id);
          return { id: x.id, aseo: a ? [1, 2, 3, 4, 5].filter(n => (a.dias[n] || []).includes(x.id)).map(n => DIAS[n]) : [], permisos: permisosDe(C.e, x.id, f).map(p => ({ ...p, tipo_nombre: TIPOS_PERMISO[p.tipo] })), cambios: cambiosGrupo(C.e, x.grupo_id, f).map(n => vistaCambio(C, n)) };
        })
      };
    }
  };

  // Historia de ejemplo: permisos vigentes, cambios de horario, comunicados y el aseo de 8°2.
  function sembrar(e, C) {
    asegurar(e);
    const f = C.hoy(); const dias = e.dias_semilla; const atras = k => dias[dias.length - k];
    const p = periodoDe(e, f) || e.calendario.periodos.find(y => y.inicio > f) || e.calendario.periodos.slice(-1)[0];
    e.permisos.push({ id: e.seq++, estudiante_id: 1, tipo: 'uniforme', desde: atras(3), hasta: mas(f, 10), motivo: 'El uniforme de diario está en confección; puede asistir con sudadera.', otorgado_por: 'Coordinación de convivencia', creado_en: `${atras(3)} 09:00` });
    e.permisos.push({ id: e.seq++, estudiante_id: 3, tipo: 'tarde', desde: atras(8), hasta: p ? p.fin : mas(f, 20), motivo: 'Viene de El Paraíso en el bus de la línea, que llega a las 7:10.', otorgado_por: 'Coordinación de convivencia', creado_en: `${atras(8)} 10:00` });
    const prox = (() => { let x = mas(f, 1); while (!Calendario.infoDia(x, e.calendario).hayClase && x < mas(f, 15)) x = mas(x, 1); return x; })();
    e.novedades_horario.push({ id: e.seq++, grupo_id: 1, fecha: f, tipo: 'entra_tarde', bloque: 2, motivo: 'El docente de la primera hora tiene permiso por cita médica.', creado_por: 'Coordinación de convivencia', creado_en: `${atras(1)} 15:00` });
    e.novedades_horario.push({ id: e.seq++, grupo_id: 5, fecha: prox, tipo: 'sale_temprano', bloque: 4, motivo: 'Jornada pedagógica de docentes de la Sede B.', creado_por: 'Coordinación de convivencia', creado_en: `${atras(1)} 15:10` });
    C.activos().filter(x => x.grupo_id === 1).forEach(x => C.avisar(x.id, 'horario', 'Hoy el grupo 6°1 entra a la 2.ª hora, a las 07:55. Motivo: el docente de la primera hora tiene permiso por cita médica.', null, `${atras(1)} 15:00`, { prioridad: 'urgente' }));
    [['acumulativas', 'Semana de acumulativas', 'Del lunes al viernes de la próxima semana se presentan las evaluaciones acumulativas del periodo. Revise el horario con su hijo.', 'todos', null, null, atras(2)],
     ['restaurante', 'Restaurante escolar', 'Mañana no hay servicio de restaurante escolar en la Sede A por mantenimiento de la cocina. Envíe refrigerio.', 'sede', 'A', null, atras(1)],
     ['reunion', 'Reunión de padres de 8°2', 'Los esperamos el viernes a las 7:00 a. m. en el salón de 8°2 para la entrega de informes.', 'grupo', null, 2, atras(1)]]
      .forEach(([tipo, titulo, texto, alcance, sede, grupoId, fecha]) => {
        const c = { id: e.seq++, titulo, texto, tipo, alcance, sede, grupo_id: grupoId, fecha, autor: grupoId ? 'Ana Lucía Mora' : 'Coordinación de convivencia', creado_en: `${fecha} 14:00` };
        e.comunicados.push(c);
        C.activos().filter(x => alcance === 'todos' || (alcance === 'sede' && C.grupo(x.grupo_id).sede === sede) || (alcance === 'grupo' && x.grupo_id === grupoId)).forEach(x => C.avisar(x.id, 'comunicado', `${titulo}: ${texto}`, c.id, `${fecha} 14:00`));
      });
    const g2 = C.activos().filter(x => x.grupo_id === 2).map(x => x.id);
    e.aseo.push({ grupo_id: 2, dias: { 1: g2.slice(0, 2), 2: g2.slice(2, 4), 3: g2.slice(4, 5), 4: g2.slice(5, 6), 5: g2.slice(6, 7) }, actualizado: `${atras(10)} 12:00`, por: 'Ana Lucía Mora' });
  }

  Almacen.modulo({
    acciones,
    sembrar,
    alCargar(C) {
      asegurar(C.e);
      // El día del turno de aseo, el resumen del acudiente le recuerda que el estudiante sale más tarde.
      const f = C.hoy(); const dn = Calendario.diaSemana(f);
      if (!dn || !Calendario.infoDia(f, C.e.calendario).hayClase) return;
      C.e.aseo.forEach(a => (a.dias[dn] || []).forEach(id => {
        const k = `${f}|${id}`; if (C.e.recordatorios_aseo[k]) return; C.e.recordatorios_aseo[k] = true;
        C.avisar(id, 'aseo', 'Hoy le toca el aseo del salón: saldrá unos 20 minutos más tarde de lo normal.', null, `${f} 06:00`);
      }));
    },
    extenderEstudiante(x, C) {
      asegurar(C.e); const f = C.hoy();
      const permisos = permisosDe(C.e, x.id, f).map(p => ({ id: p.id, tipo: p.tipo, tipo_nombre: TIPOS_PERMISO[p.tipo], motivo: p.motivo, hasta: p.hasta }));
      return { ...x, permisos, hora_limite: x.grupo_id ? horaLimite(C, x, f) : null };
    },
    // Portería no registra uniforme ni llegada tarde a quien tiene permiso o a un grupo que entra más tarde.
    antesNovedad(u, d, estId, C) {
      asegurar(C.e); const f = d.fecha || C.hoy(); const x = C.est(estId);
      const per = permisosDe(C.e, estId, f);
      if (d.tipo_novedad === 'uniforme' && per.some(p => p.tipo === 'uniforme')) throw new C.ErrorApp(`${x.nombres} tiene permiso de uniforme de coordinación hasta el ${per.find(p => p.tipo === 'uniforme').hasta}. No se registra la novedad.`);
      if (d.tipo_novedad === 'tarde') {
        if (per.some(p => p.tipo === 'tarde')) throw new C.ErrorApp(`${x.nombres} tiene permiso de llegada tarde de coordinación. No se registra la novedad.`);
        const lim = horaLimite(C, x, f);
        if ((d.hora || C.ahora()) <= lim && lim !== horaBloque(C, C.grupo(x.grupo_id), 1, f)) throw new C.ErrorApp(`Hoy el grupo ${C.grupo(x.grupo_id).nombre} entra a las ${lim} por cambio de horario. No es llegada tarde.`);
      }
    }
  });
  window.Novedades = { TIPOS_PERMISO, TIPOS_COMUNICADO };
})();
