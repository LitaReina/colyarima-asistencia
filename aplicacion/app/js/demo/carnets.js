/* Módulo de la demostración: fotos y carnets.
   Fotos de los estudiantes, diseño del carnet de cada año (fondo y campos que se acomodan),
   código de barras con el usuario de Integra, y control de entregas y duplicados.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { txt, anioActivo } = window.DemoBase;
  const MOTIVOS_DUPLICADO = { perdida: 'Pérdida', dano: 'Daño', robo: 'Robo', cambio_datos: 'Cambio de datos', otro: 'Otro' };
  // Campos que se pueden poner en el carnet. Posición y tamaño en porcentaje de la tarjeta.
  const CAMPOS = { foto: 'Foto', nombres: 'Nombres', apellidos: 'Apellidos', documento: 'Documento', grupo: 'Grado', sede: 'Sede', anio: 'Año', codigo_barras: 'Código de barras (usuario Integra)', codigo: 'Usuario Integra en texto', institucion: 'Nombre del colegio' };

  function disenoInicial(anio) {
    return {
      anio, orientacion: 'vertical', fondo_frente: null, fondo_reverso: null, color_fondo: '#0b5fa5',
      campos: [
        { clave: 'institucion', x: 5, y: 3, w: 90, h: 7, tamano: 5.2, color: '#ffffff', negrita: true, alinear: 'center' },
        { clave: 'foto', x: 27, y: 14, w: 46, h: 36 },
        { clave: 'nombres', x: 5, y: 53, w: 90, h: 6, tamano: 5.4, color: '#0b2540', negrita: true, alinear: 'center' },
        { clave: 'apellidos', x: 5, y: 59, w: 90, h: 6, tamano: 5, color: '#0b2540', negrita: false, alinear: 'center' },
        { clave: 'grupo', x: 5, y: 66, w: 44, h: 5, tamano: 4.4, color: '#0b5fa5', negrita: true, alinear: 'center' },
        { clave: 'anio', x: 51, y: 66, w: 44, h: 5, tamano: 4.4, color: '#0b5fa5', negrita: true, alinear: 'center' },
        { clave: 'documento', x: 5, y: 72, w: 90, h: 4.5, tamano: 3.8, color: '#333333', negrita: false, alinear: 'center' },
        { clave: 'codigo_barras', x: 12, y: 79, w: 76, h: 15 }
      ]
    };
  }

  function asegurar(e) {
    e.fotos = e.fotos || {};
    e.carnet_entregas = e.carnet_entregas || [];
    if (!e.carnet_diseno) e.carnet_diseno = disenoInicial(anioActivo(e));
  }

  const acciones = {
    fotos_estado(d, C) {
      C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      return { estudiantes: C.activos().map(C.conGrupo).map(x => ({ id: x.id, nombres: x.nombres, apellidos: x.apellidos, grupo: x.grupo, grupo_id: x.grupo_id, sede: x.sede, codigo: x.codigo, foto: C.e.fotos[x.id] || null })).sort((a, b) => a.grupo.localeCompare(b.grupo, 'es', { numeric: true }) || a.apellidos.localeCompare(b.apellidos, 'es')) };
    },
    subir_foto(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      if (!/^data:image\/jpeg;base64,/.test(String(d.data || ''))) throw new C.ErrorApp('La foto debe ser una imagen.');
      if (d.data.length > 120000) throw new C.ErrorApp('La foto es muy pesada. La aplicación la reduce sola; intente de nuevo.');
      C.e.fotos[x.id] = d.data; C.bit(u, 'foto', `${x.nombres} ${x.apellidos}`);
      return {};
    },
    /** Carga varias fotos: el nombre de cada archivo es el usuario de Integra del estudiante. */
    subir_fotos_lote(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const ok = [], sin = [];
      (d.fotos || []).forEach(f => {
        const codigo = txt(f.nombre).replace(/\.[^.]+$/, '');
        const x = C.D.estudiantes.find(y => y.codigo === codigo);
        if (!x || !/^data:image\/jpeg;base64,/.test(String(f.data || '')) || f.data.length > 120000) { sin.push(f.nombre); return; }
        C.e.fotos[x.id] = f.data; ok.push(`${x.nombres} ${x.apellidos}`);
      });
      C.bit(u, 'fotos_lote', `${ok.length} fotos`);
      return { cargadas: ok.length, sin_estudiante: sin };
    },
    quitar_foto(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      delete C.e.fotos[Number(d.estudiante_id)]; C.bit(u, 'quita_foto', String(d.estudiante_id));
      return {};
    },
    carnet_diseno(d, C) {
      C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      return { diseno: C.e.carnet_diseno, campos: CAMPOS, institucion: C.D.institucion.nombre, anio: anioActivo(C.e) };
    },
    guardar_diseno(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const dd = d.diseno || {};
      if (!['vertical', 'horizontal'].includes(dd.orientacion)) throw new C.ErrorApp('Elija la orientación del carnet.');
      const num = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
      const campos = (dd.campos || []).filter(c => CAMPOS[c.clave]).map(c => ({
        clave: c.clave, x: num(c.x, 0, 100), y: num(c.y, 0, 100), w: num(c.w, 2, 100), h: num(c.h, 2, 100),
        tamano: c.tamano ? num(c.tamano, 1, 20) : undefined, color: /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#000000', negrita: !!c.negrita, alinear: ['left', 'center', 'right'].includes(c.alinear) ? c.alinear : 'center'
      }));
      ['fondo_frente', 'fondo_reverso'].forEach(k => { if (dd[k] && dd[k].length > 900000) throw new C.ErrorApp('La imagen de fondo es muy pesada para la demostración. Use una más liviana.'); });
      C.e.carnet_diseno = { anio: anioActivo(C.e), orientacion: dd.orientacion, fondo_frente: dd.fondo_frente || null, fondo_reverso: dd.fondo_reverso || null, color_fondo: /^#[0-9a-f]{6}$/i.test(dd.color_fondo || '') ? dd.color_fondo : '#0b5fa5', campos };
      C.bit(u, 'diseno_carnet', `${dd.orientacion}, ${campos.length} campos`);
      return {};
    },
    diseno_por_defecto(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      C.e.carnet_diseno = disenoInicial(anioActivo(C.e)); C.bit(u, 'diseno_carnet', 'por defecto');
      return { diseno: C.e.carnet_diseno };
    },
    /** Datos para generar los carnets de un grupo o de unos estudiantes. */
    carnets_datos(d, C) {
      C.exigir('secretaria'); asegurar(C.e);
      let lista = C.activos();
      if (d.grupo_id) lista = lista.filter(x => x.grupo_id === Number(d.grupo_id));
      if (d.ids) lista = lista.filter(x => d.ids.map(Number).includes(x.id));
      return {
        diseno: C.e.carnet_diseno, institucion: C.D.institucion.nombre, anio: anioActivo(C.e),
        estudiantes: lista.map(C.conGrupo).sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es')).map(x => ({ id: x.id, nombres: x.nombres, apellidos: x.apellidos, documento: x.documento, grupo: x.grupo, sede: x.sede, codigo: x.codigo, foto: C.e.fotos[x.id] || null, entregas: C.e.carnet_entregas.filter(y => y.estudiante_id === x.id).length }))
      };
    },
    registrar_entrega(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const ids = (d.ids || []).map(Number).filter(id => C.est(id));
      if (!ids.length) throw new C.ErrorApp('No hay estudiantes para registrar.');
      const anio = anioActivo(C.e);
      ids.forEach(id => { if (!C.e.carnet_entregas.some(y => y.estudiante_id === id && y.anio === anio && y.tipo === 'original')) C.e.carnet_entregas.push({ id: C.e.seq++, estudiante_id: id, anio, tipo: 'original', fecha: C.hoy(), por: u.nombre }); });
      C.bit(u, 'carnets_entregados', `${ids.length}`);
      return { registrados: ids.length };
    },
    registrar_duplicado(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Elija el estudiante.');
      if (!MOTIVOS_DUPLICADO[d.motivo]) throw new C.ErrorApp('Elija el motivo del duplicado.');
      const anio = anioActivo(C.e);
      const n = C.e.carnet_entregas.filter(y => y.estudiante_id === x.id && y.anio === anio && y.tipo === 'duplicado').length + 1;
      C.e.carnet_entregas.push({ id: C.e.seq++, estudiante_id: x.id, anio, tipo: 'duplicado', numero: n, motivo: d.motivo, observacion: txt(d.observacion) || null, fecha: C.hoy(), por: u.nombre });
      C.avisar(x.id, 'general', `Secretaría expidió el duplicado n.° ${n} del carnet de ${x.nombres} (${MOTIVOS_DUPLICADO[d.motivo].toLowerCase()}). El carnet anterior sigue con el mismo código.`);
      C.bit(u, 'duplicado_carnet', `${x.nombres} ${x.apellidos} n.° ${n}`);
      return { numero: n };
    },
    entregas(d, C) {
      C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      const anio = anioActivo(C.e);
      const del = C.e.carnet_entregas.filter(y => y.anio === anio);
      const dup = {}; del.filter(y => y.tipo === 'duplicado').forEach(y => { dup[y.estudiante_id] = (dup[y.estudiante_id] || 0) + 1; });
      return {
        anio, motivos: MOTIVOS_DUPLICADO,
        entregados: new Set(del.filter(y => y.tipo === 'original').map(y => y.estudiante_id)).size, total: C.activos().length,
        historial: del.slice().reverse().map(y => ({ ...y, estudiante: C.conGrupo(C.est(y.estudiante_id)), motivo_nombre: y.motivo ? MOTIVOS_DUPLICADO[y.motivo] : null })),
        mas_duplicados: Object.entries(dup).map(([id, n]) => ({ estudiante: C.conGrupo(C.est(Number(id))), duplicados: n })).sort((a, b) => b.duplicados - a.duplicados)
      };
    }
  };

  // Fotos de ejemplo: siluetas dibujadas (no son personas reales).
  function silueta(id) {
    const fondos = ['#cfe3f6', '#f6e3c7', '#d8efdf', '#ecdcf2', '#f4d7d3', '#dde3ea'];
    const piel = ['#c68d63', '#e0ac85', '#8d5a3b', '#f1c7a1', '#a8714d'][id % 5];
    const pelo = ['#2b1d14', '#4a3020', '#121212', '#6b4a2b'][id % 4];
    const ropa = '#0b5fa5';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300" viewBox="0 0 240 300"><rect width="240" height="300" fill="${fondos[id % fondos.length]}"/><path d="M30 300c0-62 40-96 90-96s90 34 90 96z" fill="${ropa}"/><path d="M98 200h44v26c0 10-44 10-44 0z" fill="${piel}"/><ellipse cx="120" cy="140" rx="46" ry="56" fill="${piel}"/><path d="M72 132c0-44 22-66 50-66s48 22 46 64c-8-22-28-34-52-34-20 0-36 12-44 36z" fill="${pelo}"/><circle cx="102" cy="146" r="4.5" fill="#2a1a10"/><circle cx="138" cy="146" r="4.5" fill="#2a1a10"/><path d="M106 172c9 7 19 7 28 0" stroke="#6b3a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function sembrar(e, C) {
    asegurar(e);
    // Ilustraciones en lugar de fotos para casi todos; quedan algunos sin foto para mostrar el pendiente.
    C.D.estudiantes.forEach(x => { if (x.id % 7 !== 0) e.fotos[x.id] = silueta(x.id); });
    const anio = anioActivo(e);
    C.D.estudiantes.filter(x => x.id % 7 !== 0).forEach(x => e.carnet_entregas.push({ id: e.seq++, estudiante_id: x.id, anio, tipo: 'original', fecha: `${anio}-02-16`, por: 'Secretaría académica' }));
    [[12, 'perdida', '2026-04-20'], [12, 'perdida', '2026-08-11'], [15, 'dano', '2026-06-02'], [12, 'robo', '2026-10-27']]
      .forEach(([id, motivo, fecha], i) => e.carnet_entregas.push({ id: e.seq++, estudiante_id: id, anio, tipo: 'duplicado', numero: e.carnet_entregas.filter(y => y.estudiante_id === id && y.tipo === 'duplicado').length + 1, motivo, fecha: fecha.replace('2026', String(anio)), por: 'Secretaría académica' }));
  }

  Almacen.modulo({
    acciones,
    sembrar,
    extenderEstudiante(x, C) { asegurar(C.e); return { ...x, foto: C.e.fotos[x.id] || null }; }
  });
  window.Carnets = { CAMPOS, MOTIVOS_DUPLICADO };
})();
