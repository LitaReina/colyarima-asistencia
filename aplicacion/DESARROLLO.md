# Guía para programadores

Esta guía explica cómo está organizado el código de Asistencia Colyarima y cómo agregar funciones sin dañar lo que ya existe. La idea es la de un edificio con oficinas: el edificio (núcleo) da los servicios comunes, cada oficina (módulo) atiende un tema y las ventanillas (pantallas) atienden a las personas.

## 1. Las tres capas

| Capa | Dónde está | Qué hace | Qué no hace |
|---|---|---|---|
| Pantallas | `app/*.html` y `app/js/<pantalla>.js` | Muestran datos y recogen lo que escribe el usuario | No guardan nada ni conocen la base de datos |
| Núcleo | `app/js/almacen.js` | Sesión, guardado, reparto de acciones, cola sin conexión y conexión con la API | No sabe de deserción, carnets ni portería |
| Módulos | `app/js/demo/<modulo>.js` (demostración) y `servidor/api/` (versión real) | Reglas del colegio de cada tema | No pintan pantallas |

Una pantalla siempre pide los datos así, en los dos modos:

```js
const r = await Almacen.llamar('crear_permiso', { estudiante_id: 3, tipo: 'tarde', desde, hasta, motivo });
```

`app/js/config.js` dice si se trabaja en `demo` (datos ficticios en el navegador) o en `servidor` (API en PHP con MySQL). Las pantallas son las mismas.

## 2. Los módulos de la demostración

Cada archivo de `app/js/demo/` es una oficina y se registra sola:

```js
Almacen.modulo({
  acciones: {
    crear_permiso(d, C) {             // d: datos de la pantalla · C: herramientas del núcleo
      const u = C.exigir('coordinacion');
      ...
      return { id };
    }
  },
  sembrar(e, C) { ... },              // opcional: historia de ejemplo
  alCargar(C) { ... },                // opcional: al abrir la aplicación
  despues(accion, C) { ... },         // opcional: reaccionar después de otra acción
  extenderEstudiante(x, C) { ... },   // opcional: agregar datos al estudiante (foto, permisos...)
  antesNovedad(u, d, id, C) { ... },  // opcional: impedir una novedad (por ejemplo, con permiso)
  registrador(u, C) { ... }           // opcional: nombre de quien registra en portería
});
```

| Módulo | Tema |
|---|---|
| `base.js` | Utilidades compartidas: fechas, horas de clase, permisos vigentes, cambios de horario |
| `sesion.js` | Inicio y cierre de sesión |
| `porteria.js` | Ingreso, novedades, día sin control y cierre del ingreso |
| `docente.js` | Grupos del docente y lista de clase |
| `acudiente.js` | Hijos, avisos, enterado y excusas |
| `coordinacion.js` | Panel del día, decisión de novedades y excusas |
| `reportes.js` | Planillas T, U y C y ficha del estudiante |
| `secretaria.js` | Estudiantes, acudientes y carga masiva |
| `ruta.js` | Ruta de prevención de la deserción: escalera, casos, expediente, actas, orientación, remisión, índice de riesgo, tablero |
| `calendario.js` | Periodos, recesos, festivos, horas de clase y años lectivos |
| `academico.js` | Docentes, códigos de activación, carga académica, directores y horarios |
| `novedades.js` | Permisos, justificación de llegadas tarde, cambios de horario, comunicados y aseo |
| `vigilancia.js` | Turnos de portería por periodo y quién registra |
| `salidas.js` | Llamadas, salidas anticipadas y medicamentos |
| `carnets.js` | Fotos, diseño del carnet, entregas y duplicados |
| `activacion.js` | Activación de la cuenta del acudiente (cédula + documento y fecha de nacimiento del hijo, máximo 5 intentos) |

Herramientas que recibe cada acción en `C`: `C.e` (estado guardado), `C.D` (estudiantes, acudientes, personal, grupos, horarios), `C.exigir(...roles)`, `C.bit(usuario, accion, detalle)` (bitácora), `C.avisar(estudiante, tipo, texto)` (aviso a las familias), `C.hoy()`, `C.ahora()`, `C.grupo(id)`, `C.est(id)`, `C.conGrupo(x)`, `C.activos()`, `C.extender(x)`, `C.ErrorApp`.

Reglas de la casa:

1. Una oficina no llama funciones internas de otra. Si dos módulos necesitan lo mismo, va a `base.js`.
2. Toda acción empieza con `C.exigir(...)` para revisar el rol.
3. Toda acción que cambia datos deja huella con `C.bit(...)`.
4. Los mensajes de error se escriben para el usuario, en español claro.
5. Los avisos a las familias usan un tipo (`inasistencia`, `ruta`, `citacion`, `comunicado`...). El núcleo decide si es urgente o va al resumen del día.

## 3. Cómo agregar una oficina nueva

Ejemplo: el observador del estudiante.

1. Crear `app/js/demo/observador.js` con `Almacen.modulo({ acciones: { ... } })`.
2. Agregarlo a la lista `SCRIPTS_DEMO` de `fuente/shell_app.py` y a las páginas antiguas que lo usen.
3. Crear su pantalla en `fuente/pantallas/observador.html` y `app/js/observador.js`, registrarla en `PAGINAS` y correr `python3 fuente/shell_app.py`.
4. En el servidor: `servidor/api/modulos/observador.php` y una migración nueva `servidor/sql/migraciones/NNN_observador.sql`.
5. Agregar los archivos al `sw.js` y subir la versión de la caché.
6. Correr las pruebas.

## 4. La versión real (PHP y MySQL)

Se organiza igual, como un monolito modular: un solo sistema fácil de instalar en el hosting del colegio, con una carpeta por oficina.

```
servidor/
  api/
    index.php          enrutador: recibe ?accion= y lo pasa al módulo registrado
    nucleo/            conexión, sesión, permisos, bitácora, calendario
    modulos/           porteria.php, ruta.php, calendario.php, carnets.php...
  sql/
    migraciones/       001_base.sql, 002_ruta.sql... (nunca se edita una ya aplicada)
```

Hoy la API tiene los módulos de la primera parte (portería, excusas, reportes, secretaría, calendario, horarios y permisos). La ruta de deserción, la vigilancia, las salidas y los carnets están programados en la demostración y se pasan al servidor módulo por módulo, cada uno con su migración.

## 5. Metodología y seguimiento

Trabajamos con Scrumban: sprints de una o dos semanas, reunión diaria corta y tablero Kanban con límite de 2 tarjetas en curso y 2 en pruebas. Las historias de usuario y los errores son issues de GitHub; la columna del tablero sale de la etiqueta `estado: ...` y los cerrados van a "Hecho". Los sprints son hitos (milestones). El archivo `fuente/agil.json` guarda el backlog con el que se genera la página `metodologia.html`.

## 6. Pruebas

Las pruebas abren la aplicación en un navegador sin ventana (Playwright) y recorren cada rol: portería, acudiente con varios hijos, coordinación, docente, secretaría, ruta de deserción, operación diaria y carnets. Antes de publicar se corren todas y no debe quedar ningún error en la consola. Además se revisa la accesibilidad con axe-core (WCAG 2.1 AA) en todas las páginas: la meta es cero fallas.

## 7. Datos personales

La demostración usa solo datos inventados y las fotos son ilustraciones. En la versión real se aplica la Ley 1581 de 2012: cada rol ve solo lo que necesita, las notas de orientación son reservadas, los avisos no dicen el motivo de una anotación y los datos sensibles (SISBÉN, condición de víctima, discapacidad) no se recogen sin autorización del acudiente.
