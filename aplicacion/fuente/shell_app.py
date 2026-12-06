"""Genera el armazón común de las pantallas de la aplicación (cabecera, barra y scripts).
Uso: python3 fuente/shell_app.py  -> crea o actualiza las páginas listadas en PAGINAS.
El contenido propio de cada pantalla vive en fuente/pantallas/<nombre>.html."""
import os
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGINAS = {
    # archivo: (título, rol por defecto en la barra, script propio, ancho máximo, estilos extra)
    'expediente.html': ('Expediente del estudiante', 'Expediente', 'expediente.js', None, ''),
    'seguimiento.html': ('Ruta de deserción', 'Ruta de deserción', 'seguimiento.js', None, ''),
    'tablero.html': ('Tablero de asistencia y riesgo', 'Tablero', 'tablero.js', None, ''),
    'calendario.html': ('Calendario y año lectivo', 'Calendario', 'calendario-admin.js', None, ''),
    'academico.html': ('Docentes, carga y horarios', 'Académico', 'academico.js', None, ''),
    'novedades.html': ('Permisos, horarios y comunicados', 'Novedades', 'novedades.js', None, ''),
    'salidas.html': ('Llamadas y salidas anticipadas', 'Salidas', 'salidas.js', None, ''),
    'carnets.html': ('Fotos y carnets', 'Carnets', 'carnets.js', None, ''),
    'documento.html': ('Documento para imprimir', 'Documento', 'documento.js', None, '<style>@media print { @page { size: portrait; margin: 1.6cm 1.8cm; } }</style>'),
}
# Orden de carga: utilidades compartidas y luego cada módulo (oficina) de la demostración.
LIBRERIAS = {'carnets.html': ['jsbarcode/JsBarcode.all.min.js', 'jszip/jszip.min.js']}
SCRIPTS_DEMO = ['demo/base.js', 'demo/sesion.js', 'demo/porteria.js', 'demo/coordinacion.js', 'demo/reportes.js', 'demo/secretaria.js', 'demo/acudiente.js', 'demo/docente.js', 'demo/ruta.js', 'demo/calendario.js', 'demo/academico.js', 'demo/novedades.js', 'demo/vigilancia.js', 'demo/salidas.js', 'demo/carnets.js', 'demo/activacion.js']

def armar(archivo, titulo, rol, script, ancho, extra):
    cuerpo = open(os.path.join(BASE, 'fuente', 'pantallas', archivo), encoding='utf-8').read()
    demos = '\n'.join(f'  <script src="js/{s}"></script>' for s in SCRIPTS_DEMO if os.path.exists(os.path.join(BASE, 'app', 'js', s)))
    estilo_ancho = f' style="max-width: {ancho}px"' if ancho else ''
    # Librerías que solo usa una pantalla.
    extra_js = ''.join(f'  <script src="../vendor/{v}"></script>\n' for v in LIBRERIAS.get(archivo, []))
    return f'''<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{titulo} · Asistencia Colyarima</title>
  <meta name="theme-color" content="#083f6e">
  <link rel="manifest" href="../manifest.webmanifest">
  <link rel="icon" href="../img/escudo.png">
  <link rel="stylesheet" href="../vendor/fuentes/fuentes.css">
  <link rel="stylesheet" href="../vendor/bootstrap/bootstrap.min.css">
  <link rel="stylesheet" href="../vendor/icons/bootstrap-icons.min.css">
  <link rel="stylesheet" href="../css/estilos.css">{extra}
</head>
<body class="demo-body">
  <a class="saltar" href="#contenido">Saltar al contenido</a>
  <div class="barra-demo py-1">
    <div class="container d-flex flex-wrap gap-2 justify-content-between align-items-center small">
      <span><i class="bi bi-info-circle-fill text-warning"></i> Modo demostración con datos ficticios.</span>
      <span class="d-flex gap-3"><a href="index.html" class="link-dark fw-semibold">Cambiar de rol</a><button class="btn btn-link btn-sm p-0 link-dark" data-reiniciar-demo>Reiniciar datos</button></span>
    </div>
  </div>
  <nav class="navbar barra-app">
    <div class="container">
      <a class="navbar-brand text-decoration-none" href="#" data-inicio><img src="../img/escudo.png" alt="" width="34" height="36"> Asistencia Colyarima</a>
      <div class="d-flex align-items-center gap-2">
        <span class="rol" data-rol>{rol}</span>
        <span class="small d-none d-md-inline" data-usuario></span>
        <button class="btn btn-sm btn-outline-light" data-salir><i class="bi bi-box-arrow-right"></i> Salir</button>
      </div>
    </div>
  </nav>

  <main class="container py-4" id="contenido"{estilo_ancho}>
{cuerpo}
  </main>

  <script src="../vendor/bootstrap/bootstrap.bundle.min.js"></script>
  <script src="js/config.js"></script>
  <script src="js/datos-demo.js"></script>
  <script src="js/calendario.js"></script>
  <script src="js/almacen.js"></script>
{demos}
  <script src="js/comun.js"></script>
{extra_js}  <script src="js/{script}"></script>
</body>
</html>
'''

if __name__ == '__main__':
    for archivo, datos in PAGINAS.items():
        if not os.path.exists(os.path.join(BASE, 'fuente', 'pantallas', archivo)):
            print('Falta la pantalla', archivo); continue
        with open(os.path.join(BASE, 'app', archivo), 'w', encoding='utf-8') as f:
            f.write(armar(archivo, *datos))
        print('Generada', archivo)
