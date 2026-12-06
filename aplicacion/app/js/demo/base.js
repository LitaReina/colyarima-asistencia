/* Utilidades compartidas por los módulos de la demostración.
   Aquí solo van funciones que usan dos o más módulos: fechas, horas de clase,
   permisos vigentes, cambios de horario y quién registra en portería.
   Cada módulo vive en su propio archivo y toma de aquí lo que necesita. */
(function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dia = f => new Date(f + 'T12:00');
  const mas = (f, n) => { const d = dia(f); d.setDate(d.getDate() + n); return iso(d); };
  const lunesDe = f => { const d = dia(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const txt = v => String(v ?? '').trim();
  const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
  const TIPOS_PERMISO = { uniforme: 'Uniforme', tarde: 'Llegada tarde' };

  /** Colecciones que usan los módulos de operación diaria. */
  function asegurar(e) {
    ['anios', 'matriculas', 'permisos', 'novedades_horario', 'comunicados', 'aseo', 'turnos', 'salidas', 'llamadas', 'medicamentos', 'codigos', 'notificaciones'].forEach(k => { e[k] = e[k] || []; });
    e.turno_actual = e.turno_actual || {};
    e.recordatorios_aseo = e.recordatorios_aseo || {};
  }
  const persona = (C, id) => C.D.personal.find(p => p.id === Number(id)) || null;
  const docentes = C => C.D.personal.filter(p => p.rol === 'docente');
  const anioActivo = e => ((e.anios || []).find(a => a.estado === 'activo') || { anio: new Date().getFullYear() }).anio;
  const periodoDe = (e, f) => (e.calendario.periodos || []).find(p => p.inicio <= f && f <= p.fin) || null;
  const jornadaUnica = (e, f) => { const p = periodoDe(e, f); return p ? p.jornada_unica !== false : true; };
  const contar = (lista, k) => { const r = {}; lista.forEach(x => { r[x[k]] = (r[x[k]] || 0) + 1; }); return r; };

  function horaBloque(C, g, bloque, f) { const b = Calendario.bloquesDe(g.nombre, jornadaUnica(C.e, f)).bloques; return (b[Math.min(bloque, b.length) - 1] || b[0])[0]; }
  function finBloque(C, g, bloque, f) { const b = Calendario.bloquesDe(g.nombre, jornadaUnica(C.e, f)).bloques; return (b[Math.min(bloque, b.length) - 1] || b[b.length - 1])[1]; }
  function diasClase(C, ini, fin) { let n = 0, f = ini; while (f <= fin) { if (Calendario.infoDia(f, C.e.calendario).hayClase) n++; f = mas(f, 1); } return n; }
  function semanasDelPeriodo(p) { const s = []; let x = lunesDe(p.inicio); while (x <= p.fin) { s.push(x); x = mas(x, 7); } return s; }

  const permisosDe = (e, estId, f) => (e.permisos || []).filter(p => p.estudiante_id === estId && p.desde <= f && f <= p.hasta && !p.anulado);
  const cambiosGrupo = (e, gid, f) => (e.novedades_horario || []).filter(n => n.grupo_id === gid && n.fecha === f && !n.anulada);
  /** Hora a partir de la cual cuenta la llegada tarde (cambia si el grupo entra a otra hora). */
  function horaLimite(C, x, f) {
    const g = C.grupo(x.grupo_id); const tarde = cambiosGrupo(C.e, g.id, f).find(n => n.tipo === 'entra_tarde');
    // Sin cambio de horario, la hora de entrada es el inicio de la primera hora de su nivel.
    return tarde ? horaBloque(C, g, tarde.bloque, f) : horaBloque(C, g, 1, f);
  }
  function vistaCambio(C, n) {
    const g = C.grupo(n.grupo_id);
    const hora = n.tipo === 'entra_tarde' ? horaBloque(C, g, n.bloque, n.fecha) : finBloque(C, g, n.bloque, n.fecha);
    const cuando = n.fecha === C.hoy() ? 'Hoy' : `El ${dia(n.fecha).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}`;
    return { ...n, grupo: g.nombre, sede: g.sede, hora, texto: n.tipo === 'entra_tarde' ? `${cuando} el grupo ${g.nombre} entra a la ${n.bloque}.ª hora, a las ${hora}.` : `${cuando} el grupo ${g.nombre} sale después de la ${n.bloque}.ª hora, a las ${hora}.` };
  }

  function notificarRol(C, rol, estId, tipo, texto, ref) {
    asegurar(C.e);
    C.e.notificaciones.push({ id: C.e.seq++, para: { rol }, estudiante_id: estId || null, tipo, texto, ref: ref || null, creado_en: `${C.hoy()} ${C.ahora()}`, leido: false });
  }
  const acudientesDe = (C, estId) => C.D.relaciones.filter(r => r.estudiante_id === estId).map(r => ({ ...C.D.acudientes.find(a => a.id === r.acudiente_id), parentesco: r.parentesco }));
  const directorDe = (C, grupoId) => Number((C.D.directores || {})[String(grupoId)]) || null;
  const grupoDirigido = (C, docenteId) => { const p = Object.entries(C.D.directores || {}).find(([, v]) => Number(v) === docenteId); return p ? Number(p[0]) : null; };

  const sedePorteria = u => u.sede_id || 'A';
  /** Nombre de quien registra en portería: el docente de turno o el celador que tocó su nombre. */
  function quienRegistra(C, u) {
    if (u.rol !== 'porteria') return u.nombre;
    const t = (C.e.turno_actual || {})[`${C.hoy()}|${sedePorteria(u)}`];
    return t ? `${t.nombre} (${t.tipo === 'docente' ? 'docente de turno' : 'celador'})` : u.nombre;
  }

  window.DemoBase = {
    pad, iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra
  };
})();
