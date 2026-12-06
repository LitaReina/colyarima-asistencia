"""Plantilla común de las páginas informativas (encabezado, menú y pie).
Las páginas se generan con:  python3 fuente/generar.py"""

MENU = [
    ('index.html', 'Inicio'),
    ('proyecto.html', 'El proyecto'),
    ('como-funciona.html', 'Cómo funciona'),
    ('herramientas.html', 'Herramientas'),
    ('metodologia.html', 'Metodología'),
    ('video.html', 'Video'),
    ('equipo.html', 'Equipo'),
]


def pagina(archivo, titulo, descripcion, cuerpo, encabezado=None, miga=None):
    enlaces = '\n'.join(
        f'          <li class="nav-item"><a class="nav-link{" active" if a == archivo else ""}" '
        f'href="{a}"{" aria-current=\"page\"" if a == archivo else ""}>{t}</a></li>'
        for a, t in MENU)
    bloque_encabezado = ''
    if encabezado:
        h1, intro = encabezado
        bloque_encabezado = f'''
  <header class="encabezado-pagina">
    <div class="container">
      <nav aria-label="Ruta de navegación"><ol class="breadcrumb mb-1">
        <li class="breadcrumb-item"><a href="index.html">Inicio</a></li>
        <li class="breadcrumb-item active" aria-current="page">{miga or h1}</li></ol></nav>
      <h1>{h1}</h1>
      <p>{intro}</p>
    </div>
  </header>'''
    return f'''<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{titulo}</title>
  <meta name="description" content="{descripcion}">
  <meta name="theme-color" content="#083f6e">
  <link rel="icon" href="img/escudo.png">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="stylesheet" href="vendor/fuentes/fuentes.css">
  <link rel="stylesheet" href="vendor/bootstrap/bootstrap.min.css">
  <link rel="stylesheet" href="vendor/icons/bootstrap-icons.min.css">
  <link rel="stylesheet" href="css/estilos.css">
</head>
<body>
  <a class="saltar" href="#contenido">Saltar al contenido</a>
  <div class="franja-institucional py-1">
    <div class="container d-flex flex-wrap justify-content-between gap-2">
      <span><i class="bi bi-mortarboard"></i> Proyecto académico · Corporación Universitaria Iberoamericana</span>
      <span>Caso real: <a href="https://www.colyarima.edu.co" target="_blank" rel="noopener">Colegio Integrado Yarima</a></span>
    </div>
  </div>
  <nav class="navbar navbar-expand-lg navbar-colyarima sticky-top" aria-label="Menú principal">
    <div class="container">
      <a class="navbar-brand" href="index.html">
        <img src="img/escudo.png" alt="Escudo del Colegio Integrado Yarima" width="46" height="49">
        <span><strong>Asistencia Colyarima</strong><small>Ingreso, novedades y excusas</small></span>
      </a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu" aria-controls="menu" aria-expanded="false" aria-label="Abrir el menú">
        <span class="navbar-toggler-icon"></span>
      </button>
      <div class="collapse navbar-collapse" id="menu">
        <ul class="navbar-nav ms-auto me-lg-3">
{enlaces}
        </ul>
        <a class="btn btn-demo" href="app/index.html"><i class="bi bi-play-circle-fill"></i> Probar la aplicación</a>
      </div>
    </div>
  </nav>
{bloque_encabezado}
  <main id="contenido">
{cuerpo}
  </main>

  <footer class="pie">
    <div class="container">
      <div class="row g-4">
        <div class="col-md-5">
          <h2>Asistencia Colyarima</h2>
          <p class="mb-0">Aplicación web para el control de ingreso, las novedades de portería y las excusas del Colegio Integrado Yarima, corregimiento de Yarima, San Vicente de Chucurí (Santander).</p>
        </div>
        <div class="col-6 col-md-3">
          <h2>Secciones</h2>
          <ul class="list-unstyled mb-0">
            <li><a href="proyecto.html">El proyecto</a></li>
            <li><a href="como-funciona.html">Cómo funciona</a></li>
            <li><a href="herramientas.html">Herramientas</a></li>
            <li><a href="app/index.html">Probar la aplicación</a></li>
          </ul>
        </div>
        <div class="col-6 col-md-4">
          <h2>Curso</h2>
          <p class="mb-0">Electiva I: Diseño de Aplicaciones Web I<br>Actividades 4 y 5 · Herramientas y metodología ágil<br><a href="equipo.html">Equipo de trabajo</a></p>
        </div>
      </div>
      <p class="legal mb-0">Proyecto académico, no es un sitio oficial del colegio. Los estudiantes, acudientes y docentes que aparecen en la demostración son ficticios. © <span id="anio">2026</span> Liliana Reina Garzón y Jean Carlos Sandoval Rosas.</p>
    </div>
  </footer>

  <script src="vendor/bootstrap/bootstrap.bundle.min.js"></script>
  <script src="js/sitio.js"></script>
</body>
</html>
'''
