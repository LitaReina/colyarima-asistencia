/* Módulo de la demostración: llamadas, salidas anticipadas y medicamentos.
   Cualquier funcionario registra la llamada; solo coordinación autoriza la salida y con quién se va; portería verifica la cédula y marca la hora.
   Usa las utilidades compartidas de base.js y se registra en el núcleo con Almacen.modulo(). */
(function () {
  'use strict';
  const { iso, dia, mas, lunesDe, txt, DIAS, TIPOS_PERMISO, asegurar, persona, docentes, anioActivo, periodoDe, jornadaUnica, contar,
    horaBloque, finBloque, diasClase, semanasDelPeriodo, permisosDe, cambiosGrupo, horaLimite, vistaCambio, notificarRol, acudientesDe,
    directorDe, grupoDirigido, sedePorteria, quienRegistra } = window.DemoBase;
  const MOTIVOS_SALIDA = { enfermedad: 'Enfermedad', emergencia: 'Emergencia médica', cita_medica: 'Cita médica', viaje: 'Viaje familiar', calamidad: 'Calamidad familiar', otro: 'Otro motivo' };

  const acciones = {
    /** Acudientes registrados de un estudiante, para llamar o autorizar con quién se va. */
    acudientes_estudiante(d, C) {
      C.exigir('docente', 'coordinacion', 'secretaria', 'orientacion', 'porteria');
      const x = C.est(Number(d.id)); if (!x) throw new C.ErrorApp('Estudiante no encontrado.', 404);
      return { acudientes: acudientesDe(C, x.id).map(a => ({ id: a.id, nombre: a.nombre, parentesco: a.parentesco, telefono: a.telefono })) };
    },

    // ===== Llamadas, salidas anticipadas y medicamentos =====
    registrar_llamada(d, C) {
      const u = C.exigir('docente', 'coordinacion', 'secretaria', 'orientacion'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Elija el estudiante.');
      if (!MOTIVOS_SALIDA[d.motivo]) throw new C.ErrorApp('Elija el motivo de la llamada.');
      const nota = txt(d.nota); if (!nota) throw new C.ErrorApp('Escriba lo que dijo el acudiente o el resultado de la llamada.');
      const acu = acudientesDe(C, x.id).find(a => a.id === Number(d.acudiente_id));
      const llamada = { id: C.e.seq++, estudiante_id: x.id, fecha: C.hoy(), hora: C.ahora(), por: u.nombre, por_rol: u.rol, a: acu ? `${acu.nombre} (${acu.parentesco})` : txt(d.a) || 'Sin dato', motivo: d.motivo, contesto: d.contesto !== 'no' && d.contesto !== false, nota: nota.slice(0, 1000), viene: txt(d.viene) || null };
      C.e.llamadas.push(llamada);
      let salida = null;
      if (d.solicita_salida && llamada.contesto) {
        salida = { id: C.e.seq++, estudiante_id: x.id, fecha: C.hoy(), motivo: d.motivo, detalle: nota, llamada_id: llamada.id, hora_llamada: llamada.hora, solicitada_por: u.nombre, viene: llamada.viene, estado: 'por_autorizar' };
        C.e.salidas.push(salida);
        notificarRol(C, 'coordinacion', x.id, 'salida', `Solicitud de salida anticipada de ${x.nombres} ${x.apellidos} (${C.grupo(x.grupo_id).nombre}): ${MOTIVOS_SALIDA[d.motivo].toLowerCase()}. Debe autorizarla coordinación.`, salida.id);
      }
      C.bit(u, 'llamada', `${x.nombres} ${x.apellidos}: ${d.motivo}`);
      return { id: llamada.id, salida_id: salida ? salida.id : null };
    },
    salidas(d, C) {
      const u = C.exigir('docente', 'coordinacion', 'secretaria', 'orientacion', 'porteria'); asegurar(C.e);
      const desde = d.todas ? mas(C.hoy(), -30) : C.hoy();
      let lista = C.e.salidas.filter(s => s.fecha >= desde);
      if (u.rol === 'porteria' && u.sede_id) lista = lista.filter(s => C.grupo(C.est(s.estudiante_id).grupo_id).sede === u.sede_id);
      return {
        salidas: lista.slice().reverse().map(s => ({ ...s, motivo_nombre: MOTIVOS_SALIDA[s.motivo], estudiante: C.conGrupo(C.est(s.estudiante_id)), acudientes: u.rol === 'porteria' || u.rol === 'coordinacion' ? acudientesDe(C, s.estudiante_id).map(a => ({ id: a.id, nombre: a.nombre, parentesco: a.parentesco, documento_final: String(a.documento).slice(-3) })) : [] })),
        llamadas: u.rol === 'porteria' ? [] : C.e.llamadas.filter(l => l.fecha >= desde).slice().reverse().map(l => ({ ...l, motivo_nombre: MOTIVOS_SALIDA[l.motivo], estudiante: C.conGrupo(C.est(l.estudiante_id)) })),
        medicamentos: C.e.medicamentos.filter(m => m.fecha >= desde).slice().reverse().map(m => ({ ...m, estudiante: C.conGrupo(C.est(m.estudiante_id)) })),
        motivos: MOTIVOS_SALIDA
      };
    },
    autorizar_salida(d, C) {
      const u = C.exigir('coordinacion'); asegurar(C.e);
      const s = C.e.salidas.find(y => y.id === Number(d.id)); if (!s || s.estado !== 'por_autorizar') throw new C.ErrorApp('La salida no está pendiente de autorización.', 404);
      const x = C.est(s.estudiante_id);
      if (d.autoriza === false || d.autoriza === 'no') {
        s.estado = 'negada'; s.autorizado_por = u.nombre; s.observacion = txt(d.observacion);
        C.bit(u, 'salida_negada', `${x.nombres} ${x.apellidos}`); return {};
      }
      // Solo padre, madre o acudiente designado registrados pueden retirar al estudiante.
      const acu = acudientesDe(C, x.id).find(a => a.id === Number(d.retira_id));
      if (!acu) throw new C.ErrorApp('Elija quién retira al estudiante entre los acudientes registrados.');
      Object.assign(s, { estado: 'autorizada', autorizado_por: u.nombre, hora_autorizacion: C.ahora(), retira: { id: acu.id, nombre: acu.nombre, parentesco: acu.parentesco, documento: acu.documento }, observacion: txt(d.observacion) || null });
      notificarRol(C, 'porteria', x.id, 'salida', `Salida autorizada: ${x.nombres} ${x.apellidos} (${C.grupo(x.grupo_id).nombre}) se va con ${acu.nombre} (${acu.parentesco}). Verifique la cédula.`, s.id);
      C.avisar(x.id, 'salida', `Coordinación autorizó la salida anticipada de ${x.nombres}. Solo puede retirarlo ${acu.nombre} presentando su cédula en portería.`, s.id);
      C.bit(u, 'salida_autorizada', `${x.nombres} ${x.apellidos} con ${acu.nombre}`);
      return {};
    },
    registrar_salida(d, C) {
      const u = C.exigir('porteria', 'coordinacion'); asegurar(C.e);
      const s = C.e.salidas.find(y => y.id === Number(d.id)); if (!s || s.estado !== 'autorizada') throw new C.ErrorApp('Esta salida no está autorizada por coordinación.', 403);
      if (txt(d.documento) !== String(s.retira.documento)) throw new C.ErrorApp(`La cédula no coincide con la de ${s.retira.nombre}. No entregue al estudiante y comuníquese con coordinación.`);
      const x = C.est(s.estudiante_id);
      Object.assign(s, { estado: 'salio', hora_salida: C.ahora(), verificada_por: (quienRegistra(C, u)) });
      C.avisar(x.id, 'salida', `${x.nombres} salió del colegio a las ${s.hora_salida} con ${s.retira.nombre} (${s.retira.parentesco}).`, s.id);
      C.bit(u, 'salida_registrada', `${x.nombres} ${x.apellidos} ${s.hora_salida}`);
      return { hora: s.hora_salida };
    },
    registrar_medicamento(d, C) {
      const u = C.exigir('porteria', 'coordinacion', 'secretaria'); asegurar(C.e);
      const x = C.est(Number(d.estudiante_id)); if (!x) throw new C.ErrorApp('Elija el estudiante.');
      const medicamento = txt(d.medicamento); if (!medicamento) throw new C.ErrorApp('Escriba el medicamento.');
      const acu = acudientesDe(C, x.id).find(a => a.id === Number(d.acudiente_id));
      const quien = acu ? `${acu.nombre} (${acu.parentesco})` : txt(d.quien);
      if (!quien) throw new C.ErrorApp('Indique quién trajo el medicamento.');
      const m = { id: C.e.seq++, estudiante_id: x.id, fecha: C.hoy(), hora: d.hora || C.ahora(), quien, medicamento: medicamento.slice(0, 200), observacion: txt(d.observacion) || null, registrado_por: quienRegistra(C, u), entrega: 'Entregado directamente al estudiante por quien lo trajo. El colegio no suministra medicamentos.' };
      C.e.medicamentos.push(m);
      C.avisar(x.id, 'general', `Portería registró que ${quien} le entregó a ${x.nombres} el medicamento ${m.medicamento} a las ${m.hora}.`, m.id);
      C.bit(u, 'medicamento', `${x.nombres} ${x.apellidos}`);
      return { id: m.id };
    }
  };

  // Historia de ejemplo: una salida de ayer ya cumplida, una solicitud de hoy y un medicamento.
  function sembrar(e, C) {
    asegurar(e);
    const f = C.hoy(); const dias = e.dias_semilla; const atras = k => dias[dias.length - k];
    const acu = id => acudientesDe(C, id)[0];
    const a7 = acu(7);
    e.llamadas.push({ id: e.seq++, estudiante_id: 7, fecha: atras(1), hora: '09:35', por: 'Secretaría académica', por_rol: 'secretaria', a: `${a7.nombre} (${a7.parentesco})`, motivo: 'enfermedad', contesto: true, nota: 'Dolor de cabeza y fiebre. La acudiente viene a recogerla en 30 minutos.', viene: a7.nombre });
    e.salidas.push({ id: e.seq++, estudiante_id: 7, fecha: atras(1), motivo: 'enfermedad', detalle: 'Dolor de cabeza y fiebre.', hora_llamada: '09:35', solicitada_por: 'Secretaría académica', estado: 'salio', autorizado_por: 'Coordinación de convivencia', hora_autorizacion: '09:40', retira: { id: a7.id, nombre: a7.nombre, parentesco: a7.parentesco, documento: a7.documento }, hora_salida: '10:12', verificada_por: 'Luis Alberto Gómez (celador)' });
    const hoyEntro = e.ingresos.filter(i => i.fecha === f).map(i => i.estudiante_id);
    const sal = hoyEntro.find(id => id === 2) || hoyEntro[0];
    if (sal) {
      const a = acu(sal);
      const l = { id: e.seq++, estudiante_id: sal, fecha: f, hora: '08:10', por: 'Ana Lucía Mora', por_rol: 'docente', a: `${a.nombre} (${a.parentesco})`, motivo: 'cita_medica', contesto: true, nota: 'Tiene cita odontológica a las 10:00 en San Vicente. El acudiente llega a las 9:00.', viene: a.nombre };
      e.llamadas.push(l);
      e.salidas.push({ id: e.seq++, estudiante_id: sal, fecha: f, motivo: 'cita_medica', detalle: l.nota, llamada_id: l.id, hora_llamada: '08:10', solicitada_por: 'Ana Lucía Mora', viene: a.nombre, estado: 'por_autorizar' });
    }
    const a14 = acu(14) || a7;
    e.medicamentos.push({ id: e.seq++, estudiante_id: 14, fecha: atras(2), hora: '10:05', quien: `${a14.nombre} (${a14.parentesco})`, medicamento: 'Acetaminofén jarabe', observacion: null, registrado_por: 'Reinaldo Pérez (celador)', entrega: 'Entregado directamente al estudiante por quien lo trajo. El colegio no suministra medicamentos.' });
  }

  Almacen.modulo({
    acciones,
    sembrar,
    extenderEstudiante(x, C) {
      asegurar(C.e); const f = C.hoy();
      const s = C.e.salidas.find(y => y.estudiante_id === x.id && y.fecha === f && ['por_autorizar', 'autorizada', 'salio'].includes(y.estado));
      return { ...x, salida: s ? { estado: s.estado, hora_salida: s.hora_salida || null, retira: s.retira ? s.retira.nombre : null } : null };
    }
  });
  window.Salidas = { MOTIVOS_SALIDA };
})();
