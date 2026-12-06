# Asistencia Colyarima · Wireframe

Prototipo tipo wireframe, de baja interacción, de una aplicación web para el control de ingreso, asistencia y novedades del Colegio Integrado Yarima (San Vicente de Chucurí, Santander).

**Prototipo en línea:** https://litareina.github.io/colyarima-asistencia/

Actividad 2. Análisis del proyecto para realizar una aplicación web
Electiva I: Diseño de Aplicaciones Web I · Corporación Universitaria Iberoamericana
Autores: Liliana Reina Garzón y Jean Carlos Sandoval Rosas

## Evolución del proyecto (metodología Scrumban)

| Sprint | Fechas | Entrega | Dónde está |
|---|---|---|---|
| 1. Análisis y prototipo | 2 al 15 nov 2026 | Prototipo tipo wireframe (Actividad 2) | Raíz de este repositorio y https://litareina.github.io/colyarima-asistencia/ |
| 2. Aplicación de demostración | 16 al 29 nov 2026 | Sitio y aplicación en Netlify, video (Actividad 4) | Carpeta `aplicacion/` y https://colyarima-asistencia.netlify.app |
| 3. Accesibilidad, activación y metodología | 30 nov al 12 dic 2026 | Mejoras, tablero Kanban y documento (Actividad 5) | Carpeta `aplicacion/` |
| 4. Paso al servidor del colegio | ene 2027 | Primera versión con PHP y MySQL | Pendiente |

- **Tablero Kanban en vivo:** https://colyarima-asistencia.netlify.app/metodologia.html
- **Historias de usuario y errores:** [issues](https://github.com/LitaReina/colyarima-asistencia/issues?q=is%3Aissue), agrupados por sprint en los [hitos](https://github.com/LitaReina/colyarima-asistencia/milestones?state=all).
- **Guía para programadores:** `aplicacion/DESARROLLO.md`.

## Pantallas por rol (prototipo del sprint 1)

| N.° | Archivo | Rol | Pantalla |
|----|---------|-----|----------|
| 01 | `index.html` | Todos | Inicio de sesión y selección de rol |
| 02 | `v-ingreso.html` | Vigilancia | Registro de ingreso con carnet |
| 03 | `v-novedad.html` | Vigilancia | Registrar novedad |
| 04 | `v-cierre.html` | Vigilancia | Cierre de ingreso y alertas |
| 05 | `v-salida.html` | Vigilancia | Salida anticipada |
| 06 | `a-inicio.html` | Acudiente | Inicio y notificaciones |
| 07 | `a-notificacion.html` | Acudiente | Detalle de anotación |
| 08 | `a-excusa.html` | Acudiente | Tramitar excusa |
| 09 | `a-excusa-enviada.html` | Acudiente | Excusa enviada |
| 10 | `a-historial.html` | Acudiente | Historial del estudiante |
| 11 | `c-panel.html` | Coordinación | Panel del día |
| 12 | `c-amonestaciones.html` | Coordinación | Amonestaciones por grupo |
| 13 | `c-estudiante.html` | Coordinación | Ficha del estudiante |
| 14 | `c-excusas.html` | Coordinación | Revisión de excusas |
| 15 | `d-grupos.html` | Docente | Mis grupos |
| 16 | `d-lista.html` | Docente | Lista de clase |
| 17 | `s-estudiantes.html` | Secretaría académica | Estudiantes |
| 18 | `s-editar.html` | Secretaría académica | Ficha y novedades de matrícula |
| 19 | `s-llamada.html` | Secretaría pagaduría (también coordinación, docentes y secretaría académica) | Registrar llamada al acudiente |
| 20 | `s-carnets.html` | Secretaría académica | Carnets y fotos |
| 21 | `c-permisos.html` | Coordinación | Permisos (uniforme, llegada tarde, salida pedagógica, novedad por vereda) |
| 22 | `c-reportes.html` | Coordinación y secretaría académica | Reportes con rango de fechas y filtros |
| 23 | `c-desercion.html` | Coordinación | Ruta de deserción y citaciones |
| 24 | `d-direccion.html` | Docente (director de grupo) | Dirección de grupo |
| 25 | `o-orientacion.html` | Docente orientadora | Casos y solicitudes |
| 26 | `s-bitacora.html` | Coordinación y secretaría académica | Bitácora de actividad |
| 27 | `s-config.html` | Secretaría académica | Configuración |
| — | `notificaciones.html` | Acudiente | Aviso en el celular (vista complementaria) |
| — | `mapa.html` | — | Mapa del prototipo |

## Notas

- HTML5 y CSS3 sin dependencias; estilos en `css/wireframe.css`.
- En los campos se puede escribir y seleccionar, pero los datos no se guardan; los botones navegan a la pantalla siguiente del flujo.
- Todos los nombres y datos de estudiantes son ficticios.
