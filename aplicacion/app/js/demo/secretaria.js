/* Módulo de la demostración: secretaría académica.
   Grupos, estudiantes, acudientes, estado de matrícula y carga masiva desde Excel.
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';
  /** Crea o actualiza un estudiante y su acudiente principal. Con porCodigo, busca por el código del carnet. */
  function guardarEstudiante(C, d, porCodigo) {
    const txt = v => String(v ?? '').trim();
    const codigo = txt(d.codigo), nombres = txt(d.nombres), apellidos = txt(d.apellidos);
    if (!codigo || !/^\d{3,12}$/.test(codigo)) throw new C.ErrorApp('El código del carnet debe tener solo números.');
    if (!nombres || !apellidos) throw new C.ErrorApp('Faltan nombres o apellidos.');
    // Grupo: por id, o por sede y grado (se crea si no existe y la sede es válida).
    let g = d.grupo_id ? C.D.grupos.find(x => x.id === Number(d.grupo_id)) : null;
    if (!g) {
      const sede = txt(d.sede).toUpperCase().replace(/^SEDE\s+/, '').charAt(0);
      const grado = txt(d.grado).replace(/\s+/g, '').replace(/º/g, '°');
      if (!C.D.sedes.some(s => s.id === sede)) throw new C.ErrorApp(`La sede "${txt(d.sede)}" no existe.`);
      if (!grado) throw new C.ErrorApp('Falta el grado.');
      g = C.D.grupos.find(x => x.sede === sede && x.nombre === grado);
      if (!g) { g = { id: Math.max(...C.D.grupos.map(x => x.id)) + 1, sede, nombre: grado }; C.D.grupos.push(g); }
    }
    let x = porCodigo ? C.D.estudiantes.find(e => e.codigo === codigo) : (d.id ? C.D.estudiantes.find(e => e.id === Number(d.id)) : null);
    const otro = C.D.estudiantes.find(e => e.codigo === codigo && (!x || e.id !== x.id));
    if (otro) throw new C.ErrorApp(`El código ${codigo} ya es de ${otro.nombres} ${otro.apellidos}.`);
    const nuevo = !x;
    if (nuevo) { x = { id: Math.max(...C.D.estudiantes.map(e => e.id)) + 1, estado: 'activo' }; C.D.estudiantes.push(x); }
    Object.assign(x, { codigo, documento: txt(d.documento), nombres, apellidos, grupo_id: g.id });
    // Contexto para la ruta de deserción (solo se cambia si viene en los datos).
    if (d.fecha_nacimiento !== undefined) x.fecha_nacimiento = txt(d.fecha_nacimiento) || null;
    if (d.vereda !== undefined) x.vereda = txt(d.vereda) || null;
    if (d.transporte !== undefined) x.transporte = txt(d.transporte) || null;
    if (d.repitente !== undefined) x.repitente = d.repitente === true || d.repitente === 'si' || d.repitente === 'SI';
    if (d.verificado === true) { const s = C.sesion(); x.verificado = { fecha: C.hoy(), por: s ? s.nombre : 'Secretaría' }; }
    // Acudiente principal (opcional): se identifica por su documento.
    const docAcu = txt(d.acudiente_documento), nomAcu = txt(d.acudiente_nombre);
    if (docAcu && nomAcu) {
      let a = C.D.acudientes.find(y => y.documento === docAcu);
      if (!a) { a = { id: Math.max(...C.D.acudientes.map(y => y.id)) + 1, usuario: docAcu, documento: docAcu }; C.D.acudientes.push(a); }
      Object.assign(a, { nombre: nomAcu, telefono: txt(d.acudiente_telefono) || a.telefono || '' });
      C.D.relaciones = C.D.relaciones.filter(r => r.estudiante_id !== x.id);
      C.e.datos.relaciones = C.D.relaciones;
      C.D.relaciones.push({ estudiante_id: x.id, acudiente_id: a.id, parentesco: txt(d.parentesco) || 'Acudiente' });
    }
    return { id: x.id, nuevo };
  }
  const acciones = {
    // ---------- Secretaría académica ----------
    grupos(d, C) {
      C.exigir('secretaria', 'coordinacion');
      return { grupos: C.D.grupos.slice().sort((a, b) => (a.sede + a.nombre).localeCompare(b.sede + b.nombre, 'es', { numeric: true })), sedes: C.D.sedes };
    },

    estudiantes_admin(d, C) {
      C.exigir('secretaria');
      return {
        estudiantes: C.D.estudiantes.map(x => {
          const rel = C.D.relaciones.find(r => r.estudiante_id === x.id);
          const acu = rel ? C.D.acudientes.find(a => a.id === rel.acudiente_id) : null;
          return { ...C.conGrupo(x), estado: x.estado || 'activo', acudiente: acu ? { nombre: acu.nombre, documento: acu.documento || '', telefono: acu.telefono, parentesco: rel.parentesco, usuario: acu.usuario } : null };
        }).sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es'))
      };
    },

    guardar_estudiante(d, C) {
      const u = C.exigir('secretaria');
      const r = guardarEstudiante(C, d);
      C.bit(u, r.nuevo ? 'estudiante_creado' : 'estudiante_editado', `${d.nombres} ${d.apellidos}`);
      return r;
    },

    cambiar_estado(d, C) {
      const u = C.exigir('secretaria');
      const x = C.D.estudiantes.find(e => e.id === Number(d.id));
      if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      if (!['activo', 'retirado', 'desertor'].includes(d.estado)) throw new C.ErrorApp('Estado no válido.');
      x.estado = d.estado;
      C.bit(u, 'estado_estudiante', `${x.nombres} ${x.apellidos}: ${d.estado}`);
      return {};
    },

    importar_estudiantes(d, C) {
      const u = C.exigir('secretaria');
      const filas = Array.isArray(d.filas) ? d.filas : [];
      let creados = 0, actualizados = 0; const errores = [];
      filas.forEach((f, i) => {
        try { const r = guardarEstudiante(C, f, true); r.nuevo ? creados++ : actualizados++; }
        catch (e) { errores.push({ fila: f._fila || i + 2, error: e.message }); }
      });
      // Opcional, al cargar el Consolidado del año nuevo: quien no viene en el archivo queda como "no continuó".
      let retirados = 0;
      if (d.retirar_ausentes && !errores.length) {
        const codigos = new Set(filas.map(f => String(f.codigo || '').trim()));
        C.activos().filter(x => !codigos.has(x.codigo)).forEach(x => { x.estado = 'retirado'; x.motivo_retiro = 'No continuó: no aparece en la matrícula cargada'; retirados++; });
      }
      C.bit(u, 'carga_masiva', `${creados} creados, ${actualizados} actualizados, ${retirados} no continuaron, ${errores.length} con error`);
      return { creados, actualizados, retirados, errores };
    }
  };

  Almacen.modulo({ acciones });
})();
