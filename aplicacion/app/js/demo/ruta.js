/* Módulo de la demostración: ruta de prevención de la deserción escolar.
   Escalera de alertas, casos, expediente del estudiante, seguimientos con actas,
   orientación reservada, remisión a la Comisaría de Familia e índice de riesgo.
   En la versión con servidor, cada acción tiene su equivalente en PHP con MySQL. */
(function () {
  'use strict';

  // ---------- Catálogos ----------
  const ESCALERA_DEFECTO = {
    aviso_seguidas: 3,          // aviso urgente al acudiente
    director_seguidas: 5, director_periodo: 8,          // caso del director de grupo
    orientacion_seguidas: 10, orientacion_periodo: 12,  // pasa a orientación escolar
    coordinacion_seguidas: 15,  // coordinación, SIMPADE y remisión
    plazo_excusa: 3, recordatorio_dia: 2
  };
  const NIVELES = {
    1: { nombre: 'Aviso al acudiente', responsable: 'Acudiente' },
    2: { nombre: 'Director de grupo', responsable: 'Director de grupo' },
    3: { nombre: 'Orientación escolar', responsable: 'Docente orientadora' },
    4: { nombre: 'Coordinación y remisión', responsable: 'Coordinación' }
  };
  const TIPOS_SEG = {
    llamada: { nombre: 'Llamada al acudiente', acta: false },
    citacion: { nombre: 'Citación al acudiente', acta: false },
    reunion: { nombre: 'Reunión con la familia', acta: true },
    llamado_atencion: { nombre: 'Llamado de atención al estudiante', acta: true },
    orientacion: { nombre: 'Atención de orientación escolar', acta: true },
    acta_seguimiento: { nombre: 'Acta de seguimiento de coordinación', acta: true }
  };
  const TIPOS_POR_ROL = {
    docente: ['llamada', 'citacion', 'reunion', 'llamado_atencion'],
    orientacion: ['orientacion', 'llamada', 'citacion', 'reunion'],
    coordinacion: ['acta_seguimiento', 'llamada', 'citacion', 'reunion', 'llamado_atencion'],
    secretaria: ['llamada']
  };
  const SENALES = {
    academico: 'Bajo rendimiento académico', tareas: 'No entrega tareas o trabajos', desmotivacion: 'Desmotivación o desinterés',
    familiar: 'Situación familiar', conflicto: 'Conflicto con compañeros', otro: 'Otra señal'
  };
  const BITACORA_GRUPO = { charla: 'Charla o dirección de grupo', llamado_grupal: 'Llamado de atención al grupo', conflicto: 'Conflicto o mediación', reconocimiento: 'Reconocimiento', otro: 'Otro' };
  const CIERRES = { reintegro: 'El estudiante se reintegró', traslado: 'Traslado a otra institución', retiro: 'Retiro formal', otro: 'Otro motivo' };

  const pad = n => String(n).padStart(2, '0');
  const anio = f => String(f).slice(0, 4);

  // ---------- Utilidades internas ----------
  function cfg(e) { e.escalera = e.escalera || { ...ESCALERA_DEFECTO }; return e.escalera; }
  function asegurar(e) {
    ['casos', 'seguimientos', 'senales', 'notificaciones', 'remisiones', 'solicitudes', 'bitacora_grupo'].forEach(k => { e[k] = e[k] || []; });
    e.ruta_avisos = e.ruta_avisos || {}; e.recordatorios = e.recordatorios || {}; e.consecutivos = e.consecutivos || {};
    cfg(e);
  }
  function consecutivo(e, prefijo, fecha) {
    const clave = prefijo + anio(fecha);
    e.consecutivos[clave] = (e.consecutivos[clave] || 0) + 1;
    return `${prefijo}-${anio(fecha)}-${String(e.consecutivos[clave]).padStart(3, '0')}`;
  }
  const directorDe = (C, grupoId) => Number((C.D.directores || {})[String(grupoId)]) || null;
  const persona = (C, id) => C.D.personal.find(p => p.id === Number(id)) || null;
  const orientadora = C => C.D.personal.find(p => p.rol === 'orientacion');
  const docentesDelGrupo = (C, gid) => [...new Set(C.D.docente_grupo.filter(x => x.grupo_id === gid).map(x => x.docente_id))];

  function notificar(C, para, estId, tipo, texto, ref, cuando) {
    C.e.notificaciones.push({ id: C.e.seq++, para, estudiante_id: estId || null, tipo, texto, ref: ref || null, creado_en: cuando || `${C.hoy()} ${C.ahora()}`, leido: false });
  }

  /** Puede ver el expediente: directivos y orientación siempre; el docente si le dicta al grupo o lo dirige. */
  function puedeVer(C, u, estId) {
    if (['coordinacion', 'secretaria', 'orientacion'].includes(u.rol)) return true;
    if (u.rol !== 'docente') return false;
    const x = C.est(estId); if (!x) return false;
    return directorDe(C, x.grupo_id) === u.id || C.D.docente_grupo.some(d => d.docente_id === u.id && d.grupo_id === x.grupo_id);
  }
  function exigirVer(C, u, estId) { if (!puedeVer(C, u, estId)) throw new C.ErrorApp('No tiene acceso al expediente de este estudiante.', 403); }

  // ---------- Días de clase y métricas de asistencia ----------
  const cacheDias = {};
  function diasDeClase(C, sede, corte) {
    const e = C.e; const clave = `${e.inicio}|${corte}|${sede}|${e.cierres.includes(C.hoy())}|${JSON.stringify(e.calendario.dias_sin_clase.length)}`;
    if (cacheDias[clave]) return cacheDias[clave];
    const dias = []; const d = new Date(e.inicio + 'T12:00'); const fin = new Date(corte + 'T12:00');
    while (d <= fin) {
      const f = C.fechaISO(d);
      const info = Calendario.infoDia(f, e.calendario, sede);
      if (info.hayClase || info.motivo === 'Fuera de los periodos académicos') {
        if (f !== C.hoy() || e.cierres.includes(f)) dias.push(f);
      }
      d.setDate(d.getDate() + 1);
    }
    return (cacheDias[clave] = dias);
  }

  /** Métricas de un estudiante hasta una fecha de corte. Con "desde", solo cuenta días posteriores (caso cerrado). */
  function metricas(C, x, corte, desde) {
    const e = C.e; const g = C.grupo(x.grupo_id);
    const dias = diasDeClase(C, g.sede, corte).filter(f => !desde || f > desde);
    const per = Calendario.infoDia(corte, e.calendario).periodo;
    const iniPer = per ? per.inicio : e.inicio;
    const ingresos = new Set(e.ingresos.filter(i => i.estudiante_id === x.id).map(i => i.fecha));
    const excusas = e.excusas.filter(y => y.estudiante_id === x.id);
    let evaluados = 0, faltas = 0, justificadas = 0, seguidas = 0, max = 0, periodo = 0, rachaInicio = null, ultima = null; const fechas = [];
    dias.forEach(f => {
      if (C.sinControl(f, g.sede)) return; // día sin control (lluvia): no cuenta
      evaluados++;
      if (ingresos.has(f)) { seguidas = 0; return; }
      const exc = excusas.find(y => y.desde <= f && f <= y.hasta);
      if (exc && exc.estado === 'aprobada') { justificadas++; seguidas = 0; return; }
      faltas++; fechas.push({ fecha: f, excusa: exc ? exc.estado : null }); ultima = f;
      if (seguidas === 0) rachaInicio = f;
      seguidas++; if (seguidas > max && f >= iniPer) max = seguidas;
      if (f >= iniPer) periodo++;
    });
    const tardes = e.novedades.filter(n => n.estudiante_id === x.id && n.tipo === 'tarde' && n.estado !== 'anulada' && n.fecha >= iniPer && n.fecha <= corte).length;
    const evasiones = e.asistencia.filter(a => a.estudiante_id === x.id && a.alerta_evasion && a.fecha >= iniPer && a.fecha <= corte).length;
    const asistidos = evaluados - faltas - justificadas;
    return {
      evaluados, faltas, justificadas, seguidas, seguidas_max: max, faltas_periodo: periodo, racha_inicio: seguidas ? rachaInicio : null, ultima_falta: ultima,
      tardes, evasiones, pct_asistencia: evaluados ? Math.round(asistidos * 100 / evaluados) : 100, fechas_faltas: fechas, periodo: per ? per.numero : null
    };
  }

  function nivelDe(e, m) {
    const c = cfg(e);
    if (m.seguidas_max >= c.coordinacion_seguidas) return 4;
    if (m.seguidas_max >= c.orientacion_seguidas || m.faltas_periodo >= c.orientacion_periodo) return 3;
    if (m.seguidas_max >= c.director_seguidas || m.faltas_periodo >= c.director_periodo) return 2;
    if (m.seguidas >= c.aviso_seguidas) return 1;
    return 0;
  }

  // ---------- Índice de riesgo: asistencia + señales docentes + contexto ----------
  function edad(fn, ref) {
    if (!fn) return null; const a = new Date(fn + 'T12:00'), b = new Date(ref + 'T12:00');
    let n = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) n--; return n;
  }
  function riesgo(C, x, m) {
    const motivos = []; let p = 0;
    const sumar = (n, fuente, texto) => { p += n; motivos.push({ fuente, texto, puntos: n }); };
    // Asistencia
    const pct = m.evaluados ? m.faltas / m.evaluados : 0;
    if (pct >= 0.2) sumar(3, 'asistencia', `Faltó sin excusa ${m.faltas} de ${m.evaluados} días (${Math.round(pct * 100)} %)`);
    else if (pct >= 0.1) sumar(2, 'asistencia', `Faltó sin excusa ${m.faltas} de ${m.evaluados} días (${Math.round(pct * 100)} %)`);
    else if (pct >= 0.05) sumar(1, 'asistencia', `Faltó sin excusa ${m.faltas} de ${m.evaluados} días`);
    if (m.seguidas >= 3) sumar(1, 'asistencia', `Lleva ${m.seguidas} días seguidos sin asistir`);
    if (m.evasiones >= 2) sumar(1, 'asistencia', `${m.evasiones} clases evadidas estando en el colegio`);
    if (m.tardes >= 3) sumar(1, 'asistencia', `${m.tardes} llegadas tarde en el periodo`);
    // Señales de los docentes
    const senales = C.e.senales.filter(s => s.estudiante_id === x.id && s.activa);
    let acad = 0, pers = 0;
    senales.forEach(s => {
      const quien = `${s.autor_nombre}${s.asignatura ? ', ' + s.asignatura : ''}`;
      if (['academico', 'tareas'].includes(s.tipo)) { if (acad < 2) { acad++; sumar(1, 'docentes', `${SENALES[s.tipo]} (${quien})`); } }
      else if (pers < 2) { pers++; sumar(2, 'docentes', `${SENALES[s.tipo]} (${quien})`); }
    });
    // Contexto
    const v = (C.D.veredas || []).find(y => y.nombre === x.vereda);
    if (v && v.distancia === 'lejos') {
      sumar(1, 'contexto', `Vive en ${x.vereda}, lejos de la sede`);
      if (['A pie', 'Bus intermunicipal'].includes(x.transporte)) sumar(1, 'contexto', `Llega ${x.transporte === 'A pie' ? 'a pie' : 'en bus intermunicipal'} desde lejos`);
    }
    const ed = edad(x.fecha_nacimiento, C.hoy());
    const esperada = Calendario.grado(C.grupo(x.grupo_id).nombre) + 6;
    if (ed !== null && ed - esperada >= 2) sumar(1, 'contexto', `Extraedad: ${ed} años en ${C.grupo(x.grupo_id).nombre}`);
    if (x.repitente) sumar(1, 'contexto', 'Repite el grado');
    const nivel = p >= 6 ? 'alto' : p >= 3 ? 'medio' : 'bajo';
    return { puntos: p, nivel, motivos, edad: ed };
  }

  // ---------- Evaluación de la escalera ----------
  function casoAbierto(e, estId) { return e.casos.find(c => c.estudiante_id === estId && c.estado === 'abierto'); }
  function ultimoCierre(e, estId) {
    const c = e.casos.filter(y => y.estudiante_id === estId && y.estado === 'cerrado').map(y => y.cerrado_en.slice(0, 10)).sort();
    return c.length ? c[c.length - 1] : null;
  }

  function evaluar(C, corte, cuando) {
    const e = C.e; asegurar(e); const c = cfg(e);
    const hora = cuando || `${corte} 18:00`;
    C.activos().forEach(x => {
      const abierto = casoAbierto(e, x.id);
      const m = metricas(C, x, corte, abierto ? null : ultimoCierre(e, x.id));
      const n = nivelDe(e, m);
      const g = C.grupo(x.grupo_id); const dir = directorDe(C, x.grupo_id);
      const nombre = `${x.nombres} ${x.apellidos}`;
      // Escalón 1: aviso urgente al acudiente una vez por racha.
      if (m.seguidas >= c.aviso_seguidas && e.ruta_avisos[x.id] !== m.racha_inicio) {
        e.ruta_avisos[x.id] = m.racha_inicio;
        C.avisar(x.id, 'ruta', `${x.nombres} lleva ${m.seguidas} días seguidos sin asistir y sin excusa. Por favor comuníquese con el director de grupo o envíe la excusa.`, null, hora);
        if (dir) notificar(C, { id: dir }, x.id, 'ruta', `${nombre} (${g.nombre}) lleva ${m.seguidas} días seguidos sin asistir. Ya se avisó al acudiente.`, null, hora);
      }
      if (n < 2) return;
      let caso = abierto;
      const texto = (nv) => nv === 4 ? `${m.seguidas_max} faltas seguidas sin excusa`
        : nv === 3 ? (m.seguidas_max >= c.orientacion_seguidas ? `${m.seguidas_max} faltas seguidas sin excusa` : `${m.faltas_periodo} faltas sin excusa en el periodo`)
          : (m.seguidas_max >= c.director_seguidas ? `${m.seguidas_max} faltas seguidas sin excusa` : `${m.faltas_periodo} faltas sin excusa en el periodo`);
      if (!caso) {
        caso = { id: e.seq++, consecutivo: consecutivo(e, 'CASO', corte), estudiante_id: x.id, nivel: n, estado: 'abierto', abierto_en: hora, eventos: [], simpade: null, autoriza_orientacion: false };
        e.casos.push(caso);
        caso.eventos.push({ fecha: hora, tipo: 'apertura', nivel: n, texto: `Se abre el caso: ${texto(n)}.` });
        escalarAvisos(C, caso, x, n, null, hora);
      } else if (caso.nivel < n) {
        const antes = caso.nivel; caso.nivel = n;
        caso.eventos.push({ fecha: hora, tipo: 'escalamiento', nivel: n, texto: `Pasa a ${NIVELES[n].nombre.toLowerCase()}: ${texto(n)}.` });
        escalarAvisos(C, caso, x, n, antes, hora);
      }
    });
    // Recordatorio de excusa al segundo día hábil.
    e.avisos.filter(a => a.tipo === 'inasistencia').forEach(a => {
      const f = a.creado_en.slice(0, 10); const clave = `${a.estudiante_id}|${f}`;
      if (e.recordatorios[clave] || f > corte) return;
      if (C.diasHabilesEntre(f, corte) !== c.recordatorio_dia) return;
      if (e.excusas.some(y => y.estudiante_id === a.estudiante_id && y.desde <= f && f <= y.hasta)) return;
      if (e.ingresos.some(i => i.estudiante_id === a.estudiante_id && i.fecha === f)) return;
      e.recordatorios[clave] = true;
      const x = C.est(a.estudiante_id); if (!x) return;
      C.avisar(x.id, 'recordatorio', `Le queda 1 día hábil para enviar la excusa de la inasistencia de ${x.nombres} del ${Calendario ? fechaCorta(f) : f}.`, null, `${corte} 07:00`);
    });
  }
  function fechaCorta(f) { return new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long' }); }

  function escalarAvisos(C, caso, x, n, antes, hora) {
    const g = C.grupo(x.grupo_id); const dir = directorDe(C, x.grupo_id); const nombre = `${x.nombres} ${x.apellidos} (${g.nombre})`;
    if (n >= 2 && dir && (antes === null || antes < 2)) {
      notificar(C, { id: dir }, x.id, 'caso', `Nuevo caso ${caso.consecutivo}: ${nombre}. Como director de grupo, comuníquese con la familia y registre el seguimiento.`, caso.id, hora);
      C.avisar(x.id, 'ruta', `Se abrió un seguimiento de asistencia para ${x.nombres}. El director de grupo se comunicará con usted.`, caso.id, hora);
    }
    if (n >= 3 && (antes === null || antes < 3)) {
      const o = orientadora(C); if (o) notificar(C, { id: o.id }, x.id, 'caso', `El caso ${caso.consecutivo} de ${nombre} pasa a orientación escolar.`, caso.id, hora);
      if (dir) notificar(C, { id: dir }, x.id, 'caso', `El caso de ${nombre} pasó a orientación escolar. Usted sigue informado.`, caso.id, hora);
    }
    if (n >= 4) {
      notificar(C, { rol: 'coordinacion' }, x.id, 'caso', `El caso ${caso.consecutivo} de ${nombre} llegó a coordinación: reporte en SIMPADE y evalúe la remisión a la Comisaría de Familia.`, caso.id, hora);
      C.avisar(x.id, 'citacion', `Coordinación lo cita para revisar la situación de asistencia de ${x.nombres}. Comuníquese con el colegio.`, caso.id, hora);
    }
  }

  // ---------- Vista de un seguimiento según quién consulta ----------
  function nombresDocentes(C, ids) { return (ids || []).map(id => (persona(C, id) || {}).nombre).filter(Boolean); }
  function vistaSeguimiento(C, u, s) {
    const reservado = s.reservado && u.rol !== 'orientacion';
    const base = {
      id: s.id, consecutivo: s.consecutivo, tipo: s.tipo, tipo_nombre: TIPOS_SEG[s.tipo].nombre, acta: TIPOS_SEG[s.tipo].acta, fecha: s.fecha, hora: s.hora,
      autor: s.autor_nombre, autor_id: s.autor_id, autor_rol: s.autor_rol, asignatura: s.asignatura, reservado: !!s.reservado, caso_id: s.caso_id,
      tiene_adjunto: !!s.adjunto, adjunto_nombre: s.adjunto ? s.adjunto.nombre : null
    };
    if (reservado) return { ...base, oculto: true };
    return {
      ...base, modalidad: s.modalidad, contacto: s.contacto, contesto: s.contesto, motivo: s.motivo, desarrollo: s.desarrollo, compromisos: s.compromisos,
      proxima: s.proxima, cita: s.cita, asistentes_docentes: nombresDocentes(C, s.asistentes_docentes), asistentes_familia: s.asistentes_familia || [], otros_asistentes: s.otros_asistentes,
      estudiante_presente: s.estudiante_presente, datos_reportados: s.datos_reportados, adjunto: s.adjunto
    };
  }

  function vistaCaso(C, caso) {
    if (!caso) return null;
    const x = C.est(caso.estudiante_id);
    const segs = C.e.seguimientos.filter(s => s.caso_id === caso.id);
    return {
      ...caso, nivel_nombre: NIVELES[caso.nivel].nombre, responsable: NIVELES[caso.nivel].responsable,
      estudiante: x ? C.conGrupo(x) : null, seguimientos: segs.length,
      ultimo_seguimiento: segs.length ? segs.map(s => s.fecha).sort().pop() : null,
      remision: C.e.remisiones.find(r => r.caso_id === caso.id) || null,
      solicitud: C.e.solicitudes.filter(s => s.caso_id === caso.id).pop() || null
    };
  }

  function linea(C, u, x) {
    // Recorrido completo del estudiante en orden de fecha.
    const e = C.e; const items = [];
    e.seguimientos.filter(s => s.estudiante_id === x.id).forEach(s => items.push({ cuando: `${s.fecha} ${s.hora}`, clase: 'seguimiento', ...vistaSeguimiento(C, u, s) }));
    e.casos.filter(c => c.estudiante_id === x.id).forEach(c => c.eventos.filter(ev => ev.tipo !== 'seguimiento').forEach(ev => items.push({ cuando: ev.fecha, clase: 'escalera', caso: c.consecutivo, nivel: ev.nivel, texto: ev.texto, tipo: ev.tipo })));
    e.senales.filter(s => s.estudiante_id === x.id).forEach(s => items.push({ cuando: `${s.fecha} ${s.hora || '12:00'}`, clase: 'senal', id: s.id, tipo: s.tipo, tipo_nombre: SENALES[s.tipo], asignatura: s.asignatura, nota: s.nota, autor: s.autor_nombre, autor_id: s.autor_id, activa: s.activa }));
    e.remisiones.filter(r => r.estudiante_id === x.id).forEach(r => items.push({ cuando: `${r.fecha} 12:00`, clase: 'remision', ...r }));
    e.excusas.filter(y => y.estudiante_id === x.id).forEach(y => items.push({ cuando: y.enviada_en, clase: 'excusa', desde: y.desde, hasta: y.hasta, estado: y.estado, descripcion: y.descripcion }));
    e.novedades.filter(n => n.estudiante_id === x.id && n.estado !== 'anulada').forEach(n => items.push({ cuando: `${n.fecha} ${n.hora}`, clase: 'novedad', tipo: n.tipo, detalle: n.detalle, observacion: n.observacion }));
    (e.salidas || []).filter(s => s.estudiante_id === x.id).forEach(s => items.push({ cuando: `${s.fecha} ${s.hora_llamada || '12:00'}`, clase: 'salida', motivo: s.motivo, estado: s.estado }));
    return items.sort((a, b) => b.cuando.localeCompare(a.cuando));
  }

  // ---------- Acciones ----------
  const acciones = {
    escalera(d, C) { C.exigir(); asegurar(C.e); return { escalera: cfg(C.e), niveles: NIVELES }; },

    guardar_escalera(d, C) {
      const u = C.exigir('coordinacion'); const c = cfg(C.e);
      const n = k => { const v = Number(d[k]); if (!Number.isInteger(v) || v < 1 || v > 60) throw new C.ErrorApp('Los valores deben ser números enteros entre 1 y 60.'); return v; };
      const nuevo = {}; Object.keys(ESCALERA_DEFECTO).forEach(k => { nuevo[k] = d[k] !== undefined ? n(k) : c[k]; });
      if (!(nuevo.aviso_seguidas < nuevo.director_seguidas && nuevo.director_seguidas < nuevo.orientacion_seguidas && nuevo.orientacion_seguidas < nuevo.coordinacion_seguidas))
        throw new C.ErrorApp('Los escalones de faltas seguidas deben ir en aumento: aviso < director < orientación < coordinación.');
      if (!(nuevo.director_periodo < nuevo.orientacion_periodo)) throw new C.ErrorApp('Las faltas en el periodo para orientación deben ser más que las del director.');
      C.e.escalera = nuevo; C.bit(u, 'escalera', JSON.stringify(nuevo));
      return { escalera: nuevo };
    },

    /** Expediente: datos, métricas, riesgo, caso y recorrido completo. */
    expediente(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      const x = C.est(Number(d.id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      exigirVer(C, u, x.id);
      const m = metricas(C, x, C.hoy());
      const g = C.grupo(x.grupo_id); const dir = persona(C, directorDe(C, x.grupo_id));
      const acus = C.D.relaciones.filter(r => r.estudiante_id === x.id).map(r => ({ ...C.D.acudientes.find(a => a.id === r.acudiente_id), parentesco: r.parentesco }))
        .map(a => ({ id: a.id, nombre: a.nombre, parentesco: a.parentesco, telefono: a.telefono, documento: u.rol === 'docente' ? null : a.documento }));
      const caso = casoAbierto(C.e, x.id) || C.e.casos.filter(c => c.estudiante_id === x.id).pop() || null;
      const esDirector = dir && dir.id === u.id;
      const docentes = docentesDelGrupo(C, x.grupo_id).map(id => ({ id, nombre: persona(C, id).nombre }));
      return {
        estudiante: { ...C.extender(C.conGrupo(x)), estado: x.estado || 'activo', edad: edad(x.fecha_nacimiento, C.hoy()), vereda: x.vereda, transporte: x.transporte, repitente: !!x.repitente, verificado: x.verificado || null },
        director: dir ? dir.nombre : null, es_director: !!esDirector, acudientes: acus, metricas: m, riesgo: riesgo(C, x, m), nivel_escalera: nivelDe(C.e, m),
        caso: (() => { const v = vistaCaso(C, caso); if (v && v.solicitud && !['coordinacion', 'orientacion'].includes(u.rol)) v.solicitud = { estado: v.solicitud.estado }; return v; })(), linea: linea(C, u, x), docentes,
        tipos_permitidos: TIPOS_POR_ROL[u.rol] || [], tipos: TIPOS_SEG, senales: SENALES, cierres: CIERRES, niveles: NIVELES, escalera: cfg(C.e),
        puede_cerrar: !!caso && caso.estado === 'abierto' && (u.rol === 'coordinacion' || (u.rol === 'orientacion' && caso.nivel === 3) || (esDirector && caso.nivel === 2)),
        puede_remitir: !!caso && caso.estado === 'abierto' && u.rol === 'coordinacion' && caso.nivel === 4,
        asignaturas: C.D.docente_grupo.filter(y => y.docente_id === u.id && y.grupo_id === x.grupo_id).map(y => y.asignatura)
      };
    },

    registrar_seguimiento(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      exigirVer(C, u, x.id);
      if (!(TIPOS_POR_ROL[u.rol] || []).includes(d.tipo)) throw new C.ErrorApp('Su rol no puede registrar este tipo de seguimiento.', 403);
      const txt = v => String(v ?? '').trim();
      const desarrollo = txt(d.desarrollo);
      if (!desarrollo) throw new C.ErrorApp(d.tipo === 'llamada' ? 'Escriba lo que manifestó el acudiente.' : 'Escriba lo tratado.');
      if (d.tipo === 'citacion' && !(d.cita_fecha && d.cita_hora)) throw new C.ErrorApp('Indique la fecha y la hora de la citación.');
      const fecha = d.fecha || C.hoy(); if (fecha > C.hoy()) throw new C.ErrorApp('La fecha no puede ser futura.');
      const caso = casoAbierto(C.e, x.id);
      const s = {
        id: C.e.seq++, consecutivo: TIPOS_SEG[d.tipo].acta ? consecutivo(C.e, 'ACTA', fecha) : null, estudiante_id: x.id, caso_id: caso ? caso.id : null,
        tipo: d.tipo, fecha, hora: d.hora || C.ahora(), autor_id: u.id, autor_nombre: u.nombre, autor_rol: u.rol, asignatura: txt(d.asignatura) || null,
        modalidad: d.tipo === 'llamada' ? 'telefonica' : (d.modalidad || 'presencial'), contacto: txt(d.contacto) || null,
        contesto: d.tipo === 'llamada' ? d.contesto !== false && d.contesto !== 'no' : null,
        motivo: txt(d.motivo) || null, desarrollo: desarrollo.slice(0, 3000), compromisos: txt(d.compromisos).slice(0, 1500) || null, proxima: d.proxima || null,
        cita: d.tipo === 'citacion' ? { fecha: d.cita_fecha, hora: d.cita_hora, lugar: txt(d.cita_lugar) || 'Sede principal' } : null,
        asistentes_docentes: (d.asistentes_docentes || []).map(Number).filter(id => id !== u.id), asistentes_familia: (d.asistentes_familia || []).filter(a => a && txt(a.nombre)),
        otros_asistentes: txt(d.otros_asistentes) || null, estudiante_presente: !!d.estudiante_presente,
        reservado: d.tipo === 'orientacion' ? d.reservado !== false : false, datos_reportados: txt(d.datos_reportados) || null, adjunto: null
      };
      C.e.seguimientos.push(s);
      const g = C.grupo(x.grupo_id); const dir = directorDe(C, x.grupo_id); const nombre = `${x.nombres} ${x.apellidos} (${g.nombre})`;
      if (dir && dir !== u.id) notificar(C, { id: dir }, x.id, 'seguimiento', `${u.nombre} registró: ${TIPOS_SEG[s.tipo].nombre.toLowerCase()} de ${nombre}.`, s.id);
      s.asistentes_docentes.filter(id => id !== dir).forEach(id => notificar(C, { id }, x.id, 'seguimiento', `${u.nombre} lo registró como asistente: ${TIPOS_SEG[s.tipo].nombre.toLowerCase()} de ${nombre}.`, s.id));
      if (s.datos_reportados) notificar(C, { rol: 'secretaria' }, x.id, 'datos', `Revisar datos de ${nombre}: ${s.datos_reportados}`, s.id);
      if (s.tipo === 'citacion') C.avisar(x.id, 'citacion', `${u.nombre} lo cita el ${fechaCorta(s.cita.fecha)} a las ${s.cita.hora} en ${s.cita.lugar}. Motivo: ${s.motivo || 'seguimiento de ' + x.nombres}.`, s.id);
      if (caso) caso.eventos.push({ fecha: `${s.fecha} ${s.hora}`, tipo: 'seguimiento', nivel: caso.nivel, texto: `${TIPOS_SEG[s.tipo].nombre} (${u.nombre}).` });
      C.bit(u, 'seguimiento', `${nombre}: ${s.tipo}`);
      return { id: s.id, consecutivo: s.consecutivo };
    },

    adjuntar_acta(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      const s = C.e.seguimientos.find(y => y.id === Number(d.id)); if (!s) throw new C.ErrorApp('Seguimiento no encontrado.', 404);
      if (s.autor_id !== u.id && !s.asistentes_docentes.includes(u.id) && !['coordinacion', 'secretaria'].includes(u.rol)) throw new C.ErrorApp('Solo quien registró el seguimiento, sus asistentes, coordinación o secretaría pueden subir el acta firmada.', 403);
      if (!/\.(jpe?g|png|pdf)$/i.test(String(d.nombre || ''))) throw new C.ErrorApp('El acta firmada debe ser JPG, PNG o PDF.');
      if (d.data && d.data.length > 1600000) throw new C.ErrorApp('El archivo es muy pesado para la demostración. Use una imagen más liviana.');
      s.adjunto = { nombre: String(d.nombre).slice(0, 120), data: d.data || null, subido_en: `${C.hoy()} ${C.ahora()}`, subido_por: u.nombre };
      C.bit(u, 'acta_firmada', `${s.consecutivo || s.tipo}: ${s.adjunto.nombre}`);
      return {};
    },

    adjunto(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      const s = C.e.seguimientos.find(y => y.id === Number(d.id)); if (!s || !s.adjunto) throw new C.ErrorApp('No hay acta adjunta.', 404);
      exigirVer(C, u, s.estudiante_id);
      if (s.reservado && u.rol !== 'orientacion') throw new C.ErrorApp('Documento reservado de orientación escolar.', 403);
      return { adjunto: s.adjunto };
    },

    senal_riesgo(d, C) {
      const u = C.exigir('docente', 'orientacion', 'coordinacion'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      exigirVer(C, u, x.id);
      if (!SENALES[d.tipo]) throw new C.ErrorApp('Elija el tipo de señal.');
      const nota = String(d.nota || '').trim(); if (!nota) throw new C.ErrorApp('Escriba una nota breve que explique la señal.');
      const s = { id: C.e.seq++, estudiante_id: x.id, tipo: d.tipo, asignatura: String(d.asignatura || '').trim() || null, nota: nota.slice(0, 500), autor_id: u.id, autor_nombre: u.nombre, fecha: C.hoy(), hora: C.ahora(), activa: true };
      C.e.senales.push(s);
      const dir = directorDe(C, x.grupo_id);
      if (dir && dir !== u.id) notificar(C, { id: dir }, x.id, 'senal', `${u.nombre} marcó una señal de riesgo en ${x.nombres} ${x.apellidos}: ${SENALES[s.tipo].toLowerCase()}.`, s.id);
      C.bit(u, 'senal_riesgo', `${x.nombres} ${x.apellidos}: ${s.tipo}`);
      return { id: s.id };
    },

    retirar_senal(d, C) {
      const u = C.exigir('docente', 'orientacion', 'coordinacion'); asegurar(C.e);
      const s = C.e.senales.find(y => y.id === Number(d.id)); if (!s) throw new C.ErrorApp('Señal no encontrada.', 404);
      if (s.autor_id !== u.id && u.rol !== 'coordinacion') throw new C.ErrorApp('Solo quien marcó la señal o coordinación pueden retirarla.', 403);
      s.activa = false; s.retirada_en = `${C.hoy()} ${C.ahora()}`; C.bit(u, 'retira_senal', String(s.id));
      return {};
    },

    cerrar_caso(d, C) {
      const u = C.exigir('coordinacion', 'orientacion', 'docente'); asegurar(C.e);
      const c = C.e.casos.find(y => y.id === Number(d.id)); if (!c || c.estado !== 'abierto') throw new C.ErrorApp('El caso no está abierto.', 404);
      const x = C.est(c.estudiante_id);
      const puede = u.rol === 'coordinacion' || (u.rol === 'orientacion' && c.nivel === 3) || (u.rol === 'docente' && c.nivel === 2 && directorDe(C, x.grupo_id) === u.id);
      if (!puede) throw new C.ErrorApp('En este nivel, el caso lo cierra el responsable del escalón o coordinación.', 403);
      if (!CIERRES[d.motivo]) throw new C.ErrorApp('Elija el motivo del cierre.');
      const nota = String(d.nota || '').trim(); if (!nota) throw new C.ErrorApp('Escriba una observación de cierre.');
      c.estado = 'cerrado'; c.cerrado_en = `${C.hoy()} ${C.ahora()}`; c.cierre = { motivo: d.motivo, nota, por: u.nombre };
      c.eventos.push({ fecha: c.cerrado_en, tipo: 'cierre', nivel: c.nivel, texto: `Caso cerrado: ${CIERRES[d.motivo].toLowerCase()}. ${nota}` });
      C.bit(u, 'cierre_caso', c.consecutivo);
      return {};
    },

    casos(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      let lista = C.e.casos.filter(c => (d.estado || 'abierto') === 'todos' || c.estado === (d.estado || 'abierto'));
      if (u.rol === 'docente') lista = lista.filter(c => puedeVer(C, u, c.estudiante_id));
      return { casos: lista.map(c => vistaCaso(C, c)).sort((a, b) => b.nivel - a.nivel || a.abierto_en.localeCompare(b.abierto_en)), niveles: NIVELES, escalera: cfg(C.e) };
    },

    /** Lista de estudiantes con su índice de riesgo (todos o un grupo). */
    riesgo(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      let ests = C.activos();
      if (d.grupo_id) ests = ests.filter(x => x.grupo_id === Number(d.grupo_id));
      if (u.rol === 'docente') ests = ests.filter(x => puedeVer(C, u, x.id));
      return {
        estudiantes: ests.map(x => {
          const m = metricas(C, x, C.hoy()); const r = riesgo(C, x, m); const c = casoAbierto(C.e, x.id);
          return { ...C.conGrupo(x), vereda: x.vereda, transporte: x.transporte, metricas: m, riesgo: r, caso: c ? { id: c.id, nivel: c.nivel, consecutivo: c.consecutivo } : null, nivel_escalera: nivelDe(C.e, m) };
        }).sort((a, b) => b.riesgo.puntos - a.riesgo.puntos || a.apellidos.localeCompare(b.apellidos, 'es'))
      };
    },

    // ---------- Orientación: informes y autorización ----------
    solicitar_informe(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const c = C.e.casos.find(y => y.id === Number(d.caso_id)); if (!c) throw new C.ErrorApp('Caso no encontrado.', 404);
      if (C.e.solicitudes.some(s => s.caso_id === c.id && s.estado === 'pendiente')) throw new C.ErrorApp('Ya hay una solicitud pendiente para este caso.');
      const s = { id: C.e.seq++, caso_id: c.id, estudiante_id: c.estudiante_id, solicitado_por: u.nombre, fecha: `${C.hoy()} ${C.ahora()}`, texto: String(d.texto || 'Solicito un informe del seguimiento realizado desde orientación.').trim(), estado: 'pendiente', respuesta: null };
      C.e.solicitudes.push(s);
      const o = orientadora(C); if (o) notificar(C, { id: o.id }, c.estudiante_id, 'informe', `Coordinación solicita un informe del caso ${c.consecutivo}.`, s.id);
      C.bit(u, 'solicita_informe', c.consecutivo);
      return { id: s.id };
    },
    responder_informe(d, C) {
      const u = C.exigir('orientacion'); asegurar(C.e);
      const s = C.e.solicitudes.find(y => y.id === Number(d.id)); if (!s) throw new C.ErrorApp('Solicitud no encontrada.', 404);
      const r = String(d.respuesta || '').trim(); if (!r) throw new C.ErrorApp('Escriba el informe que comparte con coordinación.');
      s.respuesta = r.slice(0, 3000); s.estado = 'respondida'; s.respondido_en = `${C.hoy()} ${C.ahora()}`; s.respondido_por = u.nombre;
      const c = C.e.casos.find(y => y.id === s.caso_id);
      if (c) c.eventos.push({ fecha: s.respondido_en, tipo: 'informe', nivel: c.nivel, texto: 'Orientación respondió la solicitud de informe de coordinación.' });
      notificar(C, { rol: 'coordinacion' }, s.estudiante_id, 'informe', `Orientación respondió el informe del caso ${c ? c.consecutivo : ''}.`, s.id);
      C.bit(u, 'responde_informe', String(s.id));
      return {};
    },
    solicitudes(d, C) {
      const u = C.exigir('coordinacion', 'orientacion'); asegurar(C.e);
      return { solicitudes: C.e.solicitudes.slice().reverse().map(s => ({ ...s, caso: (C.e.casos.find(c => c.id === s.caso_id) || {}).consecutivo, estudiante: C.conGrupo(C.est(s.estudiante_id)) })) };
    },
    autorizar_orientacion(d, C) {
      const u = C.exigir('orientacion'); asegurar(C.e);
      const c = C.e.casos.find(y => y.id === Number(d.caso_id)); if (!c) throw new C.ErrorApp('Caso no encontrado.', 404);
      c.autoriza_orientacion = !!d.autoriza;
      c.eventos.push({ fecha: `${C.hoy()} ${C.ahora()}`, tipo: 'autorizacion', nivel: c.nivel, texto: d.autoriza ? 'Orientación autorizó anexar su informe a la remisión.' : 'Orientación retiró la autorización de anexar su informe.' });
      C.bit(u, 'autoriza_orientacion', `${c.consecutivo}: ${!!d.autoriza}`);
      return {};
    },

    // ---------- Coordinación: SIMPADE y remisión a la Comisaría ----------
    marcar_simpade(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const c = C.e.casos.find(y => y.id === Number(d.caso_id)); if (!c) throw new C.ErrorApp('Caso no encontrado.', 404);
      c.simpade = { fecha: `${C.hoy()} ${C.ahora()}`, por: u.nombre };
      c.eventos.push({ fecha: c.simpade.fecha, tipo: 'simpade', nivel: c.nivel, texto: 'Reportado en SIMPADE como estudiante en riesgo de deserción.' });
      C.bit(u, 'simpade', c.consecutivo);
      return {};
    },
    crear_remision(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const c = C.e.casos.find(y => y.id === Number(d.caso_id)); if (!c || c.estado !== 'abierto') throw new C.ErrorApp('El caso no está abierto.', 404);
      if (c.nivel < 4) throw new C.ErrorApp('La remisión se genera cuando el caso llega a coordinación.');
      if (C.e.remisiones.some(r => r.caso_id === c.id)) throw new C.ErrorApp('Este caso ya tiene un oficio de remisión.');
      if (d.incluir_orientacion && !c.autoriza_orientacion) throw new C.ErrorApp('Orientación no ha autorizado anexar su informe.');
      const r = {
        id: C.e.seq++, consecutivo: consecutivo(C.e, 'REM', C.hoy()), caso_id: c.id, estudiante_id: c.estudiante_id, fecha: C.hoy(), entidad: String(d.entidad || C.D.institucion.comisaria).trim(),
        observaciones: String(d.observaciones || '').trim().slice(0, 2000), incluir_orientacion: !!d.incluir_orientacion, estado: 'generada', radicado: null, fecha_radicado: null, respuesta: null, creada_por: u.nombre
      };
      C.e.remisiones.push(r);
      c.eventos.push({ fecha: `${C.hoy()} ${C.ahora()}`, tipo: 'remision', nivel: c.nivel, texto: `Se generó el oficio de remisión ${r.consecutivo} a ${r.entidad}, para firma de rectoría.` });
      C.bit(u, 'remision', r.consecutivo);
      return { id: r.id, consecutivo: r.consecutivo };
    },
    radicar_remision(d, C) {
      const u = C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      const r = C.e.remisiones.find(y => y.id === Number(d.id)); if (!r) throw new C.ErrorApp('Remisión no encontrada.', 404);
      if (d.radicado !== undefined) {
        if (!String(d.radicado).trim() || !d.fecha_radicado) throw new C.ErrorApp('Escriba el número de radicado y la fecha.');
        r.radicado = String(d.radicado).trim(); r.fecha_radicado = d.fecha_radicado; r.estado = 'radicada';
      }
      if (d.respuesta !== undefined && String(d.respuesta).trim()) { r.respuesta = String(d.respuesta).trim().slice(0, 2000); r.fecha_respuesta = C.hoy(); r.estado = 'respondida'; }
      const c = C.e.casos.find(y => y.id === r.caso_id);
      if (c) c.eventos.push({ fecha: `${C.hoy()} ${C.ahora()}`, tipo: 'remision', nivel: c.nivel, texto: r.estado === 'respondida' ? `${r.entidad} respondió la remisión ${r.consecutivo}.` : `Remisión ${r.consecutivo} radicada con el número ${r.radicado}.` });
      C.bit(u, 'radica_remision', r.consecutivo);
      return {};
    },
    remisiones(d, C) {
      C.exigir('coordinacion', 'secretaria'); asegurar(C.e);
      return { remisiones: C.e.remisiones.slice().reverse().map(r => ({ ...r, estudiante: C.conGrupo(C.est(r.estudiante_id)), caso: (C.e.casos.find(c => c.id === r.caso_id) || {}).consecutivo })) };
    },

    /** Datos para imprimir: acta de un seguimiento, oficio de remisión o expediente. */
    documento(d, C) {
      const u = C.exigir('coordinacion', 'secretaria', 'orientacion', 'docente'); asegurar(C.e);
      const inst = C.D.institucion;
      if (d.tipo === 'acta') {
        const s = C.e.seguimientos.find(y => y.id === Number(d.id)); if (!s) throw new C.ErrorApp('Seguimiento no encontrado.', 404);
        exigirVer(C, u, s.estudiante_id);
        if (s.reservado && u.rol !== 'orientacion') throw new C.ErrorApp('Documento reservado de orientación escolar.', 403);
        const x = C.est(s.estudiante_id);
        const acus = C.D.relaciones.filter(r => r.estudiante_id === x.id).map(r => ({ ...C.D.acudientes.find(a => a.id === r.acudiente_id), parentesco: r.parentesco }));
        const caso = s.caso_id ? C.e.casos.find(c => c.id === s.caso_id) : null;
        return { tipo: 'acta', institucion: inst, seguimiento: vistaSeguimiento(C, u, s), estudiante: { ...C.conGrupo(x), edad: edad(x.fecha_nacimiento, s.fecha) }, acudientes: acus.map(a => ({ nombre: a.nombre, parentesco: a.parentesco, documento: a.documento })), caso: caso ? { consecutivo: caso.consecutivo, nivel: NIVELES[caso.nivel].nombre } : null, autor_cargo: cargo(C, s.autor_id, s.autor_rol, x) };
      }
      if (d.tipo === 'remision' || d.tipo === 'expediente') {
        let r = null, x;
        if (d.tipo === 'remision') {
          C.exigir('coordinacion', 'secretaria');
          r = C.e.remisiones.find(y => y.id === Number(d.id)); if (!r) throw new C.ErrorApp('Remisión no encontrada.', 404);
          x = C.est(r.estudiante_id);
        } else { x = C.est(Number(d.id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404); exigirVer(C, u, x.id); }
        const caso = r ? C.e.casos.find(c => c.id === r.caso_id) : (casoAbierto(C.e, x.id) || C.e.casos.filter(c => c.estudiante_id === x.id).pop());
        const m = metricas(C, x, C.hoy());
        // Las notas de orientación son reservadas. En la remisión solo entra el informe que ella autorizó compartir.
        const segs = C.e.seguimientos.filter(s => s.estudiante_id === x.id).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)).map(s => vistaSeguimiento(C, u, s))
          .filter(s => !(r && s.oculto));
        const informe = caso ? C.e.solicitudes.filter(s => s.caso_id === caso.id && s.estado === 'respondida').pop() : null;
        const informe_orientacion = r ? (r.incluir_orientacion && informe ? informe : null) : (['coordinacion', 'orientacion'].includes(u.rol) ? informe : null);
        const acus = C.D.relaciones.filter(rr => rr.estudiante_id === x.id).map(rr => ({ ...C.D.acudientes.find(a => a.id === rr.acudiente_id), parentesco: rr.parentesco }));
        return {
          tipo: d.tipo, institucion: inst, remision: r, caso: caso ? vistaCaso(C, caso) : null, metricas: m, riesgo: riesgo(C, x, m), informe_orientacion,
          estudiante: { ...C.conGrupo(x), edad: edad(x.fecha_nacimiento, C.hoy()), vereda: x.vereda, transporte: x.transporte },
          director: (persona(C, directorDe(C, x.grupo_id)) || {}).nombre, acudientes: acus.map(a => ({ nombre: a.nombre, parentesco: a.parentesco, documento: a.documento, telefono: a.telefono })),
          seguimientos: segs, excusas: C.e.excusas.filter(y => y.estudiante_id === x.id), senales: C.e.senales.filter(s => s.estudiante_id === x.id && s.activa).map(s => ({ ...s, tipo_nombre: SENALES[s.tipo] })),
          avisos: C.e.avisos.filter(a => a.estudiante_id === x.id && ['inasistencia', 'ruta', 'citacion', 'recordatorio'].includes(a.tipo)).map(a => ({ tipo: a.tipo, texto: a.texto, creado_en: a.creado_en, leido_en: a.leido_en }))
        };
      }
      throw new C.ErrorApp('Tipo de documento no válido.');
    },

    // ---------- Dirección de grupo ----------
    direccion_grupo(d, C) {
      const u = C.exigir('docente', 'coordinacion', 'secretaria', 'orientacion'); asegurar(C.e);
      let gid = Number(d.grupo_id);
      if (u.rol === 'docente') {
        const propio = Object.entries(C.D.directores || {}).find(([, doc]) => Number(doc) === u.id);
        if (!propio) throw new C.ErrorApp('Usted no es director de grupo.', 403);
        gid = Number(propio[0]);
      }
      const g = C.grupo(gid); if (!g) throw new C.ErrorApp('Grupo no encontrado.', 404);
      const ests = C.activos().filter(x => x.grupo_id === gid).sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es'));
      const asignaturas = [...new Set(C.D.docente_grupo.filter(x => x.grupo_id === gid).map(x => x.asignatura))];
      const per = Calendario.infoDia(C.hoy(), C.e.calendario).periodo; const ini = per ? per.inicio : C.e.inicio;
      const filas = ests.map(x => {
        const m = metricas(C, x, C.hoy()); const r = riesgo(C, x, m); const c = casoAbierto(C.e, x.id);
        const porMateria = {};
        asignaturas.forEach(a => {
          const regs = C.e.asistencia.filter(y => y.estudiante_id === x.id && y.asignatura === a && y.fecha >= ini);
          porMateria[a] = { clases: regs.length, faltas: regs.filter(y => !y.presente).length, evasiones: regs.filter(y => y.alerta_evasion).length };
        });
        return { ...C.conGrupo(x), metricas: m, riesgo: r, caso: c ? { id: c.id, nivel: c.nivel, consecutivo: c.consecutivo } : null, por_materia: porMateria, senales: C.e.senales.filter(s => s.estudiante_id === x.id && s.activa).length };
      });
      // Hoy, hora por hora, según el horario del grupo.
      const dia = Calendario.diaSemana(C.hoy());
      const horas = (C.D.horario || []).filter(h => h.grupo_id === gid && h.dia === dia).sort((a, b) => a.bloque - b.bloque).map(h => {
        const regs = C.e.asistencia.filter(y => y.grupo_id === gid && y.fecha === C.hoy() && y.asignatura === h.asignatura);
        return { bloque: h.bloque, asignatura: h.asignatura, docente: (persona(C, h.docente_id) || {}).nombre, tomada: regs.length > 0, ausentes: regs.filter(y => !y.presente).map(y => y.estudiante_id), evasiones: regs.filter(y => y.alerta_evasion).map(y => y.estudiante_id) };
      });
      const ids = new Set(ests.map(x => x.id));
      return {
        grupo: g, asignaturas, estudiantes: filas, horas, hoy_ingresaron: C.e.ingresos.filter(i => i.fecha === C.hoy() && ids.has(i.estudiante_id)).length,
        bitacora: C.e.bitacora_grupo.filter(b => b.grupo_id === gid).slice().reverse(), tipos_bitacora: BITACORA_GRUPO,
        seguimientos: C.e.seguimientos.filter(s => ids.has(s.estudiante_id)).slice().reverse().slice(0, 30).map(s => ({ ...vistaSeguimiento(C, u, s), estudiante: C.conGrupo(C.est(s.estudiante_id)) }))
      };
    },

    bitacora_grupo(d, C) {
      const u = C.exigir('docente'); asegurar(C.e);
      const propio = Object.entries(C.D.directores || {}).find(([, doc]) => Number(doc) === u.id);
      if (!propio) throw new C.ErrorApp('Solo el director de grupo lleva la bitácora del grupo.', 403);
      if (!BITACORA_GRUPO[d.tipo]) throw new C.ErrorApp('Elija el tipo de registro.');
      const texto = String(d.texto || '').trim(); if (!texto) throw new C.ErrorApp('Escriba lo ocurrido.');
      const b = { id: C.e.seq++, grupo_id: Number(propio[0]), tipo: d.tipo, titulo: String(d.titulo || BITACORA_GRUPO[d.tipo]).trim().slice(0, 120), texto: texto.slice(0, 2000), fecha: d.fecha || C.hoy(), autor: u.nombre };
      C.e.bitacora_grupo.push(b); C.bit(u, 'bitacora_grupo', b.titulo);
      return { id: b.id };
    },

    /** Seguimientos donde participó el docente: los que registró y aquellos donde figura como asistente. */
    mis_seguimientos(d, C) {
      const u = C.exigir('docente', 'orientacion', 'coordinacion'); asegurar(C.e);
      const mios = C.e.seguimientos.filter(s => s.autor_id === u.id || (s.asistentes_docentes || []).includes(u.id));
      const misEst = C.activos().filter(x => puedeVer(C, u, x.id)).map(x => ({ id: x.id, nombre: `${x.apellidos}, ${x.nombres}`, grupo: C.grupo(x.grupo_id).nombre }))
        .sort((a, b) => a.grupo.localeCompare(b.grupo, 'es', { numeric: true }) || a.nombre.localeCompare(b.nombre, 'es'));
      return {
        seguimientos: mios.slice().reverse().map(s => ({ ...vistaSeguimiento(C, u, s), estudiante: C.conGrupo(C.est(s.estudiante_id)), soy_autor: s.autor_id === u.id })),
        senales: C.e.senales.filter(s => s.autor_id === u.id && s.activa).map(s => ({ ...s, tipo_nombre: SENALES[s.tipo], estudiante: C.conGrupo(C.est(s.estudiante_id)) })),
        estudiantes: misEst
      };
    },

    // ---------- Notificaciones del personal ----------
    mis_notificaciones(d, C) {
      const u = C.exigir(); asegurar(C.e);
      const mias = C.e.notificaciones.filter(n => (n.para.id && n.para.id === u.id) || (n.para.rol && n.para.rol === u.rol));
      return { notificaciones: mias.slice().reverse().slice(0, 60).map(n => ({ ...n, estudiante: n.estudiante_id ? C.conGrupo(C.est(n.estudiante_id)) : null })), sin_leer: mias.filter(n => !n.leido).length };
    },
    leer_notificaciones(d, C) {
      const u = C.exigir(); asegurar(C.e);
      C.e.notificaciones.filter(n => (n.para.id === u.id) || (n.para.rol === u.rol)).forEach(n => { if (!d.tipo || n.tipo === d.tipo) n.leido = true; });
      return {};
    },

    // ---------- Tablero de cifras ----------
    tablero(d, C) {
      C.exigir('coordinacion', 'secretaria', 'orientacion'); asegurar(C.e);
      const filas = C.activos().map(x => { const m = metricas(C, x, C.hoy()); const g = C.grupo(x.grupo_id); return { x, g, m, r: riesgo(C, x, m), c: casoAbierto(C.e, x.id) }; });
      const agrupar = clave => {
        const mapa = {};
        filas.forEach(f => {
          const k = clave(f); if (!mapa[k]) mapa[k] = { nombre: k, estudiantes: 0, evaluados: 0, faltas: 0, justificadas: 0, tardes: 0, evasiones: 0, alto: 0, medio: 0, casos: 0 };
          const a = mapa[k]; a.estudiantes++; a.evaluados += f.m.evaluados; a.faltas += f.m.faltas; a.justificadas += f.m.justificadas; a.tardes += f.m.tardes; a.evasiones += f.m.evasiones;
          if (f.r.nivel === 'alto') a.alto++; if (f.r.nivel === 'medio') a.medio++; if (f.c) a.casos++;
        });
        return Object.values(mapa).map(a => ({ ...a, pct_asistencia: a.evaluados ? Math.round((a.evaluados - a.faltas - a.justificadas) * 1000 / a.evaluados) / 10 : 100 }));
      };
      const casos = C.e.casos.filter(c => c.estado === 'abierto');
      const per = Calendario.infoDia(C.hoy(), C.e.calendario).periodo;
      return {
        periodo: per, desde: C.e.inicio,
        totales: { estudiantes: filas.length, alto: filas.filter(f => f.r.nivel === 'alto').length, medio: filas.filter(f => f.r.nivel === 'medio').length, casos: casos.length, remisiones: C.e.remisiones.length, cerrados: C.e.casos.filter(c => c.estado === 'cerrado').length },
        por_nivel: [2, 3, 4].map(n => ({ nivel: n, nombre: NIVELES[n].nombre, casos: casos.filter(c => c.nivel === n).length })),
        por_sede: agrupar(f => `Sede ${f.g.sede}`), por_grupo: agrupar(f => f.g.nombre).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })),
        por_vereda: agrupar(f => f.x.vereda || 'Sin dato').sort((a, b) => b.faltas - a.faltas),
        por_transporte: agrupar(f => f.x.transporte || 'Sin dato').sort((a, b) => b.faltas - a.faltas),
        motivos: (() => { const mm = {}; filas.forEach(f => f.r.motivos.forEach(mo => { const k = mo.fuente; mm[k] = (mm[k] || 0) + 1; })); return mm; })()
      };
    }
  };

  function cargo(C, id, rol, x) {
    if (rol === 'coordinacion') return 'Coordinador(a)';
    if (rol === 'orientacion') return 'Docente orientador(a)';
    if (rol === 'secretaria') return 'Secretaría académica';
    return directorDe(C, x.grupo_id) === id ? `Director(a) de grupo ${C.grupo(x.grupo_id).nombre}` : 'Docente';
  }

  // ---------- Historia de ejemplo ----------
  function sembrar(e, C) {
    asegurar(e);
    const dias = e.dias_semilla; const atras = k => dias[dias.length - k];
    // Asistencia por clase de los últimos 10 días según el horario (con dos patrones de evasión).
    dias.slice(-10).forEach(f => {
      const dia = Calendario.diaSemana(f);
      C.D.horario.filter(h => h.dia === dia).forEach(h => {
        if (C.sinControl(f, C.grupo(h.grupo_id).sede)) return;
        C.D.estudiantes.filter(x => x.grupo_id === h.grupo_id).forEach(x => {
          const entro = e.ingresos.some(i => i.estudiante_id === x.id && i.fecha === f);
          const evade = entro && ((x.id === 12 && h.asignatura === 'Inglés') || (x.id === 15 && h.asignatura === 'Educación física' && f >= atras(6)));
          if (e.asistencia.some(a => a.estudiante_id === x.id && a.fecha === f && a.asignatura === h.asignatura)) return;
          e.asistencia.push({ estudiante_id: x.id, grupo_id: h.grupo_id, docente_id: h.docente_id, asignatura: h.asignatura, fecha: f, presente: entro && !evade, alerta_evasion: evade });
        });
      });
    });
    // La escalera se evalúa día por día, como habría pasado en la realidad.
    dias.forEach(f => evaluar(C, f, `${f} 18:00`));
    const caso = id => e.casos.find(c => c.estudiante_id === id && c.estado === 'abierto');
    const seg = (estId, k, tipo, autorId, extra) => {
      const p = persona(C, autorId); const f = atras(k); const c = caso(estId);
      const s = {
        id: e.seq++, consecutivo: TIPOS_SEG[tipo].acta ? consecutivo(e, 'ACTA', f) : null, estudiante_id: estId, caso_id: c && c.abierto_en.slice(0, 10) <= f ? c.id : null,
        tipo, fecha: f, hora: extra.hora || '10:15', autor_id: p.id, autor_nombre: p.nombre, autor_rol: p.rol, asignatura: extra.asignatura || null,
        modalidad: tipo === 'llamada' ? 'telefonica' : 'presencial', contacto: extra.contacto || null, contesto: tipo === 'llamada' ? extra.contesto !== false : null,
        motivo: extra.motivo || null, desarrollo: extra.desarrollo, compromisos: extra.compromisos || null, proxima: extra.proxima || null, cita: extra.cita || null,
        asistentes_docentes: extra.asistentes || [], asistentes_familia: extra.familia || [], otros_asistentes: null, estudiante_presente: !!extra.estudiante,
        reservado: tipo === 'orientacion', datos_reportados: extra.datos || null, adjunto: extra.adjunto || null
      };
      e.seguimientos.push(s);
      if (s.caso_id) c.eventos.push({ fecha: `${f} ${s.hora}`, tipo: 'seguimiento', nivel: c.nivel, texto: `${TIPOS_SEG[tipo].nombre} (${p.nombre}).` });
      return s;
    };
    const acu = estId => { const r = C.D.relaciones.find(y => y.estudiante_id === estId); const a = C.D.acudientes.find(y => y.id === r.acudiente_id); return { nombre: a.nombre, parentesco: r.parentesco }; };
    const imagenActa = (titulo) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100"><rect width="850" height="1100" fill="#f7f5ef"/><rect x="40" y="40" width="770" height="1020" fill="#fff" stroke="#ccc"/><text x="425" y="110" font-family="Arial" font-size="26" text-anchor="middle" fill="#333">${titulo}</text><g fill="#bbb">${Array.from({ length: 18 }, (_, i) => `<rect x="90" y="${170 + i * 36}" width="${560 + (i * 37) % 110}" height="10" rx="5"/>`).join('')}</g><g stroke="#1b3a8a" stroke-width="2.2" fill="none"><path d="M110 930c30-40 60 30 90-10s40-20 70 5"/><path d="M480 925c20-35 50 25 75-8s45-15 80 8"/></g><g stroke="#999"><line x1="90" y1="960" x2="360" y2="960"/><line x1="460" y1="960" x2="730" y2="960"/></g><text x="425" y="1040" font-family="Arial" font-size="16" text-anchor="middle" fill="#a00">Imagen de ejemplo · datos ficticios</text></svg>`);

    // Óscar Iván (11°1): llegó a coordinación.
    const a24 = acu(24);
    seg(24, 12, 'llamada', 6, { hora: '09:40', contacto: a24.nombre + ' (' + a24.parentesco + ')', contesto: false, desarrollo: 'Se llamó dos veces al celular registrado. No contestó. Se dejó mensaje de voz pidiendo comunicarse con el director de grupo.' });
    seg(24, 11, 'llamada', 6, { hora: '15:10', contacto: a24.nombre + ' (' + a24.parentesco + ')', desarrollo: 'Manifiesta que el joven se fue a trabajar en una finca en la vereda Puerto Rico porque necesitan el ingreso de la cosecha. Dice que no sabía que ya llevaba tantas faltas.', compromisos: 'Hablar con el estudiante y enviarlo de nuevo a clases el lunes.' });
    seg(24, 8, 'citacion', 6, { hora: '11:00', motivo: 'Inasistencia continuada sin excusa', desarrollo: 'Se cita a la familia para revisar la situación de asistencia y acordar un plan de regreso.', cita: { fecha: atras(6), hora: '07:30', lugar: 'Coordinación, sede principal' } });
    seg(24, 6, 'reunion', 6, {
      hora: '07:30', motivo: 'Inasistencia continuada sin excusa', asistentes: [5], familia: [a24], estudiante: false,
      desarrollo: 'La madre asiste a la citación. Explica que el estudiante sigue trabajando en la finca y que ella no tiene cómo traerlo desde Puerto Rico. La docente de Matemáticas informa que el estudiante no ha presentado las evaluaciones del periodo. Se explica a la familia que el estudiante tiene derecho a la educación y que el colegio debe activar la ruta si las faltas continúan.',
      compromisos: 'La madre se compromete a que el estudiante regrese en la semana. El director enviará talleres de nivelación por WhatsApp. Nueva revisión en cinco días hábiles.',
      adjunto: { nombre: 'acta-firmada-reunion.jpg', data: imagenActa('Acta de reunión con la familia'), subido_en: `${atras(6)} 10:05`, subido_por: 'Hernán Pinto' }
    });
    seg(24, 3, 'orientacion', 12, { hora: '09:00', motivo: 'Remisión por inasistencia continuada', desarrollo: 'Entrevista telefónica con la madre. Se exploran factores familiares y económicos. (Contenido reservado de orientación escolar.)', compromisos: 'Visita o nueva llamada en tres días.' });
    seg(24, 1, 'acta_seguimiento', 3, {
      hora: '11:30', motivo: 'Revisión del caso en coordinación', asistentes: [6, 12],
      desarrollo: 'Se revisa el expediente: más de quince faltas seguidas sin excusa, llamadas, citación y reunión con la familia sin que el estudiante regrese. Orientación informa que el caso está en seguimiento. Se decide reportar en SIMPADE y preparar la remisión a la Comisaría de Familia para el restablecimiento del derecho a la educación.',
      compromisos: 'Coordinación genera el oficio de remisión para firma de rectoría. El director mantiene contacto semanal con la familia.'
    });
    const c24 = caso(24); if (c24) c24.autoriza_orientacion = true;
    e.solicitudes.push({ id: e.seq++, caso_id: c24 ? c24.id : null, estudiante_id: 24, solicitado_por: 'Coordinación de convivencia', fecha: `${atras(1)} 11:45`, texto: 'Solicito un informe objetivo del seguimiento de orientación para anexar a la remisión.', estado: 'pendiente', respuesta: null });
    notificar(C, { id: 12 }, 24, 'informe', `Coordinación solicita un informe del caso ${c24 ? c24.consecutivo : ''}.`, null, `${atras(1)} 11:45`);

    // Brayan Stiven (10°1): está en orientación.
    const a16 = acu(16);
    seg(16, 7, 'llamada', 8, { hora: '14:20', contacto: a16.nombre + ' (' + a16.parentesco + ')', desarrollo: 'El padre informa que se mudaron a la finca de un familiar en Los Colorados y que el estudiante no tiene cómo llegar todos los días. Pide que le envíen trabajos.', compromisos: 'Buscar con la familia un medio de transporte. El padre se acerca a secretaría a actualizar la dirección.', datos: 'Nueva dirección: finca en la vereda Los Colorados. Teléfono sin cambios.' });
    seg(16, 4, 'reunion', 8, { hora: '12:30', motivo: 'Inasistencia y dificultad de transporte', asistentes: [10], familia: [a16], estudiante: true, desarrollo: 'Asisten el padre y el estudiante. El estudiante dice que no le gusta el colegio desde que se cambió de grupo y que le queda muy lejos. El docente de Educación física comenta que el estudiante tiene buenas condiciones para el equipo de microfútbol.', compromisos: 'El estudiante asistirá al menos tres días por semana mientras se resuelve el transporte. Se remite a orientación.' });
    seg(16, 1, 'orientacion', 12, { hora: '10:00', motivo: 'Desmotivación escolar', desarrollo: 'Primera sesión con el estudiante. (Contenido reservado de orientación escolar.)' });
    e.senales.push({ id: e.seq++, estudiante_id: 16, tipo: 'desmotivacion', asignatura: null, nota: 'Dice que no le ve sentido a seguir estudiando. Se aísla del grupo.', autor_id: 8, autor_nombre: 'Diego Arenas', fecha: atras(5), hora: '11:00', activa: true });
    notificar(C, { rol: 'secretaria' }, 16, 'datos', 'Revisar datos de Brayan Stiven Sánchez Luna (10°1): Nueva dirección: finca en la vereda Los Colorados.', null, `${atras(7)} 14:25`);

    // Andrés Felipe (8°2): caso del director.
    const a8 = acu(8);
    seg(8, 1, 'llamada', 5, { hora: '13:15', contacto: a8.nombre + ' (' + a8.parentesco + ')', desarrollo: 'La madre cuenta que el estudiante está ayudando en la recolección de cacao y que ella pensó que eran pocos días. Confirma que siguen viviendo en La Cristalina.', compromisos: 'El estudiante regresa mañana. La madre envía la excusa de los días que pueda justificar.' });
    e.senales.push({ id: e.seq++, estudiante_id: 8, tipo: 'familiar', asignatura: null, nota: 'Trabaja en la cosecha con la familia. La madre necesita apoyo con los hermanos menores.', autor_id: 5, autor_nombre: 'Ana Lucía Mora', fecha: atras(1), hora: '13:20', activa: true });

    // Señales de aula.
    e.senales.push({ id: e.seq++, estudiante_id: 10, tipo: 'academico', asignatura: 'Matemáticas', nota: 'Obtuvo 2,4 en el segundo corte y no presentó la recuperación.', autor_id: 5, autor_nombre: 'Ana Lucía Mora', fecha: atras(6), hora: '12:00', activa: true });
    e.senales.push({ id: e.seq++, estudiante_id: 13, tipo: 'tareas', asignatura: 'Ciencias naturales', nota: 'No ha entregado los dos últimos laboratorios.', autor_id: 9, autor_nombre: 'Rocío Plata', fecha: atras(3), hora: '09:00', activa: true });
    seg(12, 2, 'llamado_atencion', 11, { hora: '11:10', asignatura: 'Inglés', estudiante: true, motivo: 'Evasión de clase', desarrollo: 'El estudiante ingresó al colegio pero no entró a la clase de Inglés en tres ocasiones. Dice que estaba en la cancha. Se le explica que la evasión queda registrada y se informará al director de grupo y a la familia.', compromisos: 'Asistir a todas las clases de Inglés y entregar el taller pendiente.' });

    // Bitácora del grupo 8°2 (directora Ana Lucía Mora).
    [[9, 'charla', 'Uso responsable del celular', 'Charla de 20 minutos sobre el uso del celular en clase y en redes sociales. El grupo propuso dejar los celulares en una caja durante las evaluaciones.'],
     [5, 'conflicto', 'Mediación en el descanso', 'Discusión entre dos estudiantes por un juego en la cancha. Se hizo mediación en el salón, se disculparon y se acordó informar a la directora antes de que el problema crezca.'],
     [2, 'reconocimiento', 'Felicitación al grupo', 'El grupo mantuvo el salón organizado toda la semana y ganó el punto de aseo de la sede.']]
      .forEach(([k, tipo, titulo, texto]) => e.bitacora_grupo.push({ id: e.seq++, grupo_id: 2, tipo, titulo, texto, fecha: atras(k), autor: 'Ana Lucía Mora' }));
  }

  Almacen.modulo({
    acciones,
    sembrar,
    alCargar(C) { asegurar(C.e); evaluar(C, C.hoy(), `${C.hoy()} ${C.ahora()}`); },
    despues(accion, C) {
      if (['cerrar_ingreso', 'revisar_excusa', 'guardar_lista', 'excusa', 'guardar_escalera', 'cerrar_caso'].includes(accion)) evaluar(C, C.hoy(), `${C.hoy()} ${C.ahora()}`);
    }
  });
  window.RutaDesercion = { NIVELES, TIPOS_SEG, SENALES, BITACORA_GRUPO, CIERRES };
})();
