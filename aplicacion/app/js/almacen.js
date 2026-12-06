/* Capa de datos de Asistencia Colyarima.
   Las pantallas siempre llaman Almacen.llamar(accion, datos) y reciben la misma
   respuesta, sin importar si los datos vienen del navegador (modo demo) o de la
   API en PHP con MySQL (modo servidor). */
(function () {
  'use strict';
  const CFG = window.COLYARIMA_CONFIG;
  const CLAVE_DEMO = 'colyarima_demo_v5';
  const CLAVE_PENDIENTES = 'colyarima_pendientes';
  const CLAVE_CACHE_EST = 'colyarima_estudiantes';

  // ---------- Utilidades ----------
  const pad = n => String(n).padStart(2, '0');
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const ahora = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fechaISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function nuevoUid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  function leer(clave, porDefecto) {
    try { const v = localStorage.getItem(clave); return v ? JSON.parse(v) : porDefecto; } catch (e) { return porDefecto; }
  }
  function guardar(clave, valor) { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* almacenamiento lleno o bloqueado */ } }
  class ErrorApp extends Error { constructor(m, codigo) { super(m); this.codigo = codigo || 400; } }

  // ======================================================================
  //  MODO DEMO: la misma lógica de la API, con datos guardados en el navegador
  // ======================================================================
  const D = window.DATOS_DEMO;
  // Copia original: la secretaría puede crear y editar estudiantes, y "Reiniciar datos" vuelve a esta.
  // Datos de matrícula y del personal que se guardan con la demostración (secretaría los puede cambiar).
  const CLAVES_DATOS = ['estudiantes', 'acudientes', 'relaciones', 'grupos', 'personal', 'docente_grupo', 'horario', 'directores'];
  const ORIGINAL = JSON.parse(JSON.stringify(Object.fromEntries(CLAVES_DATOS.map(k => [k, D[k]]))));
  let estado = null;
  // Módulos de la demostración (ruta de deserción, operación diaria, carnets). Cada uno registra sus acciones.
  const MODULOS = [];
  const accionesModulos = {};
  /** Deja que cada módulo agregue datos a un estudiante (permisos, hora límite, foto...). */
  function extender(x) { if (!x) return x; const ctx = contexto(estado); return MODULOS.reduce((acc, m) => (m.extenderEstudiante ? m.extenderEstudiante(acc, ctx) : acc), x); }
  /** Nombre de quien registra en portería (docente de turno o celador), si un módulo lo sabe. */
  function registrador(u) { const ctx = contexto(estado); for (const m of MODULOS) { const n = m.registrador && m.registrador(u, ctx); if (n) return n; } return u.nombre; }
  /** Herramientas que reciben los módulos: siempre apuntan al estado vigente. */
  function contexto(e) {
    return {
      e: e || estado, D, hoy, ahora, fechaISO, nuevoUid, ErrorApp, exigir, sesion: sesionDemo,
      bit: (u, a, det) => bit(u, a, det), avisar: (...a) => avisar(e || estado, ...a),
      grupo, est, conGrupo, activos, extender, sinControl: (f, s) => ((e || estado).jornadas || []).find(j => j.fecha === f && j.sede === s),
      diasHabilesEntre, URGENTES, registrador, nov: (...a) => nov(...a),
      antesNovedad: (u, d, id) => MODULOS.forEach(m => { if (m.antesNovedad) m.antesNovedad(u, d, id, contexto(e)); })
    };
  }

  // Días de clase hacia atrás según el calendario (sin fines de semana, festivos ni recesos).
  function diasDeClaseAtras(n, cal) {
    const dias = []; const d = new Date(); d.setHours(12); let tope = 400;
    while (dias.length < n && tope--) {
      d.setDate(d.getDate() - 1);
      const f = fechaISO(d); const info = window.Calendario ? Calendario.infoDia(f, cal) : { hayClase: d.getDay() >= 1 && d.getDay() <= 5 };
      // Fuera de los periodos (vacaciones) se aceptan días hábiles no festivos para que la demo siempre tenga historia.
      if (info.hayClase || (info.motivo === 'Fuera de los periodos académicos')) dias.push(f);
    }
    return dias.reverse();
  }

  // Escenarios de la demostración: días de ausencia contados hacia atrás (1 = ayer).
  const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // El día de lluvia (4 días atrás, sede A) no cuenta como falta, por eso los rangos lo incluyen.
  const AUSENCIAS = {
    10: rango(1, 5),                       // Kevin: 4 seguidas → aviso al acudiente
    8: rango(1, 7),                        // Andrés: 6 seguidas → caso del director de grupo
    13: [2, 5, 6, 9, 11, 13, 15, 18],      // Paula: 8 en el periodo → caso del director de grupo
    16: rango(1, 12),                      // Brayan: 11 seguidas → orientación
    24: rango(1, 17)                       // Óscar Iván: 16 seguidas → coordinación y remisión
  };
  const NO_ENTRAN_HOY = [8, 10, 11, 12, 13, 15, 16, 22, 24];

  function sembrar() {
    // Semilla fija para que la demostración se vea igual en cualquier equipo.
    let s = 2026; const azar = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const anio = new Date().getFullYear();
    const e = { version: 6, fecha: hoy(), ingresos: [], novedades: [], excusas: [], avisos: [], asistencia: [], bitacora: [], cierres: [], jornadas: [], seq: 1 };
    e.calendario = window.Calendario ? Calendario.calendarioEjemplo(anio) : { periodos: [], dias_sin_clase: [] };
    const dias = diasDeClaseAtras(20, e.calendario);
    e.inicio = dias[0];
    dias.forEach((f, i) => {
      const atras = dias.length - i;
      // Un día de lluvia en la sede A: no hubo control en portería.
      const lluvia = atras === 4;
      if (lluvia) e.jornadas.push({ fecha: f, sede: 'A', motivo: 'lluvia', observacion: 'Aguacero desde las 6:15 a. m.', registrado_por: 'Portería Sede A', hora: '06:20' });
      e.cierres.push(f);
      D.estudiantes.forEach(est => {
        if (lluvia && grupo(est.grupo_id).sede === 'A') return;
        const ausente = AUSENCIAS[est.id] ? AUSENCIAS[est.id].includes(atras) : (azar() < 0.03 && est.id !== 12 && est.id !== 15);
        if (!ausente) {
          const min = 30 + Math.floor(azar() * 29);
          e.ingresos.push({ uid: nuevoUid(), estudiante_id: est.id, fecha: f, hora: `06:${pad(min)}`, medio: 'carnet', registrado_por: 1 });
        } else {
          avisar(e, est.id, 'inasistencia', 'No se registró su ingreso al colegio. Puede enviar la excusa desde la aplicación.', null, f + ' 07:40');
        }
      });
      if (atras <= 3) {
        e.novedades.push(nov(e, 12, f, '07:09', 'tarde', null, null, 'anotacion'));
        e.novedades.push(nov(e, 15, f, '06:55', 'uniforme', atras === 2 ? 'medias' : 'correa', null, 'anotacion'));
      }
      if (atras === 2) e.novedades.push(nov(e, 7, f, '06:57', 'sin_carnet', null, null, 'anotacion'));
      if (atras === 1) e.novedades.push(nov(e, 28, f, '07:12', 'tarde', null, null, 'anotacion'));
      if (atras === 5) { const n = nov(e, 3, f, '06:58', 'sin_carnet', null, null, 'anotacion'); n.enterado_en = f + ' 18:20'; e.novedades.push(n); }
    });
    // Hoy: parte de los estudiantes de la sede A ya ingresó.
    const sedeA = D.estudiantes.filter(x => grupo(x.grupo_id).sede === 'A' && !NO_ENTRAN_HOY.includes(x.id));
    sedeA.slice(0, 15).forEach((est, i) => e.ingresos.push({ uid: nuevoUid(), estudiante_id: est.id, fecha: hoy(), hora: `06:${pad(31 + i * 2)}`, medio: 'carnet', registrado_por: 1 }));
    const ayer = dias[dias.length - 1];
    // Isabella faltó ayer y la madre envió la excusa.
    e.ingresos = e.ingresos.filter(i => !(i.estudiante_id === 9 && i.fecha === ayer));
    avisar(e, 9, 'inasistencia', 'No se registró su ingreso al colegio. Puede enviar la excusa desde la aplicación.', null, ayer + ' 07:40');
    e.excusas.push({ id: e.seq++, estudiante_id: 9, desde: ayer, hasta: ayer, motivo: 'cita_medica', descripcion: 'Tenía cita de control con el médico en San Vicente.', soporte: 'orden-medica.jpg', estado: 'pendiente', comentario: null, enviada_en: ayer + ' 19:05' });
    e.novedades.filter(n => n.fecha >= dias[dias.length - 3]).forEach(n => avisar(e, n.estudiante_id, 'anotacion', 'Anotación de convivencia registrada en portería.', n.id, n.fecha + ' ' + n.hora));
    e.dias_semilla = dias;
    // Las familias sin caso ya leyeron los avisos de días anteriores; las de los casos de ejemplo no.
    e.avisos.forEach(a => { if (!AUSENCIAS[a.estudiante_id] && a.estudiante_id !== 9 && a.creado_en.slice(0, 10) < dias[dias.length - 2]) a.leido_en = a.creado_en.slice(0, 10) + ' 19:30'; });
    // Los módulos agregan su parte de la historia (seguimientos, horarios, turnos...).
    MODULOS.forEach(m => { if (m.sembrar) m.sembrar(e, contexto(e)); });
    return e;
  }

  function nov(e, est, fecha, hora, tipo, detalle, obs, estadoNov) {
    return { id: e.seq++, uid: nuevoUid(), estudiante_id: est, fecha, hora, tipo, detalle, observacion: obs, estado: estadoNov || 'registrada', motivo_decision: null, enterado_en: null, descargos: null };
  }
  // Urgentes: llegan al momento. Los demás van al resumen silencioso del final de la jornada.
  const URGENTES = ['inasistencia', 'recordatorio', 'citacion', 'ruta', 'salida'];
  function avisar(e, estId, tipo, texto, ref, cuando, extra) {
    D.relaciones.filter(r => r.estudiante_id === estId).forEach(r => {
      e.avisos.push({ id: e.seq++, usuario_id: r.acudiente_id, estudiante_id: estId, tipo, prioridad: URGENTES.includes(tipo) ? 'urgente' : 'silencioso', texto, referencia_id: ref || null, creado_en: cuando || `${hoy()} ${ahora()}`, leido_en: null, ...(extra || {}) });
    });
  }
  function cargarDemo() {
    if (estado) return estado;
    estado = leer(CLAVE_DEMO, null);
    // La demostración se renueva cada día para que las fechas de los ejemplos sigan vigentes.
    if (!estado || estado.version !== 6 || estado.fecha !== hoy()) {
      Object.assign(D, JSON.parse(JSON.stringify(ORIGINAL)));
      estado = sembrar();
      estado.datos = JSON.parse(JSON.stringify(ORIGINAL));
      estado.datos.estudiantes = D.estudiantes;
      estado.datos.estudiantes.forEach(x => { x.estado = 'activo'; });
      guardar(CLAVE_DEMO, estado);
    }
    // Los datos de matrícula viven en el estado guardado, para que los cambios de secretaría persistan.
    CLAVES_DATOS.forEach(k => { if (estado.datos[k] === undefined) estado.datos[k] = JSON.parse(JSON.stringify(ORIGINAL[k])); D[k] = estado.datos[k]; });
    MODULOS.forEach(m => { if (m.alCargar) m.alCargar(contexto(estado)); });
    return estado;
  }
  const persistir = () => guardar(CLAVE_DEMO, estado);
  const grupo = id => D.grupos.find(g => g.id === id);
  const sinControl = (fecha, sede) => (estado.jornadas || []).find(j => j.fecha === fecha && j.sede === sede);
  const activos = () => D.estudiantes.filter(x => (x.estado || 'activo') === 'activo');
  const est = id => D.estudiantes.find(x => x.id === id);
  // Datos del estudiante con su grupo. Se omite su "estado" (activo/retirado) para que no pise
  // el estado de una novedad o una excusa cuando se combinan.
  const conGrupo = ({ estado: _e, ...x }) => ({ ...x, grupo: grupo(x.grupo_id).nombre, sede: grupo(x.grupo_id).sede });
  function sesionDemo() { try { return JSON.parse(sessionStorage.getItem('colyarima_sesion')); } catch (e) { return null; } }
  function exigir(...roles) {
    const u = sesionDemo();
    if (!u) throw new ErrorApp('Debe iniciar sesión.', 401);
    if (roles.length && !roles.includes(u.rol)) throw new ErrorApp('Su rol no tiene permiso para esta acción.', 403);
    return u;
  }
  function bit(u, accion, detalle) { estado.bitacora.unshift({ usuario: u ? u.nombre : '—', accion, detalle: detalle || '', creado_en: `${hoy()} ${ahora()}` }); estado.bitacora = estado.bitacora.slice(0, 200); }


  // Días hábiles entre dos fechas (sin contar la primera), saltando festivos.
  function diasHabilesEntre(desde, hasta) {
    const d = new Date(desde + 'T12:00'); const h = new Date(hasta + 'T12:00'); let n = 0;
    const fest = new Set(window.Calendario ? [d.getFullYear(), h.getFullYear()].flatMap(y => Calendario.festivos(y).map(x => x.fecha)) : []);
    while (d < h) { d.setDate(d.getDate() + 1); if (d.getDay() >= 1 && d.getDay() <= 5 && !fest.has(fechaISO(d))) n++; }
    return n;
  }







  function llamarDemo(accion, datos) {
    cargarDemo();
    // Las acciones viven en los módulos de js/demo/ (una oficina por archivo). El núcleo solo las reparte.
    const f = accionesModulos[accion];
    if (!f) return Promise.reject(new ErrorApp('Acción desconocida.', 404));
    try {
      const ctx = contexto(estado);
      const r = f(datos || {}, ctx);
      // Los módulos pueden reaccionar después de una acción (por ejemplo, revisar la ruta de deserción).
      MODULOS.forEach(m => { if (m.despues) m.despues(accion, ctx); });
      persistir();
      return Promise.resolve({ ok: true, ...r });
    } catch (e) { return Promise.reject(e); }
  }

  // ======================================================================
  //  MODO SERVIDOR: API en PHP con MySQL y cola para trabajar sin conexión
  // ======================================================================
  const ACCIONES_SIN_CONEXION = ['ingreso', 'novedad'];

  async function llamarServidor(accion, datos, opciones) {
    const metodo = opciones && opciones.metodo ? opciones.metodo : (datos && Object.keys(datos).length ? 'POST' : 'GET');
    let url = `${CFG.api}?accion=${encodeURIComponent(accion)}`;
    const init = { method: metodo, credentials: 'same-origin', headers: {} };
    if (metodo === 'GET' && datos) url += '&' + new URLSearchParams(datos).toString();
    else if (datos instanceof FormData) init.body = datos;
    else if (datos) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(datos); }

    let resp;
    try {
      resp = await fetch(url, init);
    } catch (e) {
      // Sin conexión: portería sigue trabajando y el registro queda en cola.
      if (ACCIONES_SIN_CONEXION.includes(accion)) {
        encolar(accion, datos);
        return { ok: true, sinConexion: true, resultados: [{ uid: datos.uid, ok: true, nuevo: true }] };
      }
      if (accion === 'estudiantes') return { ok: true, estudiantes: leer(CLAVE_CACHE_EST, []), desdeCache: true };
      throw new ErrorApp('No hay conexión con el servidor. Intente de nuevo en un momento.', 0);
    }
    const json = await resp.json().catch(() => ({ ok: false, error: 'Respuesta no válida del servidor.' }));
    if (!json.ok) throw new ErrorApp(json.error || 'Error del servidor.', resp.status);
    if (accion === 'estudiantes') guardar(CLAVE_CACHE_EST, json.estudiantes);
    return json;
  }

  function encolar(accion, datos) {
    const cola = leer(CLAVE_PENDIENTES, []);
    cola.push({ tipo: accion, datos });
    guardar(CLAVE_PENDIENTES, cola);
    document.dispatchEvent(new CustomEvent('colyarima:pendientes', { detail: cola.length }));
  }

  let sincronizando = false;
  async function sincronizar() {
    const cola = leer(CLAVE_PENDIENTES, []);
    if (!cola.length || sincronizando || !navigator.onLine) return 0;
    sincronizando = true;
    try {
      const r = await llamarServidor('sincronizar', { operaciones: cola });
      // Se quitan los que el servidor aceptó; los rechazados se informan y no se reintentan.
      const enviados = new Set(r.resultados.map(x => x.uid));
      const restantes = leer(CLAVE_PENDIENTES, []).filter(op => !enviados.has(op.datos.uid));
      guardar(CLAVE_PENDIENTES, restantes);
      document.dispatchEvent(new CustomEvent('colyarima:pendientes', { detail: restantes.length }));
      const fallidos = r.resultados.filter(x => !x.ok);
      if (fallidos.length) document.dispatchEvent(new CustomEvent('colyarima:rechazados', { detail: fallidos }));
      return cola.length;
    } catch (e) { return 0; } finally { sincronizando = false; }
  }

  if (CFG.modo === 'servidor') {
    window.addEventListener('online', sincronizar);
    setInterval(sincronizar, (CFG.sincronizarCadaSegundos || 30) * 1000);
    document.addEventListener('DOMContentLoaded', sincronizar);
  }

  // ---------- Interfaz pública ----------
  window.Almacen = {
    modo: CFG.modo,
    llamar(accion, datos, opciones) {
      return CFG.modo === 'servidor' ? llamarServidor(accion, datos, opciones) : llamarDemo(accion, datos);
    },
    pendientes: () => leer(CLAVE_PENDIENTES, []).length,
    sincronizar,
    reiniciarDemo() { localStorage.removeItem(CLAVE_DEMO); estado = null; cargarDemo(); persistir(); },
    /** Registra un módulo de la demostración: { acciones, sembrar(e, ctx), alCargar(ctx) }. */
    modulo(m) { MODULOS.push(m); Object.assign(accionesModulos, m.acciones || {}); },
    nuevoUid, hoy, ahora,
    datosDemo: D
  };
})();
