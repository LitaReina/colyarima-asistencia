<?php
// Copie este archivo como config.php y escriba los datos del hosting.
// config.php nunca se sube al repositorio público.
return [
    'db_host'     => 'localhost',
    'db_nombre'   => 'colyarima_asistencia',
    'db_usuario'  => 'usuario_mysql',
    'db_clave'    => 'clave_mysql',

    'zona_horaria'    => 'America/Bogota',
    'hora_ingreso'    => '07:00',   // jornada única
    'periodo_inicio'  => '2026-09-14',
    'dias_tramite_excusa' => 3,     // días hábiles para tramitar la excusa

    // Carpeta para los soportes de las excusas (fuera de la carpeta pública si el hosting lo permite).
    'carpeta_soportes' => __DIR__ . '/../soportes',
    'tamano_max_soporte' => 5 * 1024 * 1024, // 5 MB
];
