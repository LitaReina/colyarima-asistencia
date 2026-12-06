# Asistencia Colyarima

Aplicación web para el control de la asistencia y la prevención de la deserción escolar del Colegio Integrado Yarima (San Vicente de Chucurí, Santander): ingreso con carnet, lista de clase, avisos a las familias, ruta de seguimiento con actas y remisión, calendario, horarios, salidas anticipadas y carnets.

Proyecto académico de la Electiva I: Diseño de Aplicaciones Web I, Corporación Universitaria Iberoamericana.
Autores: Liliana Reina Garzón y Jean Carlos Sandoval Rosas.

## Estructura

| Carpeta o archivo | Contenido |
|---|---|
| `index.html`, `proyecto.html`, `como-funciona.html`, `herramientas.html`, `video.html`, `equipo.html` | Sitio informativo |
| `app/` | Aplicación: portería, acudiente, docente, orientación, coordinación y secretaría académica |
| `app/js/config.js` | Modo de trabajo: `demo` o `servidor` |
| `app/js/almacen.js` | Núcleo: sesión, guardado, reparto de acciones, API y cola sin conexión |
| `app/js/demo/` | Módulos de la demostración, uno por tema (ver `DESARROLLO.md`) |
| `servidor/api/` | API en PHP 8 |
| `servidor/sql/` | Esquema MySQL y datos ficticios |
| `sw.js`, `manifest.webmanifest` | Funcionamiento sin conexión e instalación como aplicación |
| `vendor/` | Bootstrap 5.3.3, Bootstrap Icons 1.11.3, SheetJS, JsBarcode, JSZip y fuentes, incluidos en el proyecto |
| `fuente/` | Generadores: páginas informativas (`generar.py`) y armazón de las pantallas nuevas (`shell_app.py`) |
| `DESARROLLO.md` | Guía para programadores: capas, módulos y cómo agregar uno nuevo |

## Modo demostración

Es el que se publica en el hosting gratuito. No necesita servidor: los datos son ficticios y se guardan en el navegador de quien abre la página. El botón "Reiniciar datos" los devuelve al estado inicial.

## Modo servidor (instalación en el colegio)

Ver `servidor/INSTALAR.md`.

## Datos

Todos los estudiantes, acudientes y docentes de la demostración son inventados. La versión real trata datos de menores de edad y debe instalarse cumpliendo la Ley 1581 de 2012 y la política de tratamiento de datos del colegio.
