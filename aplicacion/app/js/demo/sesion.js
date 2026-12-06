/* Módulo de la demostración: sesión.
   Inicio y cierre de sesión en la demostración (en el servidor, la sesión la maneja PHP).
   Las acciones reciben (d, C): d son los datos de la pantalla y C las herramientas del núcleo. */
(function () {
  'use strict';

  const acciones = {
    login(d, C) {
      const p = C.D.personal.find(x => x.usuario === d.usuario) || C.D.acudientes.find(x => x.usuario === d.usuario);
      if (!p) throw new C.ErrorApp('Usuario no encontrado.', 401);
      const u = { id: p.id, usuario: p.usuario, nombre: p.nombre, rol: p.rol || 'acudiente', sede_id: p.sede_id || null };
      sessionStorage.setItem('colyarima_sesion', JSON.stringify(u));
      C.bit(u, 'login');
      return { usuario: u };
    },

    logout(d, C) { const u = C.sesion(); if (u) C.bit(u, 'logout'); sessionStorage.removeItem('colyarima_sesion'); return {}; },

    sesion(d, C) { return { usuario: C.sesion() }; }
  };

  Almacen.modulo({ acciones });
})();
