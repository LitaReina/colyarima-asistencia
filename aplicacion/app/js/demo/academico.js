/* Módulo de la demostración: docentes, carga académica y horarios.
   Secretaría crea docentes, genera su código de activación, asigna la carga y los directores, y arma el horario de cada grupo sin cruces.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra } = window.DemoBase;

  const acciones = {
    // ===== Docentes, carga académica y horarios =====
    docentes_admin(d, C) {
      C.exigir('secretaria', 'coordinacion'); asegurar(C.e);
      return {
        docentes: docentes(C).map(p => ({
          ...p, carga: C.D.docente_grupo.filter(x => x.docente_id === p.id).map(x => ({ ...x, grupo: C.grupo(x.grupo_id).nombre })),
          horas: C.D.docente_grupo.filter(x => x.docente_id === p.id).reduce((s, x) => s + (x.intensidad || 0), 0),
          director_de: Object.entries(C.D.directores).filter(([, v]) => Number(v) === p.id).map(([g]) => C.grupo(Number(g)).nombre),
          acceso: (C.e.codigos.find(c => c.docente_id === p.id) || {}).estado || (p.activado === false ? 'sin_activar' : 'activo')
        })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        grupos: C.D.grupos, sedes: C.D.sedes, directores: C.D.directores
      };
    },
    guardar_docente(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const nombre = txt(d.nombre), documento = txt(d.documento);
      if (!nombre) throw new C.ErrorApp('Escriba el nombre del docente.');
      if (!/^\d{5,12}$/.test(documento)) throw new C.ErrorApp('El documento debe tener solo números.');
      let p = d.id ? persona(C, d.id) : null;
      const otro = C.D.personal.find(x => x.documento === documento && (!p || x.id !== p.id));
      if (otro) throw new C.ErrorApp(`Ese documento ya es de ${otro.nombre}.`);
      const nuevo = !p;
      if (nuevo) {
        const base = 'doc.' + nombre.split(' ').slice(-1)[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        let usuario = base, i = 2; while (C.D.personal.some(x => x.usuario === usuario)) usuario = base + i++;
        p = { id: Math.max(...C.D.personal.map(x => x.id)) + 1, usuario, rol: 'docente', activado: false }; C.D.personal.push(p);
      }
      Object.assign(p, { nombre, documento, sede_id: d.sede_id || 'A', correo: txt(d.correo) || null });
      C.bit(u, nuevo ? 'docente_creado' : 'docente_editado', nombre);
      return { id: p.id, nuevo };
    },
    /** Código de 6 dígitos para que el docente active su cuenta con su cédula. Se muestra una sola vez. */
    generar_codigo(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const p = persona(C, d.id); if (!p || p.rol !== 'docente') throw new C.ErrorApp('Docente no encontrado.', 404);
      const codigo = String(100000 + Math.floor(Math.random() * 900000));
      C.e.codigos = C.e.codigos.filter(c => c.docente_id !== p.id);
      C.e.codigos.push({ docente_id: p.id, codigo, estado: 'codigo_pendiente', creado_en: `${C.hoy()} ${C.ahora()}`, vence: mas(C.hoy(), 8) });
      C.bit(u, 'codigo_activacion', p.nombre);
      return { codigo, vence: mas(C.hoy(), 8), usuario: p.usuario };
    },
    guardar_carga(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const p = persona(C, d.docente_id); const g = C.grupo(Number(d.grupo_id)); const asig = txt(d.asignatura);
      if (!p || !g || !asig) throw new C.ErrorApp('Elija docente, grupo y asignatura.');
      const horas = Number(d.intensidad); if (!Number.isInteger(horas) || horas < 1 || horas > 12) throw new C.ErrorApp('La intensidad debe estar entre 1 y 12 horas semanales.');
      const existe = C.D.docente_grupo.find(x => x.grupo_id === g.id && x.asignatura.toLowerCase() === asig.toLowerCase());
      if (existe && existe.docente_id !== p.id) throw new C.ErrorApp(`${asig} de ${g.nombre} ya está asignada a ${persona(C, existe.docente_id).nombre}. Quítela primero.`);
      if (existe) existe.intensidad = horas; else C.D.docente_grupo.push({ docente_id: p.id, grupo_id: g.id, asignatura: asig, intensidad: horas });
      C.bit(u, 'carga', `${p.nombre}: ${asig} ${g.nombre} (${horas} h)`);
      return {};
    },
    borrar_carga(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const g = Number(d.grupo_id), asig = txt(d.asignatura);
      C.D.docente_grupo.splice(0, C.D.docente_grupo.length, ...C.D.docente_grupo.filter(x => !(x.grupo_id === g && x.asignatura === asig)));
      C.D.horario.splice(0, C.D.horario.length, ...C.D.horario.filter(h => !(h.grupo_id === g && h.asignatura === asig)));
      C.bit(u, 'borra_carga', `${asig} ${C.grupo(g).nombre}`);
      return {};
    },
    asignar_director(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const g = C.grupo(Number(d.grupo_id)); if (!g) throw new C.ErrorApp('Grupo no encontrado.', 404);
      if (d.docente_id) { const p = persona(C, d.docente_id); if (!p) throw new C.ErrorApp('Docente no encontrado.'); C.D.directores[String(g.id)] = p.id; }
      else delete C.D.directores[String(g.id)];
      C.bit(u, 'director_grupo', `${g.nombre}: ${d.docente_id ? persona(C, d.docente_id).nombre : 'sin director'}`);
      return {};
    },
    horario_grupo(d, C) {
      C.exigir('secretaria', 'coordinacion', 'docente'); asegurar(C.e);
      const g = C.grupo(Number(d.grupo_id)); if (!g) throw new C.ErrorApp('Grupo no encontrado.', 404);
      const b = Calendario.bloquesDe(g.nombre, true);
      return {
        grupo: g, bloques: b.bloques, descanso: b.descanso, nivel: Calendario.NOMBRE_NIVEL[Calendario.nivel(g.nombre)],
        celdas: C.D.horario.filter(h => h.grupo_id === g.id).map(h => ({ ...h, docente: (persona(C, h.docente_id) || {}).nombre })),
        carga: C.D.docente_grupo.filter(x => x.grupo_id === g.id).map(x => ({ ...x, docente: persona(C, x.docente_id).nombre, asignadas: C.D.horario.filter(h => h.grupo_id === g.id && h.asignatura === x.asignatura).length }))
      };
    },
    guardar_horario(d, C) {
      const u = C.exigir('secretaria'); asegurar(C.e);
      const g = C.grupo(Number(d.grupo_id)); if (!g) throw new C.ErrorApp('Grupo no encontrado.', 404);
      const celdas = (d.celdas || []).filter(c => c.asignatura);
      const nuevas = celdas.map(c => {
        const carga = C.D.docente_grupo.find(x => x.grupo_id === g.id && x.asignatura === c.asignatura);
        if (!carga) throw new C.ErrorApp(`${c.asignatura} no está en la carga académica de ${g.nombre}.`);
        return { grupo_id: g.id, dia: Number(c.dia), bloque: Number(c.bloque), asignatura: c.asignatura, docente_id: carga.docente_id };
      });
      // Cruces: el mismo docente no puede estar en dos grupos a la misma hora.
      const cruces = [];
      nuevas.forEach(n => {
        const otro = C.D.horario.find(h => h.grupo_id !== g.id && h.docente_id === n.docente_id && h.dia === n.dia && h.bloque === n.bloque);
        if (otro) cruces.push(`${persona(C, n.docente_id).nombre}: ${DIAS[n.dia]} hora ${n.bloque} ya está en ${C.grupo(otro.grupo_id).nombre}`);
      });
      if (cruces.length) throw new C.ErrorApp('Hay cruces de horario. ' + cruces.slice(0, 3).join('; ') + (cruces.length > 3 ? ` y ${cruces.length - 3} más.` : '.'));
      C.D.horario.splice(0, C.D.horario.length, ...C.D.horario.filter(h => h.grupo_id !== g.id), ...nuevas);
      C.bit(u, 'horario', `${g.nombre}: ${nuevas.length} horas`);
      return { horas: nuevas.length };
    },
    /** Clase en curso del docente según el horario (para abrir la lista correcta). */
    clase_actual(d, C) {
      const u = C.exigir('docente'); asegurar(C.e); const f = C.hoy(); const dn = Calendario.diaSemana(f); const h = C.ahora();
      const mias = C.D.horario.filter(x => x.docente_id === u.id && x.dia === dn);
      const enCurso = mias.find(x => { const g = C.grupo(x.grupo_id); return horaBloque(C, g, x.bloque, f) <= h && h < finBloque(C, g, x.bloque, f); });
      return {
        actual: enCurso ? { grupo_id: enCurso.grupo_id, asignatura: enCurso.asignatura, bloque: enCurso.bloque } : null,
        hoy: mias.sort((a, b) => a.bloque - b.bloque).map(x => ({ ...x, grupo: C.grupo(x.grupo_id).nombre, inicio: horaBloque(C, C.grupo(x.grupo_id), x.bloque, f) })),
        cambios: C.e.novedades_horario.filter(n => n.fecha === f && !n.anulada && mias.some(m => m.grupo_id === n.grupo_id)).map(n => vistaCambio(C, n))
      };
    }
  };


  Almacen.modulo({
    acciones

  });
})();
