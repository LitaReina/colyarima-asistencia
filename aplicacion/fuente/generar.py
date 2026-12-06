"""Genera las seis páginas informativas del sitio a partir de la plantilla común."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from plantilla import pagina

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def video_local(nombre, titulo, pie, poster):
    return f'''<figure class="figura">
          <video controls preload="metadata" playsinline muted poster="{poster}" aria-label="{titulo}">
            <source src="media/{nombre}.mp4" type="video/mp4">
            Su navegador no puede reproducir este video.
          </video>
          <figcaption><strong>{titulo}.</strong> {pie}</figcaption>
        </figure>'''

def figura(src, alt, titulo, pie, ancho=None):
    estilo = f' style="max-width:{ancho}px"' if ancho else ''
    return f'''<figure class="figura"{estilo}>
          <img src="{src}" alt="{alt}" loading="lazy">
          <figcaption><strong>{titulo}.</strong> {pie}</figcaption>
        </figure>'''

def t(url, texto):
    """Enlace que explica un término técnico."""
    return f'<a class="termino" href="{url}" target="_blank" rel="noopener" title="Abre una explicación en otra pestaña">{texto}</a>'

MDN = 'https://developer.mozilla.org/es/docs/'

# ============================================================ INICIO
inicio = f'''
    <section class="portada">
      <div class="container">
        <div class="row align-items-center g-5">
          <div class="col-lg-6">
            <p class="text-uppercase fw-bold small mb-2" style="letter-spacing:.08em;color:#ffd75e">Colegio Integrado Yarima · Asistencia y permanencia escolar</p>
            <h1>Que ningún estudiante <span class="resaltado">deje de venir sin que nadie lo note</span></h1>
            <p class="lead mt-3">Asistencia Colyarima registra el ingreso con el carnet, sigue la asistencia hora por hora y avisa a la familia el mismo día. Cuando un estudiante empieza a faltar, activa una ruta con responsables, actas y seguimiento para evitar la deserción.</p>
            <div class="d-flex flex-wrap gap-2 mt-4">
              <a class="btn btn-demo btn-lg" href="app/index.html"><i class="bi bi-play-circle-fill"></i> Probar la aplicación</a>
              <a class="btn btn-outline-light btn-lg" href="video.html"><i class="bi bi-youtube"></i> Ver el video</a>
            </div>
          </div>
          <div class="col-lg-6">
            <img class="captura img-fluid" src="img/capturas/porteria.png" alt="Pantalla de portería con el registro de ingreso de una estudiante y los botones de novedad">
          </div>
        </div>
      </div>
    </section>

    <div class="container contenido">
      <section aria-labelledby="t-cifras" class="row g-3 text-center mb-2">
        <h2 id="t-cifras" class="visually-hidden">El colegio en cifras</h2>
        <div class="col-6 col-lg-3"><div class="tarjeta"><div class="cifra">750</div><p class="mb-0 mt-1">estudiantes aproximadamente, con proyección a 800</p></div></div>
        <div class="col-6 col-lg-3"><div class="tarjeta"><div class="cifra">7</div><p class="mb-0 mt-1">sedes: la principal y seis escuelas rurales</p></div></div>
        <div class="col-6 col-lg-3"><div class="tarjeta"><div class="cifra">7:00</div><p class="mb-0 mt-1">a. m., hora de ingreso de la jornada única</p></div></div>
        <div class="col-6 col-lg-3"><div class="tarjeta"><div class="cifra">3</div><p class="mb-0 mt-1">días hábiles para enviar una excusa</p></div></div>
      </section>

      <div class="row g-5 align-items-start">
        <div class="col-lg-7">
          <h2>Por qué hacía falta</h2>
          <p>Hoy el personal de portería anota en un libro a quien llega sin carnet, tarde o sin el uniforme completo. Al cerrar el periodo, coordinación revisa ese libro nombre por nombre para valorar el comportamiento, y en ese momento aparecen los reclamos: <span class="marca-texto">muchas familias se enteran de las anotaciones cuando la nota ya bajó</span>.</p>
          <p>Con las inasistencias pasa algo parecido. El acudiente casi nunca sabe el mismo día que su hijo no llegó, y la excusa en papel se pierde entre el bolso, la portería y la oficina.</p>
          <p>Lo más delicado es la deserción. Muchos directores de grupo no dictan todas las materias y algunos ven a sus estudiantes una vez a la semana, así que <span class="marca-texto">cuando se nota que un joven dejó de venir, ya lleva semanas por fuera</span> y no hay un registro de lo que se hizo para recuperarlo.</p>

          <h2>Qué cambia con la aplicación</h2>
          <ul class="chulos">
            <li><strong>El registro es inmediato.</strong> Portería pasa el carnet por la pistola lectora y el ingreso queda guardado con la hora exacta.</li>
            <li><strong>La familia se entera ese mismo día.</strong> Le llega un aviso neutral y ve el detalle dentro de la aplicación, donde puede marcar "enterado" y presentar descargos.</li>
            <li><strong>Coordinación deja de contar a mano.</strong> El panel suma las anotaciones por grupo y señala a quien tiene tres seguidas.</li>
            <li><strong>La deserción se ve venir.</strong> Con tres faltas seguidas se avisa a la familia, y si sigue faltando el caso pasa por el director de grupo, orientación y coordinación, con actas para imprimir y firmar.</li>
            <li><strong>Funciona aunque se caiga el internet.</strong> Los registros de portería se guardan en el equipo y se envían solos cuando vuelve la señal.</li>
          </ul>
        </div>
        <div class="col-lg-5">
          <div class="tabla-colyarima">
            <table class="table mb-0">
              <caption>Qué recibe cada persona</caption>
              <thead><tr><th scope="col">Persona</th><th scope="col">Lo que ve en la aplicación</th></tr></thead>
              <tbody>
                <tr><th scope="row">Portería</th><td>Datos del estudiante al pasar el carnet y botones de novedad</td></tr>
                <tr><th scope="row">Acudiente</th><td>Avisos del día, detalle de cada anotación y estado de sus excusas</td></tr>
                <tr><th scope="row">Coordinación</th><td>Panel del día, ruta de deserción, permisos, salidas anticipadas y remisiones</td></tr>
                <tr><th scope="row">Docente</th><td>Lista de clase, seguimientos y, si es director, el riesgo de su grupo</td></tr>
                <tr><th scope="row">Orientación escolar</th><td>Casos que llegan a su escalón, notas reservadas e informes</td></tr>
                <tr><th scope="row">Secretaría académica</th><td>Matrícula, docentes, horarios, calendario, carnets, reportes y bitácora</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <section class="mt-5" aria-labelledby="t-video">
        <h2 id="t-video">Véala funcionando</h2>
        <p>En el video el equipo explica cómo se construyó el sitio y muestra la aplicación con sus seis roles.</p>
        <div class="marco-video" data-video-principal>
          <video controls preload="metadata" playsinline muted poster="img/capturas/coordinacion.png" class="w-100 d-block" aria-label="Recorrido por la aplicación">
            <source src="media/recorrido.mp4" type="video/mp4">
            Su navegador no puede reproducir este video.
          </video>
        </div>
        <p class="mt-3"><a class="btn btn-danger btn-lg" href="https://youtu.be/0XLp6ebitZs" target="_blank" rel="noopener"><i class="bi bi-youtube"></i> Ver el video en YouTube</a></p>
      </section>

      <section class="mt-5" aria-labelledby="t-probar">
        <h2 id="t-probar">Pruébela en cuatro pasos</h2>
        <ol class="pasos">
          <li>Entre a <a href="app/index.html">la aplicación</a> y elija el rol <strong>Portería</strong>. Haga clic en uno de los códigos de prueba, como si pasara un carnet.</li>
          <li>Registre una novedad, por ejemplo "Uniforme" y luego "Medias".</li>
          <li>Cambie al rol <strong>Acudiente</strong> o <strong>Coordinación</strong> y verá el aviso y la novedad en el panel del día.</li>
          <li>Como <strong>Coordinación</strong>, abra "Ruta de deserción" y entre al expediente de Óscar Iván: ahí está todo el seguimiento y el botón para generar la remisión.</li>
        </ol>
        <div class="destacado azul"><i class="bi bi-shield-check"></i> Todos los estudiantes, acudientes y docentes de la demostración son <strong>ficticios</strong>. Los datos se guardan solo en su navegador y puede reiniciarlos cuando quiera.</div>
      </section>
    </div>'''

# ============================================================ PROYECTO
proyecto = f'''
    <div class="container contenido">
      <div class="row g-5">
        <div class="col-lg-7">
          <h2 class="mt-0">La situación en el colegio</h2>
          <p>El Colegio Integrado Yarima queda en el corregimiento de Yarima, en San Vicente de Chucurí (Santander). Es un colegio rural con jornada única, ingreso a las 7:00 a. m. y cerca de 750 estudiantes entre la sede principal y seis escuelas de vereda. El bachillerato solo se ofrece en la sede principal, así que los jóvenes de El Paraíso, Puerto Rico, Los Colorados, Las Clavellinas, Campo 50 o La Cristalina llegan cada día a pie, en moto, en bicicleta o en el bus de la línea intermunicipal, porque hoy no hay transporte escolar.</p>
          <p>En los grados superiores, el director de grupo muchas veces no dicta todas las materias, y hay directores que ven a sus estudiantes una sola vez a la semana. Así es muy difícil saber si un estudiante vino todos los días, si estuvo en todas las clases o si está evadiendo una materia. La asistencia se anota en planillas de papel que no todos los docentes llevan, y lo que pasa en portería queda en un libro que se revisa al cierre del periodo.</p>
          <p>Cuando por fin se nota la ausencia, el estudiante puede llevar semanas sin venir y la familia, muchas veces, tampoco lo sabía. A eso se suman la distancia de las veredas y la mala señal, que hacen difícil el contacto con los padres. El colegio es garante de los derechos de sus estudiantes, y para cumplir ese papel necesita datos reales, saber a tiempo quién está faltando, actuar con la familia y dejar soporte de cada paso por si hay que acudir a las autoridades.</p>
          <h3>Lo que se pierde con el libro</h3>
          <ul>
            <li>El acudiente no sabe de una anotación hasta que ve la nota de comportamiento.</li>
            <li>No queda constancia de que la familia fue informada.</li>
            <li>Las excusas en papel se extravían o llegan cuando ya pasó el plazo.</li>
            <li>Nadie sabe si un estudiante que entró por portería llegó al salón.</li>
            <li>Las llamadas y reuniones con la familia no quedan documentadas, y cuando un caso llega a la Comisaría de Familia falta el soporte.</li>
          </ul>
        </div>
        <div class="col-lg-5">
          {figura('img/capturas/coordinacion.png', 'Panel de coordinación con indicadores del día, una alerta de otra novedad y la lista de reincidencia', 'Panel del día', 'Coordinación ve en una sola pantalla lo que antes tenía que buscar en el libro.')}
        </div>
      </div>

      <h2>Objetivos</h2>
      <p><strong>Objetivo general.</strong> Desarrollar una aplicación web que controle la asistencia de los estudiantes del Colegio Integrado Yarima desde la portería hasta el salón, mantenga informada a la familia el mismo día y active una ruta de seguimiento documentada para prevenir la deserción escolar.</p>
      <p class="mb-2"><strong>Objetivos específicos:</strong></p>
      <ol>
        <li>Programar el registro de ingreso por código de barras o por nombre, con las novedades que hoy se anotan en el libro.</li>
        <li>Enviar al acudiente un aviso sin datos sensibles y guardar la constancia de que lo leyó.</li>
        <li>Permitir que la excusa llegue desde el celular con su soporte en JPG o PDF.</li>
        <li>Mostrar a coordinación los totales del día, las alertas y los casos de reincidencia.</li>
        <li>Abrir y escalar casos de inasistencia por escalones (director de grupo, orientación y coordinación), con expediente, actas para firmar y oficio de remisión a la Comisaría de Familia.</li>
        <li>Calcular un índice de riesgo de deserción con la asistencia, las señales de los docentes y el contexto del estudiante.</li>
        <li>Dar a secretaría académica la carga masiva de estudiantes desde Excel y reportes por fechas con las letras T, U y C para el cierre del periodo.</li>
        <li>Dejar la aplicación lista para funcionar sin conexión en portería.</li>
      </ol>

      <h2>Antes y después</h2>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0">
          <caption>Comparación del proceso actual con el propuesto</caption>
          <thead><tr><th scope="col">Momento</th><th scope="col">Hoy, con el libro</th><th scope="col">Con Asistencia Colyarima</th></tr></thead>
          <tbody>
            <tr><th scope="row">Llegada del estudiante</th><td>Se anota a mano solo si hay novedad</td><td>Se pasa el carnet y queda la hora de todos los ingresos</td></tr>
            <tr><th scope="row">Novedad en portería</th><td>Queda en el libro</td><td>Aviso neutral al acudiente en ese momento</td></tr>
            <tr><th scope="row">Inasistencia</th><td>La familia no se entera ese día</td><td>Al cerrar el ingreso, cada acudiente recibe el aviso</td></tr>
            <tr><th scope="row">Excusa</th><td>Papel que llega a coordinación cuando se puede</td><td>Formulario con soporte y respuesta en la aplicación</td></tr>
            <tr><th scope="row">Cierre del periodo</th><td>Revisión del libro nombre por nombre</td><td>Totales por grupo y reincidencia calculados</td></tr>
            <tr><th scope="row">Estudiante que falta varios días</th><td>Se nota tarde, a veces al final del periodo</td><td>Aviso a la familia con tres faltas seguidas y caso abierto con cinco</td></tr>
            <tr><th scope="row">Llamadas y reuniones con la familia</th><td>No quedan registradas o quedan en un cuaderno</td><td>Expediente con fecha, asistentes, compromisos y acta firmada escaneada</td></tr>
            <tr><th scope="row">Caso que no mejora</th><td>Se arma el soporte a última hora</td><td>Oficio de remisión con la cronología y las actas como anexos</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Alcance de la primera fase</h2>
      <p>Esta entrega se concentra en la asistencia y la prevención de la deserción, que es el problema que se quiere resolver primero. Lo administrativo y lo académico quedan planeados para fases posteriores.</p>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Qué incluye la primera fase</caption>
          <thead><tr><th scope="col">Función</th><th scope="col" class="text-center">Primera fase</th><th scope="col">Comentario</th></tr></thead>
          <tbody>
            <tr><td>Ingreso con carnet o por nombre</td><td class="celda-si">Sí</td><td>Con pistola lectora o teclado</td></tr>
            <tr><td>Novedades de portería y avisos al acudiente</td><td class="celda-si">Sí</td><td>Sin carnet, llegada tarde, uniforme y otra</td></tr>
            <tr><td>Excusas con soporte</td><td class="celda-si">Sí</td><td>JPG o PDF, máximo 5 MB</td></tr>
            <tr><td>Lista de clase del docente</td><td class="celda-si">Sí</td><td>Con alerta de posible evasión</td></tr>
            <tr><td>Matrícula y carga masiva desde Excel o CSV</td><td class="celda-si">Sí</td><td>Por secretaría académica, con revisión antes de guardar</td></tr>
            <tr><td>Reportes por fechas, sede y grupo</td><td class="celda-si">Sí</td><td>Planilla T, U, C; descarga en Excel o PDF</td></tr>
            <tr><td>Días sin control de ingreso por lluvia</td><td class="celda-si">Sí</td><td>No generan avisos ni inasistencias</td></tr>
            <tr><td>Ruta de prevención de la deserción</td><td class="celda-si">Sí</td><td>Escalones, expediente, actas, informe de orientación y remisión</td></tr>
            <tr><td>Índice de riesgo y tablero de cifras</td><td class="celda-si">Sí</td><td>Por sede, grupo, vereda y medio de transporte</td></tr>
            <tr><td>Calendario, docentes, carga académica y horarios</td><td class="celda-si">Sí</td><td>Periodos de 10 y 8 semanas, recesos y festivos automáticos</td></tr>
            <tr><td>Permisos, cambios de horario, comunicados y aseo</td><td class="celda-si">Sí</td><td>Los ven portería, docentes y familias</td></tr>
            <tr><td>Turnos de vigilancia y salidas anticipadas</td><td class="celda-si">Sí</td><td>Solo coordinación autoriza la salida; portería verifica la cédula</td></tr>
            <tr><td>Fotos y carnets en PVC</td><td class="celda-si">Sí</td><td>Diseño por año, código de barras con el usuario de Integra, duplicados</td></tr>
            <tr><td>Años lectivos</td><td class="celda-si">Sí</td><td>Promoción al grado siguiente y el historial queda guardado</td></tr>
            <tr><td>Trabajo sin conexión en portería</td><td class="celda-parcial">Parcial</td><td>Listo en el código; se prueba en el piloto</td></tr>
            <tr><td>Avisos por WhatsApp o mensaje de texto</td><td class="celda-no">Después</td><td>Requiere contratar el servicio</td></tr>
            <tr><td>Datos socioeconómicos (SISBÉN, víctimas, discapacidad)</td><td class="celda-no">Después</td><td>Son datos sensibles que requieren autorización del acudiente</td></tr>
            <tr><td>Certificados, contrato de matrícula y documentos de secretaría</td><td class="celda-no">Después</td><td>Fase administrativa de la plataforma</td></tr>
            <tr><td>Notas, observador y mensajería con docentes</td><td class="celda-no">Después</td><td>Futuras fases de la plataforma del colegio</td></tr>
          </tbody>
        </table>
      </div>

      <div class="row g-5 mt-1">
        <div class="col-lg-6">
          <h2>Reglas del colegio que respeta</h2>
          <ul>
            <li>Novedades de portería: <strong>sin carnet</strong>, <strong>llegada tarde</strong>, <strong>uniforme</strong> (correa, medias o uniforme incorrecto) y <strong>otra</strong>.</li>
            <li>"Otra" obliga a escribir qué pasó y llega como alerta a coordinación, que decide si es anotación, falta del manual de convivencia o si la anula con un motivo.</li>
            <li>Reincidencia: tres días de ingreso seguidos con anotación.</li>
            <li>Ruta por faltas sin excusa: 3 seguidas, aviso al acudiente; 5 seguidas u 8 en el periodo, caso del director de grupo; 10 seguidas o 12 en el periodo, orientación; 15 seguidas, coordinación, SIMPADE y remisión. Coordinación puede ajustar estas cifras si el Consejo Directivo las cambia.</li>
            <li>Las excusas las aprueban coordinación o secretaría académica. Hay tres días hábiles para enviarlas.</li>
            <li>Si el docente marca presente a alguien sin registro de portería, se reporta el ingreso y se anula el aviso de inasistencia.</li>
          </ul>
        </div>
        <div class="col-lg-6">
          <h2>Así se registra una novedad</h2>
          {video_local('clip-porteria', 'Registro en portería', 'Video corto sin audio: se pasa un carnet y se registra una novedad de uniforme.', 'img/capturas/porteria.png')}
        </div>
      </div>

      <div class="destacado verde mt-4">
        <h2 class="h5 mt-0"><i class="bi bi-shield-lock"></i> Datos de menores de edad</h2>
        <p class="mb-0">La aplicación trata datos de niños, niñas y adolescentes, así que sigue la {t('https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981', 'Ley 1581 de 2012')} de protección de datos personales. Los avisos nunca dicen el motivo de la anotación, cada rol ve solo lo que necesita y la base de datos de la versión real quedará en un hosting colombiano administrado por el colegio. En esta demostración no hay un solo dato real.</p>
      </div>
    </div>'''

# ============================================================ CÓMO FUNCIONA
como = f'''
    <div class="container contenido">
      <div class="row g-5 align-items-center">
        <div class="col-lg-6">
          <h2 class="mt-0">Un mismo registro, seis miradas</h2>
          <p>Todo empieza en portería. Cuando el docente de turno pasa el carnet, ese ingreso lo ven coordinación, el docente en su lista y, si hubo novedad, el acudiente en su celular. Nadie tiene que volver a escribir lo mismo. Si un estudiante empieza a faltar, la misma información alimenta la ruta de prevención de la deserción.</p>
          <p>En el video de la derecha se ve el recorrido completo, en el mismo orden en que se explica abajo.</p>
        </div>
        <div class="col-lg-6">
          {video_local('recorrido', 'Recorrido por la aplicación', 'Video sin audio de un minuto: portería, acudiente, coordinación y docente.', 'img/capturas/login.png')}
        </div>
      </div>

      <hr class="my-5">
      <div class="row g-5 align-items-start">
        <div class="col-lg-5 order-lg-2">{figura('img/capturas/porteria.png', 'Pantalla de portería', 'Portería', 'Campo para el código del carnet, ficha del estudiante y botones de novedad.')}</div>
        <div class="col-lg-7">
          <h2 class="mt-0"><i class="bi bi-upc-scan text-primary"></i> Portería</h2>
          <ol class="pasos">
            <li>Al empezar, el docente de turno toca su nombre. La planeación de turnos la carga coordinación para todo el periodo, y después del cierre el celador hace lo mismo, así cada registro queda a nombre de quien lo hizo.</li>
            <li>El estudiante entrega el carnet y se pasa por la pistola lectora. Si no lo trae, se busca por nombre o apellido.</li>
            <li>Aparecen la foto en grande, el nombre, el grado y la hora, para confirmar que sí es el estudiante. Si es después de la hora de entrada de su grupo, la aplicación sugiere "Llegada tarde", salvo que tenga permiso de coordinación.</li>
            <li>Si hay novedad, se toca el botón correspondiente. "Uniforme" pide decir qué falta y "Otra" exige escribir qué pasó.</li>
            <li>Terminada la entrada, se cierra el ingreso y los acudientes de quienes no llegaron reciben el aviso de inasistencia.</li>
            <li>Durante la jornada ve las salidas anticipadas autorizadas: verifica la cédula de quien recoge al estudiante y marca la hora de salida. También deja constancia cuando la familia trae un medicamento.</li>
            <li>Si llueve y no se puede revisar la entrada, marca <strong>"Día sin control"</strong>. Ese día no se envían avisos de inasistencia, la asistencia la toman los docentes en el salón y en los reportes la fecha aparece como "Lluvia".</li>
          </ol>
        </div>
      </div>

      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-4">{figura('img/capturas/acudiente.png', 'Pantalla del acudiente en un celular con un aviso de anotación', 'Acudiente', 'Vista en celular con el aviso y la opción de presentar descargos.', 330)}</div>
        <div class="col-lg-8">
          <h2 class="mt-0"><i class="bi bi-phone text-warning"></i> Acudiente</h2>
          <ol class="pasos">
            <li>Entra con el mismo usuario que ya usa en la matrícula virtual, así que no tiene que recordar otra contraseña.</li>
            <li>Ve el aviso "Anotación de convivencia registrada en portería". El detalle aparece solo dentro de la aplicación.</li>
            <li>Marca "enterado" y, si quiere, escribe sus descargos. Esa constancia es la que se consulta si hay un reclamo al final del periodo.</li>
            <li>Si su hijo faltó, envía la excusa con una foto o un PDF del soporte y sigue su estado en "Mis excusas".</li>
            <li>Si tiene varios hijos en el colegio, ve una tarjeta por cada uno y puede filtrar los avisos y las excusas de cada hijo con un botón.</li>
          </ol>
        </div>
      </div>

      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-5 order-lg-2">{figura('img/capturas/coordinacion.png', 'Panel de coordinación', 'Coordinación', 'Indicadores, alerta de otra novedad, reincidencia y excusas.')}</div>
        <div class="col-lg-7">
          <h2 class="mt-0"><i class="bi bi-clipboard-data text-danger"></i> Coordinación</h2>
          <ol class="pasos">
            <li>Abre el panel del día con el porcentaje de asistencia, los estudiantes sin ingreso, las novedades y las excusas por revisar.</li>
            <li>Atiende las alertas de "Otra novedad": la deja como anotación, la maneja como falta del manual o la anula escribiendo el motivo.</li>
            <li>Revisa la lista de reincidencia, con quienes llevan tres días seguidos con anotación.</li>
            <li>Aprueba o rechaza excusas. Al aprobar, la falta queda justificada para todos los docentes.</li>
          </ol>
        </div>
      </div>

      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-5">{figura('img/capturas/docente.png', 'Lista de clase del docente', 'Docente', 'Cada estudiante muestra si ingresó por portería o si tiene excusa.')}</div>
        <div class="col-lg-7">
          <h2 class="mt-0"><i class="bi bi-person-video3 text-success"></i> Docente</h2>
          <ol class="pasos">
            <li>Elige el grupo y la asignatura.</li>
            <li>Quien entró por portería ya aparece presente; el docente solo desmarca a quien no está en el salón.</li>
            <li>Si desmarca a alguien que sí entró al colegio, coordinación recibe una alerta de posible evasión de clase.</li>
            <li>En "Seguimientos" registra llamadas, citaciones, reuniones con la familia y llamados de atención de su materia, o marca una señal de riesgo como bajo rendimiento o una situación familiar.</li>
            <li>Si es director de grupo, ve la asistencia y el riesgo de cada estudiante, las faltas por materia, la clase de cada hora del día, su bitácora del grupo y los turnos de aseo.</li>
          </ol>
        </div>
      </div>

      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-5 order-lg-2">{figura('img/capturas/secretaria.png', 'Pantalla de secretaría académica con la lista de estudiantes', 'Secretaría académica', 'Estudiantes, carga masiva, bitácora y acceso a todos los módulos.')}</div>
        <div class="col-lg-7">
          <h2 class="mt-0"><i class="bi bi-person-gear text-primary"></i> Secretaría académica</h2>
          <ol class="pasos">
            <li>Crea, edita, retira o reactiva estudiantes, con su acudiente principal. Si el acudiente ya existe con otro hijo, queda vinculado al mismo usuario.</li>
            <li>Carga la matrícula completa desde el Excel que exporta Integra o desde la plantilla. Antes de guardar ve qué filas son nuevas, cuáles se actualizan y cuáles tienen errores.</li>
            <li>Abre la ficha de cualquier estudiante y ve lo mismo que los demás roles: ingresos, novedades, avisos con su lectura, excusas y asistencia en cada clase.</li>
            <li>Consulta el panel del día, portería, las listas de todos los docentes y la bitácora completa.</li>
            <li>Carga docentes con su código de activación, la carga académica, los directores de grupo y el horario de cada grupo, que no deja guardar cruces.</li>
            <li>Configura el calendario del año: periodos, recesos, días sin clase y jornada única. Al final del año inicia el siguiente y cada estudiante pasa de grado, sin perder el historial.</li>
            <li>Sube las fotos, diseña el carnet del año arrastrando los campos sobre el fondo y descarga un JPG por estudiante para la impresora de PVC. Lleva el control de entregas y duplicados.</li>
          </ol>
        </div>
      </div>

      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-6">{figura('img/capturas/reporte.png', 'Reporte por grupo con una fila por estudiante y las letras T, U y C por día', 'Reporte por fechas', 'Planilla por grupo con una fila por estudiante.')}</div>
        <div class="col-lg-6">
          <h2 class="mt-0"><i class="bi bi-file-earmark-bar-graph text-primary"></i> Reportes</h2>
          <p>Coordinación y secretaría sacan el mismo reporte eligiendo fechas, sede y grupo. Las novedades de portería se identifican con una letra:</p>
          <ul>
            <li><span class="letra letra-t">T</span> llegada tarde</li>
            <li><span class="letra letra-u">U</span> uniforme</li>
            <li><span class="letra letra-c">C</span> sin carnet</li>
          </ul>
          <p>Para un periodo completo se elige <strong>"Solo totales"</strong>, con cuántas tuvo cada estudiante; para pocos días, <strong>"Detalle por día"</strong>. Las otras novedades, que son disciplinarias, van en una pestaña aparte, y también hay resumen por grupo e inasistencias. Todo se descarga en Excel o se imprime.</p>
        </div>
      </div>

      <hr class="my-5">
      <h2 class="mt-0"><i class="bi bi-signpost-split text-danger"></i> La ruta de prevención de la deserción</h2>
      <p>Es el corazón de la aplicación. Cada tarde se revisa la asistencia de todos los estudiantes y, según las faltas sin excusa, el caso sube de escalón y llega a la persona que debe actuar:</p>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Escalones de la ruta</caption>
          <thead><tr><th scope="col">Escalón</th><th scope="col">Cuándo se activa</th><th scope="col">Quién actúa</th><th scope="col">Qué hace</th></tr></thead>
          <tbody>
            <tr><th scope="row">1</th><td>3 faltas seguidas sin excusa</td><td>Acudiente</td><td>Recibe un aviso urgente y un recordatorio al segundo día hábil para enviar la excusa</td></tr>
            <tr><th scope="row">2</th><td>5 seguidas u 8 en el periodo</td><td>Director de grupo</td><td>Se abre el caso; llama o se reúne con la familia y confirma dónde vive y cómo llega el estudiante</td></tr>
            <tr><th scope="row">3</th><td>10 seguidas o 12 en el periodo</td><td>Docente orientadora</td><td>Atiende al estudiante y a la familia; sus notas son reservadas</td></tr>
            <tr><th scope="row">4</th><td>15 seguidas</td><td>Coordinación</td><td>Acta de seguimiento, reporte en SIMPADE y oficio de remisión a la Comisaría de Familia, firmado por rectoría</td></tr>
          </tbody>
        </table>
      </div>
      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-6">{figura('img/capturas/expediente.png', 'Expediente de un estudiante con la escalera de la ruta, el índice de riesgo y el recorrido de seguimientos', 'Expediente del estudiante', 'La escalera, el índice de riesgo y todo lo que se ha hecho, en orden de fecha.')}</div>
        <div class="col-lg-6">
          <h3 class="mt-0">El expediente</h3>
          <p>Cada estudiante tiene un expediente con su asistencia, sus faltas día por día y el recorrido completo: llamadas, citaciones, reuniones, llamados de atención, señales de los docentes, excusas y novedades de portería. Cualquier docente que le dicte clase puede registrar un seguimiento, y el director de grupo se entera aunque no haya estado.</p>
          <p>Las reuniones llevan lista de asistentes. La aplicación genera el acta con número consecutivo y un espacio de firma para cada persona; se imprime, se firma en la reunión y luego se sube escaneada al expediente. Así el soporte tiene validez.</p>
          <h3>El índice de riesgo</h3>
          <p>Suma tres fuentes y muestra los motivos, no solo un número: la <strong>asistencia</strong> (faltas, días seguidos, evasiones y llegadas tarde), las <strong>señales de los docentes</strong> (bajo rendimiento, tareas, desmotivación, situación familiar o conflictos) y el <strong>contexto</strong> (vereda y distancia, cómo llega al colegio, extraedad y repitencia).</p>
          {video_local('clip-ruta', 'Ruta de deserción', 'Video corto sin audio: coordinación abre el expediente, marca SIMPADE y genera el oficio de remisión.', 'img/capturas/ruta.png')}
        </div>
      </div>
      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-6">{figura('img/capturas/acta.png', 'Acta de reunión con la familia lista para imprimir, con espacios de firma', 'Acta para firmar', 'Cada acta cita su fundamento legal y protege los datos del menor.')}</div>
        <div class="col-lg-6">
          <h3 class="mt-0">Respaldo legal</h3>
          <p>Las actas y el oficio de remisión citan la {t('https://www.secretariasenado.gov.co/senado/basedoc/ley_1098_2006.html', 'Ley 1098 de 2006')} (artículos 42 y 44, sobre la permanencia escolar y el reporte a las autoridades), la Ley 115 de 1994, la Ley 1620 de 2013 y el Pacto de Convivencia del colegio. El oficio lleva la cronología de inasistencias, cada acción con su fecha y las actas firmadas como anexos. El informe de orientación solo se anexa si la orientadora lo autoriza.</p>
          <h3>El tablero</h3>
          <p>Coordinación, secretaría y orientación ven las cifras por sede, grupo, vereda y medio de transporte, para saber dónde se concentran las faltas y planear acciones con datos reales.</p>
        </div>
      </div>

      <hr class="my-5">
      <h2 class="mt-0"><i class="bi bi-calendar-week text-primary"></i> La operación de cada día</h2>
      <div class="row g-5 align-items-start">
        <div class="col-lg-6">{figura('img/capturas/horario.png', 'Editor del horario semanal de un grupo con la asignatura y el docente de cada hora', 'Horario por grupo', 'Con el horario, la aplicación sabe qué clase toca a cada hora y quién debe tomar lista.')}</div>
        <div class="col-lg-6">
          <ul class="chulos">
            <li><strong>Calendario:</strong> cuatro periodos (10, 10, 10 y 8 semanas), recesos y días sin clase que cambian cada año, y festivos de Colombia calculados solos. Sin jornada única se quita la última hora de cada nivel.</li>
            <li><strong>Permisos:</strong> coordinación da permiso de uniforme o de llegada tarde, y portería y docentes lo ven antes de anotar.</li>
            <li><strong>Cambios de horario:</strong> si un grupo entra a la segunda hora o sale temprano, las familias reciben el aviso y portería no marca llegada tarde a ese grupo.</li>
            <li><strong>Comunicados:</strong> acumulativas, restaurante escolar o reuniones. Lo urgente suena al momento; lo demás llega en un solo resumen al final del día, para no saturar a las familias.</li>
            <li><strong>Salidas anticipadas:</strong> cualquier funcionario registra la llamada, solo coordinación autoriza la salida y elige con quién se va, y portería verifica la cédula. Los medicamentos los entrega la familia directamente al estudiante y queda la constancia.</li>
            <li><strong>Aseo:</strong> el director de grupo carga los turnos y la familia sabe qué días su hijo sale unos minutos más tarde.</li>
          </ul>
        </div>
      </div>
      <div class="row g-5 align-items-start mt-1">
        <div class="col-lg-6">{figura('img/capturas/carnets.png', 'Diseñador del carnet con la foto, los nombres, el grado y el código de barras sobre la tarjeta', 'Diseño del carnet', 'Los campos se arrastran sobre el fondo y el diseño queda guardado para todo el año.')}</div>
        <div class="col-lg-6">
          <h3 class="mt-0">Fotos y carnets</h3>
          <p>Secretaría sube las fotos una por una o todas a la vez, con el usuario de Integra como nombre de cada archivo. Cada año elige si el carnet es vertical u horizontal, sube el fondo del frente y del reverso y acomoda los campos. La aplicación descarga un JPG por estudiante al tamaño exacto de la tarjeta, listo para la impresora de PVC.</p>
          <p>El código de barras es el usuario de Integra, así que los carnets actuales siguen sirviendo en portería. Cada duplicado queda registrado con su motivo, y se puede ver quiénes han pedido más.</p>
        </div>
      </div>

      <h2>Quién puede hacer qué</h2>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Permisos por rol en la primera fase</caption>
          <thead><tr><th scope="col">Acción</th><th scope="col" class="text-center">Portería</th><th scope="col" class="text-center">Acudiente</th><th scope="col" class="text-center">Docente</th><th scope="col" class="text-center">Orientación</th><th scope="col" class="text-center">Coordinación</th><th scope="col" class="text-center">Secretaría</th></tr></thead>
          <tbody>
            <tr><td>Registrar ingreso y novedades</td><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-parcial">Ingreso, si no pasó por portería</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-si">Sí</td></tr>
            <tr><td>Enviar excusa</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td></tr>
            <tr><td>Aprobar excusa o justificar llegada tarde</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-si">Sí</td></tr>
            <tr><td>Tomar lista</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-parcial">Consulta</td></tr>
            <tr><td>Registrar seguimientos y señales de riesgo</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-parcial">De sus estudiantes</td><td class="celda-si">Sí</td><td class="celda-si">Sí</td><td class="celda-parcial">Llamadas</td></tr>
            <tr><td>Ver notas reservadas de orientación</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-parcial">Solo el informe que ella comparte</td><td class="celda-no">No</td></tr>
            <tr><td>Generar remisión a la Comisaría</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-parcial">Radicado</td></tr>
            <tr><td>Dar permisos y autorizar salidas</td><td class="celda-parcial">Verifica la salida</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-no">No</td></tr>
            <tr><td>Planear turnos de vigilancia</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td class="celda-parcial">Consulta</td></tr>
            <tr><td>Estudiantes, docentes, horarios, calendario y carnets</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-parcial">Calendario</td><td class="celda-si">Sí</td></tr>
            <tr><td>Cambiar datos de la ficha del estudiante</td><td class="celda-no">No</td><td class="celda-no">No, se acerca a secretaría</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-si">Sí</td></tr>
            <tr><td>Reportes, tablero y ruta de deserción</td><td class="celda-no">No</td><td class="celda-no">No</td><td class="celda-parcial">Su grupo</td><td class="celda-si">Sí</td><td class="celda-si">Sí</td><td class="celda-si">Sí</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Los colores tienen significado</h2>
      <p>Se usan los mismos colores en toda la aplicación para que nadie tenga que leer dos veces. Se eligieron con buen {t('https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum', 'contraste')} entre el texto y el fondo, y además cada estado lleva texto, no solo color.</p>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Estados y colores</caption>
          <thead><tr><th scope="col">Estado</th><th scope="col">Cómo se ve</th><th scope="col">Cuándo aparece</th></tr></thead>
          <tbody>
            <tr><td>Correcto</td><td><span class="estado ok"><i class="bi bi-check-circle-fill"></i> Ingresó</span></td><td>Ingreso registrado, excusa aprobada, acudiente enterado</td></tr>
            <tr><td>Atención</td><td><span class="estado aviso"><i class="bi bi-exclamation-circle-fill"></i> Anotación</span></td><td>Novedad de portería pendiente o en revisión</td></tr>
            <tr><td>Alerta</td><td><span class="estado alerta"><i class="bi bi-x-circle-fill"></i> Inasistencia</span></td><td>Inasistencia, reincidencia u otra novedad sin revisar</td></tr>
            <tr><td>Información</td><td><span class="estado info"><i class="bi bi-info-circle-fill"></i> Excusa</span></td><td>Excusa enviada, ingreso repetido, avisos generales</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Si se cae el internet</h2>
      <p>En Yarima la señal no siempre es estable, y portería no puede detenerse. Por eso la aplicación se instala en el equipo como una {t(MDN + 'Web/Progressive_web_apps', 'aplicación web progresiva')}: un {t(MDN + 'Web/API/Service_Worker_API', 'service worker')} guarda las pantallas para que abran sin conexión, y los ingresos y novedades quedan en una cola dentro del navegador. Cuando vuelve la señal, la cola se envía sola al servidor y cada registro lleva un identificador único para que no se duplique.</p>
    </div>'''

# ============================================================ HERRAMIENTAS
herramientas = f'''
    <div class="container contenido">
      <h2 class="mt-0">Con qué se construyó</h2>
      <p>El prototipo de la Actividad 2 ya estaba en {t(MDN + 'Web/HTML', 'HTML5')} y {t(MDN + 'Web/CSS', 'CSS3')}, así que el paso natural fue convertirlo en una aplicación con {t(MDN + 'Web/JavaScript', 'JavaScript')} y organizar el diseño con {t('https://getbootstrap.com/docs/5.3/getting-started/introduction/', 'Bootstrap 5')}. Para la versión que se instalaría en el colegio se programó una {t(MDN + 'Glossary/API', 'API')} en {t('https://www.php.net/manual/es/intro-whatis.php', 'PHP')} con base de datos {t('https://dev.mysql.com/doc/refman/8.0/en/what-is-mysql.html', 'MySQL')}.</p>

      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Herramientas usadas y para qué sirvieron</caption>
          <thead><tr><th scope="col">Herramienta</th><th scope="col">Para qué la usamos</th><th scope="col">Por qué la elegimos</th></tr></thead>
          <tbody>
            <tr><th scope="row">HTML5 y CSS3</th><td>Estructura y estilos de todas las páginas</td><td>Es la base del curso y del prototipo anterior</td></tr>
            <tr><th scope="row">Bootstrap 5.3</th><td>Rejilla adaptable, menú, botones, ventanas y avisos</td><td>Ahorra tiempo y se adapta a celular, tableta y computador</td></tr>
            <tr><th scope="row">{t('https://docs.sheetjs.com/', 'SheetJS')}</th><td>Leer el Excel de Integra y descargar los reportes en Excel</td><td>Funciona en el navegador, sin instalar Excel</td></tr>
            <tr><th scope="row">{t('https://lindell.me/JsBarcode/', 'JsBarcode')}</th><td>Dibujar el código de barras del carnet con el usuario de Integra</td><td>Genera el formato CODE128 que leen las pistolas del colegio</td></tr>
            <tr><th scope="row">{t('https://stuk.github.io/jszip/', 'JSZip')}</th><td>Empacar en un ZIP los JPG de los carnets de un grupo</td><td>Así se descargan todos de una vez para la impresora de PVC</td></tr>
            <tr><th scope="row">JavaScript</th><td>Lógica de cada rol, cálculos del panel y cola sin conexión</td><td>Corre en el navegador sin instalar nada</td></tr>
            <tr><th scope="row">PHP 8 y MySQL</th><td>API, inicio de sesión, permisos y base de datos de la versión real</td><td>Lo ofrecen casi todos los hostings colombianos a bajo costo</td></tr>
            <tr><th scope="row">Visual Studio Code</th><td>Editor de código</td><td>Gratuito y con extensiones para HTML, CSS, JavaScript y PHP</td></tr>
            <tr><th scope="row">Git y GitHub</th><td>Control de versiones y trabajo entre los dos integrantes</td><td>Guarda el historial de cambios de cada uno</td></tr>
            <tr><th scope="row">Netlify</th><td>Hosting gratuito del sitio publicado</td><td>Ver la comparación más abajo</td></tr>
          </tbody>
        </table>
      </div>

      <div class="destacado mt-4"><strong>¿Y Atom?</strong> La guía de la actividad sugiere el editor Atom, pero GitHub {t('https://github.blog/2022-06-08-sunsetting-atom/', 'lo descontinuó en diciembre de 2022')} y ya no recibe actualizaciones de seguridad. Por eso trabajamos con Visual Studio Code. {t('https://nodejs.org/es/about', 'Node.js')}, otra de las sugerencias, lo usamos solo para descargar Bootstrap y las fuentes con npm.</div>

      <h2>Cómo está organizado el código</h2>
      <p>Pensamos el código como un edificio con oficinas. El <strong>núcleo</strong> (<code>almacen.js</code>) es el edificio: maneja la sesión, el guardado y la conexión, pero no sabe nada de deserción ni de carnets. Cada tema es una <strong>oficina</strong> en su propio archivo dentro de <code>app/js/demo/</code> (portería, ruta de deserción, calendario, vigilancia, salidas, carnets…), que se registra sola en el núcleo. Las <strong>pantallas</strong> tienen cada una su archivo y solo le hablan al núcleo, nunca a una oficina directamente. Así, agregar más adelante el observador o las notas es sumar una oficina sin tocar las demás. Este estilo se conoce como {t('https://es.wikipedia.org/wiki/Programaci%C3%B3n_modular', 'programación modular')}.</p>
      <p>Además, el núcleo decide de dónde sacar los datos según el modo configurado:</p>
      <ul>
        <li><strong>Modo demostración:</strong> los datos ficticios se guardan en el {t(MDN + 'Web/API/Window/localStorage', 'almacenamiento local del navegador')}. Es la versión publicada en el hosting gratuito.</li>
        <li><strong>Modo servidor:</strong> los datos van a la API en PHP, que los guarda en MySQL. Es la versión para el colegio, con usuario y contraseña por rol.</li>
      </ul>
      {figura('img/arquitectura.png', 'Diagrama: las pantallas llaman al núcleo almacen.js, que en modo demostración reparte cada acción al módulo que le corresponde y en modo servidor la envía a la API en PHP con MySQL', 'Arquitectura de la aplicación', 'Las mismas pantallas sirven para la demostración y para la versión real; solo cambia una línea de configuración.')}

      <p>Así se ve una oficina por dentro. Cada módulo declara sus acciones y, si quiere, sus datos de ejemplo:</p>
      <div class="bloque-codigo"><button class="btn btn-sm btn-light btn-copiar" type="button"><i class="bi bi-clipboard"></i> Copiar</button>
<pre>Almacen.modulo({{
  acciones: {{
    crear_permiso(d, C) {{            // d: datos de la pantalla · C: herramientas del núcleo
      const u = C.exigir('coordinacion');   // solo coordinación da permisos
      …
    }}
  }},
  sembrar(e, C) {{ … }}               // historia de ejemplo para la demostración
}});</pre></div>

      <p>Así se ve una llamada desde la pantalla de portería. Es igual en los dos modos:</p>
      <div class="bloque-codigo"><button class="btn btn-sm btn-light btn-copiar" type="button"><i class="bi bi-clipboard"></i> Copiar</button>
<pre>const r = await Almacen.llamar('ingreso', {{
  uid: Almacen.nuevoUid(),   // identificador único: evita duplicados al sincronizar
  codigo: '20484',           // lo escribe la pistola lectora
  fecha: Almacen.hoy(),
  hora: Almacen.ahora()
}});</pre></div>

      <p>Para que el diseño se adapte al tamaño de la pantalla, cada página lleva la etiqueta {t(MDN + 'Web/HTML/Viewport_meta_tag', 'meta viewport')} y usa la {t('https://getbootstrap.com/docs/5.3/layout/grid/', 'rejilla de Bootstrap')}. En el panel de coordinación, por ejemplo, los cuatro indicadores van de a dos en el celular y en una sola fila en el computador:</p>
      <div class="bloque-codigo"><button class="btn btn-sm btn-light btn-copiar" type="button"><i class="bi bi-clipboard"></i> Copiar</button>
<pre>&lt;meta name="viewport" content="width=device-width, initial-scale=1"&gt;

&lt;div class="row g-3"&gt;
  &lt;div class="col-6 col-lg-3"&gt;…asistencia…&lt;/div&gt;
  &lt;div class="col-6 col-lg-3"&gt;…sin ingreso…&lt;/div&gt;
  &lt;div class="col-6 col-lg-3"&gt;…novedades…&lt;/div&gt;
  &lt;div class="col-6 col-lg-3"&gt;…excusas…&lt;/div&gt;
&lt;/div&gt;</pre></div>

      <h3>La base de datos</h3>
      <p>La versión con servidor ya tiene las tablas de la primera parte: sedes, grupos, estudiantes, usuarios, la relación entre estudiantes y acudientes, la asignación de docentes, horarios, ingresos, novedades, excusas, asistencia de clase, avisos, permisos y bitácora. Los módulos nuevos de la ruta de deserción y los carnets están programados en la demostración y pasarán al servidor en la siguiente etapa, cada uno con su propia migración numerada para que la base de datos crezca ordenada. Las contraseñas se guardan cifradas con {t('https://www.php.net/manual/es/function.password-hash.php', 'password_hash')} y las consultas usan {t('https://www.php.net/manual/es/book.pdo.php', 'PDO')} con parámetros, lo que evita la inyección de SQL. Esta es la tabla de ingresos:</p>
      <div class="bloque-codigo"><button class="btn btn-sm btn-light btn-copiar" type="button"><i class="bi bi-clipboard"></i> Copiar</button>
<pre>CREATE TABLE ingresos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uid CHAR(36) NOT NULL UNIQUE,          -- lo genera el equipo de portería
  estudiante_id INT NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  medio ENUM('carnet','nombre') NOT NULL DEFAULT 'carnet',
  registrado_por INT NOT NULL,
  UNIQUE KEY uq_ingreso_dia (estudiante_id, fecha)
);</pre></div>

      <h2>Elección del hosting gratuito</h2>
      <p>La actividad pide publicar el sitio en un {t(MDN + 'Learn/Common_questions/Web_mechanics/What_is_a_web_server', 'hosting')} gratuito. Comparamos cinco opciones pensando en dos cosas: que la profesora pueda abrir el enlace sin registrarse y que más adelante el colegio pueda tener la versión con base de datos.</p>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0 align-middle">
          <caption>Comparación de hostings gratuitos</caption>
          <thead><tr><th scope="col">Servicio</th><th scope="col" class="text-center">Sitio estático</th><th scope="col" class="text-center">PHP y MySQL</th><th scope="col" class="text-center">HTTPS incluido</th><th scope="col">Observación</th></tr></thead>
          <tbody>
            <tr><th scope="row">{t('https://docs.netlify.com/', 'Netlify')}</th><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td>Publica arrastrando la carpeta o desde GitHub; da una dirección propia</td></tr>
            <tr><th scope="row">{t('https://docs.github.com/es/pages', 'GitHub Pages')}</th><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td>Ya lo usamos para el wireframe de la Actividad 2</td></tr>
            <tr><th scope="row">{t('https://vercel.com/docs', 'Vercel')}</th><td class="celda-si">Sí</td><td class="celda-no">No</td><td class="celda-si">Sí</td><td>Pensado para proyectos con frameworks de JavaScript</td></tr>
            <tr><th scope="row">{t('https://firebase.google.com/docs/hosting?hl=es', 'Firebase Hosting')}</th><td class="celda-si">Sí</td><td class="celda-parcial">Otra base</td><td class="celda-si">Sí</td><td>Su base de datos no es MySQL y los datos quedan en servidores de Google</td></tr>
            <tr><th scope="row">{t('https://www.infinityfree.com/', 'InfinityFree')}</th><td class="celda-si">Sí</td><td class="celda-si">Sí</td><td class="celda-parcial">Manual</td><td>Sirve para probar la API, pero es lento y limita las peticiones</td></tr>
          </tbody>
        </table>
      </div>
      <p class="mt-3">Elegimos <strong>Netlify</strong> para la versión publicada porque el modo demostración no necesita servidor, la dirección abre sin registrarse y cada cambio se publica en segundos. La versión con PHP y MySQL se instalará en un hosting colombiano pagado por el colegio, donde los datos de los estudiantes quedan bajo su control.</p>

      <h2>Pasos que seguimos</h2>
      <ol class="pasos">
        <li>Revisamos el wireframe de la Actividad 2 y escogimos las pantallas con más uso: portería, acudiente, coordinación, docente, orientación y secretaría académica.</li>
        <li>Descargamos Bootstrap, los íconos y las fuentes con npm y los dejamos dentro del proyecto para que funcione sin internet.</li>
        <li>Programamos las pantallas y la capa de datos, primero en modo demostración.</li>
        <li>Diseñamos la base de datos y la API en PHP, y las probamos con MySQL en un computador local.</li>
        <li>Con el colegio definimos la ruta de prevención de la deserción, las reglas del Pacto de Convivencia y lo que necesita cada rol, y lo programamos por módulos.</li>
        <li>Probamos cada rol con pruebas automáticas en el navegador, en computador y en celular.</li>
        <li>Revisamos el sitio en celular y computador, la ortografía y que todos los enlaces abrieran.</li>
        <li>Publicamos la carpeta en Netlify y grabamos el video de demostración.</li>
      </ol>

      <h2>La misma aplicación en el celular</h2>
      <div class="row g-4 align-items-center">
        <div class="col-md-5 col-lg-4">{video_local('clip-acudiente', 'Vista del acudiente en celular', 'Video corto sin audio: el acudiente ve el aviso y marca enterado.', 'img/capturas/acudiente.png')}</div>
        <div class="col-md-7 col-lg-8">
          <p>Las pantallas del acudiente se diseñaron primero para celular, porque es desde donde las familias de Yarima revisan todo. Con el {t(MDN + 'Learn/CSS/CSS_layout/Responsive_Design', 'diseño adaptable')} de Bootstrap, el mismo código se acomoda a una columna en el teléfono y a varias en el computador, sin hacer dos versiones.</p>
          <p class="mb-0">El código fuente completo, con la API y el esquema de la base de datos, está en el repositorio del proyecto en GitHub.</p>
        </div>
      </div>
    </div>'''

# ============================================================ VIDEO
video = f'''
    <div class="container contenido">
      <div class="row g-5">
        <div class="col-lg-8">
          <h2 class="mt-0">Demostración del proyecto</h2>
          <div class="marco-video" data-video-principal>
            <video controls preload="metadata" playsinline muted poster="img/capturas/login.png" class="w-100 d-block" aria-label="Recorrido por la aplicación">
              <source src="media/recorrido.mp4" type="video/mp4">
              Su navegador no puede reproducir este video.
            </video>
          </div>
          <p class="mt-3"><a class="btn btn-danger btn-lg" href="https://youtu.be/0XLp6ebitZs" target="_blank" rel="noopener"><i class="bi bi-youtube"></i> Ver el video en YouTube</a></p>
          <p class="small text-secondary">Video narrado por Liliana Reina Garzón y Jean Carlos Sandoval Rosas: cómo construimos el sitio, por qué elegimos cada herramienta y la aplicación funcionando.</p>
        </div>
        <div class="col-lg-4">
          <h2 class="mt-0 h4">Qué se ve en el video</h2>
          <ol>
            <li>El problema: asistencia en papel, directores que no ven a diario a sus estudiantes y deserción que se nota tarde.</li>
            <li>Las herramientas y por qué elegimos cada una.</li>
            <li>La estructura del código por módulos y la capa de datos.</li>
            <li>La aplicación con sus seis roles, la ruta de deserción con el expediente y las actas, y los carnets.</li>
            <li>La publicación en Netlify y la versión con MySQL.</li>
          </ol>
        </div>
      </div>

      <h2>Quién explica cada parte</h2>
      <div class="table-responsive tabla-colyarima">
        <table class="table mb-0">
          <caption>Partes del video por integrante</caption>
          <thead><tr><th scope="col">Parte</th><th scope="col">Tema</th><th scope="col">Presenta</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>Problema del colegio y objetivo de la aplicación</td><td>Liliana Reina Garzón</td></tr>
            <tr><td>2</td><td>Herramientas, Bootstrap y diseño adaptable</td><td>Jean Carlos Sandoval Rosas</td></tr>
            <tr><td>3</td><td>Organización del código y base de datos</td><td>Liliana Reina Garzón</td></tr>
            <tr><td>4</td><td>Demostración de portería, acudiente, docente, coordinación, ruta de deserción, secretaría y carnets</td><td>Los dos integrantes</td></tr>
            <tr><td>5</td><td>Publicación en el hosting y cierre</td><td>Jean Carlos Sandoval Rosas</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Videos cortos por rol</h2>
      <div class="row g-4">
        <div class="col-md-4">{video_local('clip-porteria', 'Portería', 'Registro de ingreso y novedad.', 'img/capturas/porteria.png')}</div>
        <div class="col-md-4">{video_local('clip-acudiente', 'Acudiente', 'Aviso en el celular y acuse de enterado.', 'img/capturas/acudiente.png')}</div>
        <div class="col-md-4">{video_local('clip-coordinacion', 'Coordinación', 'Alerta, decisión y revisión de una excusa.', 'img/capturas/coordinacion.png')}</div>
        <div class="col-md-6 col-lg-4">{video_local('clip-ruta', 'Ruta de deserción', 'Expediente, SIMPADE y oficio de remisión.', 'img/capturas/ruta.png')}</div>
      </div>
    </div>'''

# ============================================================ EQUIPO
equipo = f'''
    <div class="container contenido">
      <h2 class="mt-0">Creadores del proyecto</h2>
      <p>Asistencia Colyarima la crearon dos estudiantes de Ingeniería de Software para el Colegio Integrado Yarima, donde nació la necesidad.</p>
      <div class="row g-4">
        <div class="col-md-6">
          <div class="tarjeta">
            <div class="d-flex align-items-center gap-3 mb-2"><span class="avatar" style="background:var(--azul)">LR</span>
              <div><h3 class="m-0">Liliana Reina Garzón</h3><span class="text-secondary">Estudiante de Ingeniería de Software</span></div></div>
          </div>
        </div>
        <div class="col-md-6">
          <div class="tarjeta">
            <div class="d-flex align-items-center gap-3 mb-2"><span class="avatar" style="background:var(--verde)">JS</span>
              <div><h3 class="m-0">Jean Carlos Sandoval Rosas</h3><span class="text-secondary">Estudiante de Ingeniería de Software</span></div></div>
          </div>
        </div>
      </div>

      <div class="row g-5 mt-1">
        <div class="col-lg-7">
          <h2>Trabajo anterior</h2>
          <p>Este sitio continúa la Actividad 2, en la que hicimos el análisis del proyecto y el <a href="https://litareina.github.io/colyarima-asistencia/" target="_blank" rel="noopener">prototipo tipo wireframe</a> con las veintisiete pantallas de la aplicación. En esta entrega programamos las que más se usan.</p>

          <h2>Uso de inteligencia artificial</h2>
          <p>Usamos Claude, de Anthropic, como apoyo para programar partes del código y revisar la redacción. Las reglas del proceso, las decisiones de diseño y la revisión de cada pantalla fueron del equipo, y en el video cada integrante explica la parte que trabajó.</p>

          <h2>Lecturas del curso</h2>
          <ul class="small">
            <li>Deaton, M. (2008). Stylin' with CSS: A designer's guide. <em>Technical Communication, 55</em>(1), 78–79.</li>
            <li>Hawley, T. (2012). The complete idiot's guide to HTML5 and CSS3. <em>Technical Communication</em>.</li>
            <li>Houser, A. (2014). How HTML5, CSS3, and JavaScript are changing the web. <em>Intercom, 61</em>.</li>
          </ul>
        </div>
        <div class="col-lg-5">
          <h2>La aplicación en acción</h2>
          {video_local('clip-coordinacion', 'Coordinación', 'Video corto sin audio: coordinación atiende una alerta y aprueba una excusa.', 'img/capturas/coordinacion.png')}
          <div class="destacado azul small"><strong>Curso:</strong> Electiva I: Diseño de Aplicaciones Web I<br><strong>Docente:</strong> Diana Marcela Toquica Rodríguez<br><strong>Programa:</strong> Ingeniería de Software, Corporación Universitaria Iberoamericana</div>
        </div>
      </div>
    </div>'''

# ============================================================ METODOLOGÍA
import json, html as _html
AGIL = json.load(open(os.path.join(RAIZ, 'fuente', 'agil.json'), encoding='utf-8'))
_e = _html.escape

def _fecha(f):
    meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    a, m, d = f.split('-'); return f'{int(d)} {meses[int(m) - 1]} {a}'

filas_hu = '\n'.join(
    f'<tr><th scope="row" class="text-nowrap">{h["id"]}</th><td>Como {_e(h["rol"])}, quiero {_e(h["quiero"])}, para {_e(h["para"])}.</td>'
    f'<td>{h["prioridad"]}</td><td>{h["puntos"]}</td><td>{h["sprint"] or "Por definir"}</td>'
    f'<td><span class="estado {"ok" if h["estado"] == "Hecho" else "gris"}">{h["estado"]}</span></td></tr>'
    for h in AGIL['historias'])
sprints_html = '\n'.join(
    f'<li><strong>{_e(s["nombre"])}</strong> <span class="text-secondary">({_fecha(s["inicio"])} a {_fecha(s["fin"])})</span><br>'
    f'{_e(s["meta"])} <em>Entrega: {_e(s["entrega"])}</em></li>' for s in AGIL['sprints'])
respaldo = json.dumps({'historias': [{'id': h['id'], 'titulo': h['quiero'], 'estado': h['estado']} for h in AGIL['historias']],
                       'errores': [{'id': x['id'], 'titulo': x['titulo'], 'estado': x['estado']} for x in AGIL['errores']]}, ensure_ascii=False)

metodologia = f"""
    <div class="container contenido">
      <div class="row g-5">
        <div class="col-lg-7">
          <h2 class="mt-0">Por qué Scrumban</h2>
          <p>Somos un equipo de dos personas que estudia y trabaja, y la persona que más conoce el problema, la secretaría académica del colegio, está dentro del equipo. Necesitábamos entregas cortas con fecha fija, porque cada actividad del curso es una entrega, y al mismo tiempo un flujo que aceptara pedidos nuevos sin esperar a que terminara el ciclo.</p>
          <p>Por eso combinamos dos {t('https://es.wikipedia.org/wiki/Scrumban', 'métodos ágiles')}: de Scrum tomamos los sprints, la planeación, la reunión diaria corta y la revisión al final; de Kanban, el tablero visible y el límite de trabajo en curso. El resultado se conoce como Scrumban.</p>
          <h2>Cómo trabajamos</h2>
          <ul class="chulos">
            <li><strong>Dueña del producto:</strong> Liliana Reina Garzón, que además es secretaria académica de Colyarima y conoce el proceso de primera mano.</li>
            <li><strong>Equipo de desarrollo y pruebas:</strong> Liliana Reina Garzón y Jean Carlos Sandoval Rosas.</li>
            <li><strong>Usuarios que prueban:</strong> docentes, acudientes y el coordinador del colegio.</li>
            <li><strong>Reuniones por llamada:</strong> revisamos el avance (qué hice, qué voy a hacer, qué me frena) y acordamos qué mejorar. En el sprint 3 hubo llamadas casi diarias del 1 al 5 de diciembre.</li>
            <li><strong>Límite de trabajo:</strong> máximo {AGIL['wip']['En curso']} tarjetas en curso y {AGIL['wip']['En pruebas']} en pruebas. Si la columna está llena, se termina algo antes de empezar otra cosa.</li>
          </ul>
        </div>
        <div class="col-lg-5">
          <h2 class="mt-0">Sprints</h2>
          <ol class="small">{sprints_html}</ol>
          <div class="destacado azul small"><strong>Seguimiento en GitHub.</strong> Las historias y los errores están en los <a href="https://github.com/{AGIL['repo']}/issues?q=is%3Aissue" target="_blank" rel="noopener">issues del repositorio</a>, agrupados por sprint en los <a href="https://github.com/{AGIL['repo']}/milestones?state=all" target="_blank" rel="noopener">hitos</a>.</div>
        </div>
      </div>

      <h2 id="t-tablero">Tablero Kanban</h2>
      <p>El tablero se lee en vivo desde GitHub. Cada tarjeta es un issue; la columna sale de su etiqueta de estado y las cerradas pasan a "Hecho".</p>
      <p class="small text-secondary" id="kanban-fuente" aria-live="polite">Cargando el tablero…</p>
      <div class="kanban" id="kanban" aria-labelledby="t-tablero"></div>
      <script type="application/json" id="kanban-respaldo">{respaldo}</script>

      <h2>Historias de usuario</h2>
      <div class="tabla-colyarima table-responsive">
        <table class="table mb-0 small">
          <caption>Backlog del producto. Los puntos estiman el esfuerzo relativo.</caption>
          <thead><tr><th scope="col">Id</th><th scope="col">Historia</th><th scope="col">Prioridad</th><th scope="col">Puntos</th><th scope="col">Sprint</th><th scope="col">Estado</th></tr></thead>
          <tbody>{filas_hu}</tbody>
        </table>
      </div>

      <div class="row g-5 mt-1">
        <div class="col-lg-6">
          <h2>Pruebas</h2>
          <p><strong>Automáticas.</strong> Antes de publicar, unos scripts con Playwright abren la aplicación en un navegador sin ventana y recorren cada rol. En el sprint 3 sumamos una revisión de accesibilidad con axe-core sobre las 21 páginas: encontró 63 fallas de contraste y, después de corregirlas, ninguna.</p>
          <p><strong>Con usuarios.</strong> El 5 de diciembre de 2026 tres personas del colegio probaron la demostración sin explicación previa: una docente registró ingresos y novedades en portería, un acudiente de 8.° envió una excusa y el coordinador revisó el tablero de asistencia y riesgo. Los tres terminaron su tarea y la encontraron clara y práctica. El coordinador pidió dos funciones nuevas, el observador del estudiante y la nota de comportamiento totalizada al final del periodo, que entraron al tablero como HU-18 y HU-19 con la etiqueta "prueba de usuario".</p>
        </div>
        <div class="col-lg-6">
          <h2>Cambios que pidió el colegio</h2>
          <ul class="small">
            <li>Editar las horas de clase, descansos y salidas, que antes estaban fijas.</li>
            <li>Marcar quién repite o no continúa antes de iniciar el año y volver a cargar el Consolidado.</li>
            <li>Cargar un fondo propio para el carnet.</li>
            <li>Activar la cuenta del acudiente sin ir al colegio.</li>
            <li>Observador del estudiante y nota de comportamiento totalizada (pedidos en la prueba con el coordinador).</li>
          </ul>
          <p class="small">Cada pedido entró como tarjeta al tablero y se atendió en el sprint siguiente, sin rehacer el plan completo.</p>
        </div>
      </div>
    </div>
    <script src="js/kanban.js"></script>"""

PAGINAS = [
    ('index.html', 'Asistencia Colyarima · Ingreso, novedades y excusas', 'Aplicación web para el control de ingreso, las novedades de portería y las excusas del Colegio Integrado Yarima.', inicio, None, None),
    ('proyecto.html', 'El proyecto · Asistencia Colyarima', 'Problema, objetivos y alcance de la primera fase de Asistencia Colyarima.', proyecto,
     ('El proyecto', 'Por qué el colegio necesita pasar el libro de portería a una aplicación y qué incluye esta primera fase.'), None),
    ('como-funciona.html', 'Cómo funciona · Asistencia Colyarima', 'Recorrido por los roles de portería, acudiente, coordinación y docente.', como,
     ('Cómo funciona', 'El recorrido de un registro desde la portería hasta el celular del acudiente, rol por rol.'), None),
    ('herramientas.html', 'Herramientas y desarrollo · Asistencia Colyarima', 'Herramientas, organización del código, base de datos y hosting gratuito del proyecto.', herramientas,
     ('Herramientas y desarrollo', 'Con qué construimos la aplicación, cómo organizamos el código y dónde la publicamos.'), 'Herramientas'),
    ('metodologia.html', 'Metodología ágil · Asistencia Colyarima', 'Cómo organizamos el proyecto con Scrumban: sprints, historias de usuario, tablero Kanban y pruebas.', metodologia,
     ('Metodología ágil', 'Cómo organizamos el trabajo con Scrumban: sprints, historias de usuario, tablero Kanban, errores y pruebas.'), 'Metodología'),
    ('video.html', 'Video de demostración · Asistencia Colyarima', 'Video en el que el equipo explica la creación del sitio y muestra la aplicación.', video,
     ('Video de demostración', 'El equipo explica cómo creó el sitio y muestra la aplicación funcionando.'), 'Video'),
    ('equipo.html', 'Equipo · Asistencia Colyarima', 'Creadores y créditos del proyecto Asistencia Colyarima.', equipo,
     ('Equipo y créditos', 'Quiénes hicimos el proyecto y qué aportó cada uno.'), 'Equipo'),
]

for archivo, titulo, desc, cuerpo, enc, miga in PAGINAS:
    with open(os.path.join(RAIZ, archivo), 'w', encoding='utf-8') as f:
        f.write(pagina(archivo, titulo, desc, cuerpo, enc, miga))
print('Páginas generadas:', len(PAGINAS))
