/* Módulo de la demostración: activación de la cuenta del acudiente.
   El acudiente activa su cuenta sin ir al colegio: escribe su cédula, el documento de uno de sus hijos
   y la fecha de nacimiento de ese hijo. Si los tres datos coinciden con la matrícula, crea su contraseña.
   Reglas (iguales en servidor/api/modulos.php, acción 'activar'):
   - El mensaje de error no dice cuál dato falló, para no revelar si una cédula existe.
   - Cinco intentos fallidos con la misma cédula bloquean la activación por 15 minutos.
   - Una cuenta ya activada no se puede volver a activar: la contraseña se restablece en secretaría. */
(function () {
  'use strict';

  const MAX_INTENTOS = 5;
  const BLOQUEO_MIN = 15;
  const soloDigitos = v => String(v || '').replace(/\D/g, '');

  const acciones = {
    activar_acudiente(d, C) {
      const cedula = soloDigitos(d.cedula);
      const docEst = soloDigitos(d.documento_estudiante);
      const nacimiento = String(d.fecha_nacimiento || '');
      const clave = String(d.clave || '');
      if (!cedula || !docEst || !nacimiento) throw new C.ErrorApp('Complete los tres datos de la matrícula.');
      if (clave.length < 8) throw new C.ErrorApp('La contraseña debe tener al menos 8 caracteres.');
      if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave) || !/\d/.test(clave)) throw new C.ErrorApp('La contraseña debe tener letras y números.');
      if (clave !== String(d.confirmacion || '')) throw new C.ErrorApp('Las dos contraseñas no son iguales.');

      // Los intentos se guardan en el estado de la demostración (en el servidor, en la bitácora).
      const intentos = C.e.intentos_activacion || (C.e.intentos_activacion = {});
      const reg = intentos[cedula] || { n: 0, hasta: 0 };
      const ahora = Date.now();
      if (reg.hasta > ahora) {
        const min = Math.ceil((reg.hasta - ahora) / 60000);
        return { ok: false, bloqueado: true, mensaje: `Por seguridad, la activación con esta cédula quedó bloqueada. Intente de nuevo en ${min} minuto(s) o acérquese a la secretaría.` };
      }

      const acu = C.D.acudientes.find(a => soloDigitos(a.documento) === cedula);
      const est = C.D.estudiantes.find(x => soloDigitos(x.documento) === docEst);
      const coincide = acu && est && est.fecha_nacimiento === nacimiento &&
        C.D.relaciones.some(r => r.acudiente_id === acu.id && r.estudiante_id === est.id);

      if (!coincide) {
        reg.n += 1;
        if (reg.n >= MAX_INTENTOS) { reg.hasta = ahora + BLOQUEO_MIN * 60000; reg.n = 0; }
        intentos[cedula] = reg;
        C.bit(null, 'activacion_fallida', 'acudiente');
        const quedan = reg.hasta > ahora ? 0 : MAX_INTENTOS - reg.n;
        // Se responde sin lanzar error para que el conteo de intentos quede guardado.
        return { ok: false, intentos_restantes: quedan,
          mensaje: quedan ? `Los datos no coinciden con la matrícula. Revíselos o acérquese a la secretaría. Le quedan ${quedan} intento(s).`
                          : `Por seguridad, la activación con esta cédula quedó bloqueada por ${BLOQUEO_MIN} minutos.` };
      }
      if (acu.activado) {
        return { ok: false, ya_activa: true, mensaje: 'Esta cuenta ya está activada. Si olvidó la contraseña, la secretaría se la restablece.' };
      }

      delete intentos[cedula];
      acu.activado = `${C.hoy()} ${C.ahora()}`;
      // En la demostración no se guarda la contraseña; en el servidor se guarda con password_hash().
      C.bit({ id: acu.id, nombre: acu.nombre, rol: 'acudiente' }, 'cuenta_activada');
      return { ok: true, usuario: acu.usuario, nombre: acu.nombre };
    },

    /** Lista para secretaría: qué acudientes ya activaron su cuenta. */
    activaciones(d, C) {
      C.exigir('secretaria', 'coordinacion');
      const total = C.D.acudientes.length;
      const activos = C.D.acudientes.filter(a => a.activado);
      return { total, activados: activos.length, lista: activos.map(a => ({ nombre: a.nombre, fecha: a.activado })) };
    }
  };

  Almacen.modulo({ acciones });
})();
