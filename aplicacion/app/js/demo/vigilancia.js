/* Módulo de la demostración: turnos de vigilancia y celaduría.
   Coordinación planea los turnos de portería de todo el periodo; en portería, el docente de turno o el celador toca su nombre y cada registro queda a su nombre.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra } = window.DemoBase;

  const acciones = {
    // ===== Turnos de vigilancia y celaduría =====
    turnos(d, C) {
      C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const p = periodoDe(C.e, C.hoy()) || C.e.calendario.periodos.slice(-1)[0];
      const semanas = semanasDelPeriodo(p);
      return {
        periodo: p, semanas: semanas.map(s => ({ semana: s, hasta: mas(s, 4), actual: s === lunesDe(C.hoy()), sedes: ['A', 'B'].map(sede => ({ sede, docentes: (C.e.turnos.find(t => t.sede === sede && t.semana === s) || { docentes: [] }).docentes })) })),
        docentes: docentes(C).map(x => ({ id: x.id, nombre: x.nombre, sede_id: x.sede_id }))
      };
    },
    guardar_turno(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const ids = (d.docentes || []).map(Number).filter(Boolean);
      if (new Set(ids).size !== ids.length) throw new C.ErrorApp('Un docente está repetido en el mismo turno.');
      let t = C.e.turnos.find(x => x.sede === d.sede && x.semana === d.semana);
      if (!t) { t = { sede: d.sede, semana: d.semana, docentes: [] }; C.e.turnos.push(t); }
      t.docentes = ids; C.bit(u, 'turno_vigilancia', `Sede ${d.sede}, semana ${d.semana}`);
      return {};
    },
    generar_turnos(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const p = periodoDe(C.e, C.hoy()) || C.e.calendario.periodos.slice(-1)[0];
      planearTurnos(C, p); C.bit(u, 'turnos_generados', `Periodo ${p.numero}`);
      return {};
    },
    turno_hoy(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria'); asegurar(C.e);
      const sede = sedePorteria(u); const f = C.hoy();
      const actual = C.e.turno_actual[`${f}|${sede}`] || null;
      return { sede, semana: lunesDe(f), docentes: turnoSemana(C, sede, f).map(p => ({ id: p.id, nombre: p.nombre })), celadores: C.D.celadores || [], actual, cerrado: C.e.cierres.includes(f) };
    },
    elegir_turno(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria'); asegurar(C.e);
      const sede = sedePorteria(u); const f = C.hoy();
      let nombre;
      if (d.tipo === 'docente') { const p = turnoSemana(C, sede, f).find(x => x.id === Number(d.id)); if (!p) throw new C.ErrorApp('Ese docente no tiene turno esta semana.'); nombre = p.nombre; }
      else if (d.tipo === 'celador') { const c = (C.D.celadores || []).find(x => x.id === Number(d.id)); if (!c) throw new C.ErrorApp('Celador no encontrado.'); nombre = c.nombre; }
      else throw new C.ErrorApp('Elija quién está registrando.');
      C.e.turno_actual[`${f}|${sede}`] = { tipo: d.tipo, id: Number(d.id), nombre, desde: C.ahora() };
      C.bit(u, 'turno_porteria', `${nombre} (${d.tipo})`);
      return { nombre };
    }
  };
  function planearTurnos(C, p) {
    const rotA = docentes(C).filter(x => x.sede_id === 'A').map(x => x.id);
    const rotB = docentes(C).filter(x => x.sede_id === 'B').map(x => x.id);
    semanasDelPeriodo(p).forEach((s, i) => {
      [['A', rotA, 3], ['B', rotB, 2]].forEach(([sede, rot, n]) => {
        if (!rot.length) return;
        const ids = Array.from({ length: Math.min(n, rot.length) }, (_, k) => rot[(i * n + k) % rot.length]);
        const t = C.e.turnos.find(x => x.sede === sede && x.semana === s);
        if (t) t.docentes = ids; else C.e.turnos.push({ sede, semana: s, docentes: ids });
      });
    });
  }
  function turnoSemana(C, sede, f) {
    const t = C.e.turnos.find(x => x.sede === sede && x.semana === lunesDe(f));
    return t ? t.docentes.map(id => persona(C, id)).filter(Boolean) : [];
  }
  function sembrar(e, C) {
    asegurar(e);
    const f = C.hoy(); const p = periodoDe(e, f) || e.calendario.periodos.find(y => y.inicio > f) || e.calendario.periodos.slice(-1)[0];
    planearTurnos(C, p);
  }

  Almacen.modulo({
    acciones,
    sembrar,
    registrador(u, C) { return u.rol === 'porteria' ? quienRegistra(C, u) : null; }
  });
})();
