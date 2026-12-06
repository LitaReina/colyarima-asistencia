<?php
// Acciones de calendario, docentes, carga académica, horarios, novedades, aseo, carnets y activación de cuentas.
// index.php las llama desde accion_extra(); devuelven false si la acción no es de este archivo.

declare(strict_types=1);

const DIAS_SEMANA = [1 => 'lunes', 2 => 'martes', 3 => 'miércoles', 4 => 'jueves', 5 => 'viernes'];

function grupo_por_id(int $id): array {
    $st = db()->prepare('SELECT id, sede_id, nombre, director_id FROM grupos WHERE id = ?'); $st->execute([$id]);
    $g = $st->fetch();
    if (!$g) error_api('Grupo no encontrado.', 404);
    return $g;
}

/** Grupos que dirige un docente. */
function grupos_dirigidos(int $docente): array {
    $st = db()->prepare('SELECT id FROM grupos WHERE director_id = ?'); $st->execute([$docente]);
    return array_map('intval', array_column($st->fetchAll(), 'id'));
}

/** Estudiantes activos según el alcance (colegio, sede o grupo). */
function estudiantes_alcance(string $alcance, ?string $sede, ?int $grupo): array {
    $sql = "SELECT e.id FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id WHERE e.estado = 'activo'";
    $p = [];
    if ($alcance === 'sede') { $sql .= ' AND g.sede_id = ?'; $p[] = $sede; }
    if ($alcance === 'grupo') { $sql .= ' AND g.id = ?'; $p[] = $grupo; }
    $st = db()->prepare($sql); $st->execute($p);
    return array_map('intval', array_column($st->fetchAll(), 'id'));
}

function leer_alcance(array $d, array $u): array {
    $alcance = $d['alcance'] ?? 'colegio';
    if (!in_array($alcance, ['colegio', 'sede', 'grupo'], true)) error_api('Alcance no válido.');
    $sede = $alcance === 'sede' ? strtoupper(substr((string)($d['sede'] ?? ''), 0, 1)) : null;
    $grupo = $alcance === 'grupo' ? (int)($d['grupo_id'] ?? 0) : null;
    if ($alcance === 'grupo') grupo_por_id($grupo);
    // El docente solo puede dirigirse a los grupos que dirige.
    if ($u['rol'] === 'docente' && ($alcance !== 'grupo' || !in_array($grupo, grupos_dirigidos($u['id']), true))) {
        error_api('Como director de grupo solo puede publicar para su grupo.', 403);
    }
    return [$alcance, $sede, $grupo];
}

function texto_alcance(string $alcance, ?string $sede, ?int $grupo): string {
    if ($alcance === 'sede') return "la Sede $sede";
    if ($alcance === 'grupo') return 'el grado ' . grupo_por_id($grupo)['nombre'];
    return 'todo el colegio';
}

function fecha_corta(string $f): string {
    $d = new DateTime($f);
    $dias = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
    $meses = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return $dias[(int)$d->format('N')] . ' ' . (int)$d->format('j') . ' de ' . $meses[(int)$d->format('n')];
}

function hora_texto(string $h): string {
    [$hh, $mm] = array_map('intval', explode(':', $h));
    $suf = $hh < 12 ? 'a. m.' : ($hh === 12 ? 'm.' : 'p. m.');
    return ($hh > 12 ? $hh - 12 : $hh) . ':' . str_pad((string)$mm, 2, '0', STR_PAD_LEFT) . ' ' . $suf;
}

function guardar_imagen(?array $archivo, string $carpeta, string $nombre, int $max): string {
    if (!$archivo || ($archivo['error'] ?? 4) !== UPLOAD_ERR_OK) error_api('No se recibió la imagen.');
    if ($archivo['size'] > $max) error_api('La imagen es muy pesada.');
    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($archivo['tmp_name']);
    if (!in_array($tipo, ['image/jpeg', 'image/png'], true)) error_api('La imagen debe ser JPG o PNG.');
    if (!is_dir($carpeta)) mkdir($carpeta, 0750, true);
    $ruta = "$carpeta/$nombre." . ($tipo === 'image/png' ? 'png' : 'jpg');
    foreach (glob("$carpeta/$nombre.*") ?: [] as $viejo) unlink($viejo);
    if (!move_uploaded_file($archivo['tmp_name'], $ruta)) error_api('No se pudo guardar la imagen.');
    return basename($ruta);
}

function enviar_imagen(string $carpeta, string $nombre): void {
    $r = glob("$carpeta/$nombre.*");
    if (!$r) { http_response_code(404); exit; }
    header('Content-Type: ' . (str_ends_with($r[0], '.png') ? 'image/png' : 'image/jpeg'));
    header('Cache-Control: private, max-age=300');
    readfile($r[0]);
    exit;
}

/**
 * Tarea automática del día de lluvia: a la hora de corte (inicio de la 3.ª hora) avisa la
 * inasistencia de quien no apareció presente en ninguna lista. Corre una sola vez por sede y día,
 * con la primera petición que llegue después del corte (no necesita cron en el hosting).
 */
function tarea_lluvia(): void {
    $hoy = date('Y-m-d'); $ahora = date('H:i');
    $st = db()->prepare('SELECT sede_id FROM jornadas_sin_control WHERE fecha = ?'); $st->execute([$hoy]);
    foreach (array_column($st->fetchAll(), 'sede_id') as $sede) {
        $clave = "lluvia-$hoy-$sede";
        $ya = db()->prepare('SELECT 1 FROM tareas_hechas WHERE clave = ?'); $ya->execute([$clave]);
        if ($ya->fetchColumn()) continue;
        $grupos = db()->prepare('SELECT id, sede_id, nombre FROM grupos WHERE sede_id = ? AND anio = YEAR(CURDATE())'); $grupos->execute([$sede]);
        $pendiente = false; $avisados = 0;
        foreach ($grupos->fetchAll() as $g) {
            $corte = bloques_de($g['nombre'], true)['bloques'][min(2, count(bloques_de($g['nombre'], true)['bloques']) - 1)][0];
            if ($ahora < $corte) { $pendiente = true; continue; }
            $q = db()->prepare("SELECT e.id FROM estudiantes e WHERE e.grupo_id = ? AND e.estado = 'activo'
                AND NOT EXISTS (SELECT 1 FROM ingresos i WHERE i.estudiante_id = e.id AND i.fecha = ?)
                AND NOT EXISTS (SELECT 1 FROM excusas x WHERE x.estudiante_id = e.id AND x.estado = 'aprobada' AND ? BETWEEN x.desde AND x.hasta)
                AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.estudiante_id = e.id AND a.tipo = 'inasistencia' AND DATE(a.creado_en) = ?)");
            $q->execute([$g['id'], $hoy, $hoy, $hoy]);
            foreach (array_column($q->fetchAll(), 'id') as $id) {
                crear_aviso((int)$id, 'inasistencia', 'Inasistencia registrada hoy (día sin control en portería). Si llegó más tarde, el docente lo registra en clase.');
                $avisados++;
            }
        }
        if (!$pendiente) {
            db()->prepare('INSERT IGNORE INTO tareas_hechas (clave) VALUES (?)')->execute([$clave]);
            bitacora(null, 'cierre_lluvia', "Sede $sede: $avisados avisos de inasistencia");
        }
    }
}

function accion_extra(string $accion, array $d): bool {
    global $CONFIG;
    switch ($accion) {

    // ---------- Activación de cuentas (sin sesión) ----------
    case 'activar': {
        $tipo = $d['tipo'] ?? '';
        $cedula = preg_replace('/\\D/', '', (string)($d['cedula'] ?? ''));
        $clave = (string)($d['clave'] ?? '');
        if (strlen($clave) < 8 || !preg_match('/\\pL/u', $clave) || !preg_match('/\\d/', $clave)) error_api('La contraseña debe tener al menos 8 caracteres, con letras y números.');
        if (isset($d['confirmacion']) && $clave !== (string)$d['confirmacion']) error_api('Las dos contraseñas no son iguales.');
        if ($cedula === '') error_api('Escriba su número de cédula.');
        usleep(300000);
        $st = db()->prepare('SELECT id, rol, codigo_hash, clave_hash FROM usuarios WHERE documento = ? AND activo = 1'); $st->execute([$cedula]);
        $u = $st->fetch();
        // Cinco intentos fallidos con la misma cédula en 15 minutos bloquean la activación.
        $f = db()->prepare("SELECT COUNT(*) FROM bitacora WHERE accion = 'activacion_fallida' AND detalle LIKE ? AND creado_en > DATE_SUB(NOW(), INTERVAL 15 MINUTE)");
        $f->execute(['%' . $cedula]);
        if ((int)$f->fetchColumn() >= 5) error_api('Por seguridad, la activación con esta cédula quedó bloqueada. Intente en 15 minutos o acérquese a la secretaría.', 429);
        if ($tipo === 'acudiente') {
            // Cédula del acudiente + documento y fecha de nacimiento de uno de sus hijos, tal como están en la matrícula.
            $doc = preg_replace('/\\D/', '', (string)($d['documento_estudiante'] ?? ''));
            $nac = fecha_valida($d['fecha_nacimiento'] ?? null);
            $ok = false;
            if ($u) {
                $q = db()->prepare('SELECT 1 FROM estudiante_acudiente ea JOIN estudiantes e ON e.id = ea.estudiante_id WHERE ea.usuario_id = ? AND e.documento = ? AND e.fecha_nacimiento = ?');
                $q->execute([$u['id'], $doc, $nac]); $ok = (bool)$q->fetchColumn();
            }
            // El mensaje no dice cuál dato falló, para no revelar si la cédula existe.
            if (!$ok) { bitacora(null, 'activacion_fallida', "acudiente $cedula"); error_api('Los datos no coinciden con la matrícula. Revíselos o acérquese a la secretaría.', 404); }
            // Una cuenta activa no se vuelve a activar: la contraseña olvidada se restablece en secretaría.
            if ($u['clave_hash'] !== null) error_api('Esta cuenta ya está activada. Si olvidó la contraseña, la secretaría se la restablece.', 409);
        } else {
            $codigo = preg_replace('/\\D/', '', (string)($d['codigo'] ?? ''));
            if (!$u || !$u['codigo_hash'] || !password_verify($codigo, $u['codigo_hash'])) {
                bitacora(null, 'activacion_fallida', "personal $cedula"); error_api('La cédula o el código no coinciden. Pida un código nuevo en secretaría.', 404);
            }
        }
        db()->prepare('UPDATE usuarios SET clave_hash = ?, codigo_hash = NULL WHERE id = ?')->execute([password_hash($clave, PASSWORD_DEFAULT), $u['id']]);
        bitacora((int)$u['id'], 'cuenta_activada');
        responder(['ok' => true, 'usuario' => $cedula]);
    }

    // ---------- Resumen del día (banners de todas las pantallas) ----------
    case 'hoy': {
        $u = exigir();
        $hoy = date('Y-m-d');
        $info = info_dia($hoy, $u['sede_id'] ?? null);
        $nh = db()->prepare("SELECT n.id, n.fecha, n.alcance, n.sede_id AS sede, n.grupo_id, g.nombre AS grupo, n.tipo, TIME_FORMAT(n.hora,'%H:%i') AS hora, n.motivo
                             FROM novedades_horario n LEFT JOIN grupos g ON g.id = n.grupo_id WHERE n.fecha BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY) ORDER BY n.fecha");
        $nh->execute([$hoy, $hoy]);
        responder(['ok' => true, 'dia' => $info, 'novedades_horario' => $nh->fetchAll(),
                   'comunicados' => comunicados_para($u, $hoy, $hoy), 'jornadas' => jornadas_entre($hoy, $hoy)]);
    }

    // ---------- Calendario ----------
    case 'calendario': {
        exigir();
        $anio = (int)($_GET['anio'] ?? date('Y'));
        $p = db()->prepare('SELECT id, numero, inicio, fin, jornada_unica FROM periodos WHERE anio = ? ORDER BY numero'); $p->execute([$anio]);
        $s = db()->prepare('SELECT id, desde, hasta, tipo, motivo, sede_id FROM dias_sin_clase WHERE YEAR(desde) = ? OR YEAR(hasta) = ? ORDER BY desde'); $s->execute([$anio, $anio]);
        $fest = []; foreach (festivos($anio) as $f => $n) $fest[] = ['fecha' => $f, 'nombre' => $n];
        responder(['ok' => true, 'anio' => $anio, 'periodos' => $p->fetchAll(), 'dias_sin_clase' => $s->fetchAll(),
                   'festivos' => $fest, 'bloques' => ajuste('bloques', bloques_defecto())]);
    }

    case 'guardar_periodo': {
        $u = exigir('secretaria');
        $anio = (int)($d['anio'] ?? date('Y')); $num = entero($d, 'numero');
        if ($num < 1 || $num > 4) error_api('El periodo debe ser del 1 al 4.');
        $ini = fecha_valida($d['inicio'] ?? null); $fin = fecha_valida($d['fin'] ?? null);
        if ($fin < $ini) error_api('La fecha final no puede ser anterior a la inicial.');
        db()->prepare('INSERT INTO periodos (anio, numero, inicio, fin, jornada_unica) VALUES (?,?,?,?,?)
                       ON DUPLICATE KEY UPDATE inicio = VALUES(inicio), fin = VALUES(fin), jornada_unica = VALUES(jornada_unica)')
            ->execute([$anio, $num, $ini, $fin, empty($d['jornada_unica']) ? 0 : 1]);
        bitacora($u['id'], 'periodo', "$anio P$num: $ini a $fin");
        responder(['ok' => true]);
    }

    case 'agregar_dia_sin_clase': {
        $u = exigir('secretaria', 'coordinacion');
        $desde = fecha_valida($d['desde'] ?? null); $hasta = fecha_valida($d['hasta'] ?? $desde);
        if ($hasta < $desde) error_api('La fecha final no puede ser anterior a la inicial.');
        $tipo = ($d['tipo'] ?? '') === 'receso' ? 'receso' : 'sin_clase';
        $motivo = texto($d, 'motivo', 200);
        $sede = !empty($d['sede']) ? strtoupper(substr((string)$d['sede'], 0, 1)) : null;
        db()->prepare('INSERT INTO dias_sin_clase (desde, hasta, tipo, motivo, sede_id, creado_por) VALUES (?,?,?,?,?,?)')
            ->execute([$desde, $hasta, $tipo, $motivo, $sede, $u['id']]);
        // Aviso a los acudientes si es un día sin clase próximo.
        if ($tipo === 'sin_clase' && !empty($d['avisar'])) {
            $texto = "No hay clase el " . fecha_corta($desde) . ($hasta !== $desde ? ' al ' . fecha_corta($hasta) : '') . ": $motivo.";
            foreach (estudiantes_alcance($sede ? 'sede' : 'colegio', $sede, null) as $e) crear_aviso($e, 'horario', $texto);
        }
        bitacora($u['id'], 'dia_sin_clase', "$desde a $hasta: $motivo");
        responder(['ok' => true]);
    }

    case 'borrar_dia_sin_clase': {
        $u = exigir('secretaria', 'coordinacion');
        db()->prepare('DELETE FROM dias_sin_clase WHERE id = ?')->execute([entero($d, 'id')]);
        bitacora($u['id'], 'borra_dia_sin_clase', (string)$d['id']);
        responder(['ok' => true]);
    }

    case 'guardar_bloques': {
        $u = exigir('secretaria');
        $b = $d['bloques'] ?? null;
        if (!is_array($b) || !isset($b['secundaria'], $b['primaria'], $b['preescolar'])) error_api('Bloques no válidos.');
        db()->prepare('INSERT INTO ajustes (clave, valor) VALUES (?,?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)')
            ->execute(['bloques', json_encode($b, JSON_UNESCAPED_UNICODE)]);
        bitacora($u['id'], 'bloques');
        responder(['ok' => true]);
    }

    // ---------- Docentes ----------
    case 'docentes_admin': {
        exigir('secretaria');
        $r = db()->query("SELECT u.id, u.nombre, u.documento, u.sede_id AS sede, u.telefono, u.correo, u.activo,
                                 u.clave_hash IS NOT NULL AS activada, u.codigo_hash IS NOT NULL AS codigo_pendiente,
                                 (SELECT GROUP_CONCAT(g.nombre ORDER BY g.nombre SEPARATOR ', ') FROM grupos g WHERE g.director_id = u.id) AS dirige,
                                 (SELECT COALESCE(SUM(intensidad),0) FROM docente_grupo dg WHERE dg.usuario_id = u.id) AS horas
                          FROM usuarios u WHERE u.rol = 'docente' ORDER BY u.nombre")->fetchAll();
        responder(['ok' => true, 'docentes' => $r]);
    }

    case 'guardar_docente':
    case 'importar_docentes': {
        $u = exigir('secretaria');
        $filas = $accion === 'importar_docentes' ? ($d['filas'] ?? []) : [$d];
        $creados = 0; $actualizados = 0; $errores = []; $codigos = [];
        foreach ($filas as $i => $f) {
            try {
                $doc = preg_replace('/\\D/', '', (string)($f['documento'] ?? ''));
                if (strlen($doc) < 5) error_api('Cédula no válida.');
                $nombre = trim((string)($f['nombre'] ?? ''));
                if ($nombre === '') error_api('Falta el nombre.');
                $sede = !empty($f['sede']) ? strtoupper(substr(preg_replace('/^SEDE\\s+/i', '', (string)$f['sede']), 0, 1)) : null;
                $st = db()->prepare('SELECT id, rol FROM usuarios WHERE documento = ?'); $st->execute([$doc]);
                $ex = $st->fetch();
                if ($ex) {
                    // Si ya existía como acudiente, pasa a ser docente y conserva su vínculo con sus hijos.
                    db()->prepare("UPDATE usuarios SET nombre = ?, rol = 'docente', sede_id = ?, telefono = COALESCE(?, telefono), correo = COALESCE(?, correo) WHERE id = ?")
                        ->execute([$nombre, $sede, ($f['telefono'] ?? '') ?: null, ($f['correo'] ?? '') ?: null, $ex['id']]);
                    $actualizados++;
                } else {
                    $codigo = (string)random_int(100000, 999999);
                    db()->prepare("INSERT INTO usuarios (usuario, nombre, rol, sede_id, telefono, correo, documento, codigo_hash) VALUES (?,?,'docente',?,?,?,?,?)")
                        ->execute([$doc, $nombre, $sede, ($f['telefono'] ?? '') ?: null, ($f['correo'] ?? '') ?: null, $doc, password_hash($codigo, PASSWORD_DEFAULT)]);
                    $codigos[] = ['nombre' => $nombre, 'documento' => $doc, 'codigo' => $codigo];
                    $creados++;
                }
            } catch (ErrorApi $e) { $errores[] = ['fila' => $f['_fila'] ?? $i + 2, 'error' => $e->getMessage()]; }
        }
        bitacora($u['id'], 'docentes', "$creados creados, $actualizados actualizados");
        responder(['ok' => true, 'creados' => $creados, 'actualizados' => $actualizados, 'errores' => $errores, 'codigos' => $codigos]);
    }

    case 'restablecer_acceso': {
        $u = exigir('secretaria');
        $id = entero($d, 'usuario_id');
        $st = db()->prepare('SELECT id, rol, nombre, documento FROM usuarios WHERE id = ?'); $st->execute([$id]);
        $x = $st->fetch();
        if (!$x) error_api('Usuario no encontrado.', 404);
        $codigo = null;
        if ($x['rol'] === 'acudiente') {
            db()->prepare('UPDATE usuarios SET clave_hash = NULL WHERE id = ?')->execute([$id]);
        } else {
            $codigo = (string)random_int(100000, 999999);
            db()->prepare('UPDATE usuarios SET clave_hash = NULL, codigo_hash = ? WHERE id = ?')->execute([password_hash($codigo, PASSWORD_DEFAULT), $id]);
        }
        bitacora($u['id'], 'restablece_acceso', $x['nombre']);
        responder(['ok' => true, 'codigo' => $codigo, 'nombre' => $x['nombre'], 'documento' => $x['documento']]);
    }

    // ---------- Carga académica ----------
    case 'carga': {
        exigir('secretaria', 'coordinacion');
        $r = db()->query("SELECT dg.usuario_id AS docente_id, u.nombre AS docente, dg.grupo_id, g.nombre AS grupo, g.sede_id AS sede, dg.asignatura, dg.intensidad,
                                 (SELECT COUNT(*) FROM horario h WHERE h.grupo_id = dg.grupo_id AND h.docente_id = dg.usuario_id AND h.asignatura = dg.asignatura) AS en_horario
                          FROM docente_grupo dg JOIN usuarios u ON u.id = dg.usuario_id JOIN grupos g ON g.id = dg.grupo_id
                          ORDER BY g.sede_id, g.nombre, dg.asignatura")->fetchAll();
        $g = db()->query('SELECT g.id, g.nombre, g.sede_id AS sede, g.director_id, u.nombre AS director FROM grupos g LEFT JOIN usuarios u ON u.id = g.director_id WHERE g.anio = YEAR(CURDATE()) ORDER BY g.sede_id, g.nombre')->fetchAll();
        responder(['ok' => true, 'carga' => $r, 'grupos' => $g]);
    }

    case 'guardar_carga':
    case 'importar_carga': {
        $u = exigir('secretaria');
        $filas = $accion === 'importar_carga' ? ($d['filas'] ?? []) : [$d];
        $ok = 0; $errores = [];
        foreach ($filas as $i => $f) {
            try {
                $doc = preg_replace('/\\D/', '', (string)($f['documento_docente'] ?? ''));
                $st = db()->prepare("SELECT id FROM usuarios WHERE documento = ? AND rol = 'docente'"); $st->execute([$doc]);
                $docente = (int)($f['docente_id'] ?? 0) ?: (int)$st->fetchColumn();
                if (!$docente) error_api("No hay un docente con la cédula $doc.");
                $grupo = (int)($f['grupo_id'] ?? 0);
                if (!$grupo) {
                    $sede = strtoupper(substr(preg_replace('/^SEDE\\s+/i', '', (string)($f['sede'] ?? '')), 0, 1));
                    $q = db()->prepare('SELECT id FROM grupos WHERE sede_id = ? AND nombre = ? AND anio = YEAR(CURDATE())');
                    $q->execute([$sede, str_replace(['º', ' '], ['°', ''], trim((string)($f['grupo'] ?? '')))]);
                    $grupo = (int)$q->fetchColumn();
                    if (!$grupo) error_api('El grupo "' . ($f['grupo'] ?? '') . '" de la sede ' . $sede . ' no existe.');
                }
                $asig = trim((string)($f['asignatura'] ?? ''));
                if ($asig === '') error_api('Falta la asignatura.');
                $horas = max(1, min(20, (int)($f['intensidad'] ?? 1)));
                db()->prepare('INSERT INTO docente_grupo (usuario_id, grupo_id, asignatura, intensidad) VALUES (?,?,?,?)
                               ON DUPLICATE KEY UPDATE intensidad = VALUES(intensidad)')->execute([$docente, $grupo, mb_substr($asig, 0, 60), $horas]);
                if (!empty($f['director'])) db()->prepare('UPDATE grupos SET director_id = ? WHERE id = ?')->execute([$docente, $grupo]);
                $ok++;
            } catch (ErrorApi $e) { $errores[] = ['fila' => $f['_fila'] ?? $i + 2, 'error' => $e->getMessage()]; }
        }
        bitacora($u['id'], 'carga_academica', "$ok asignaciones");
        responder(['ok' => true, 'guardadas' => $ok, 'errores' => $errores]);
    }

    case 'borrar_carga': {
        $u = exigir('secretaria');
        db()->prepare('DELETE FROM docente_grupo WHERE usuario_id = ? AND grupo_id = ? AND asignatura = ?')
            ->execute([entero($d, 'docente_id'), entero($d, 'grupo_id'), (string)($d['asignatura'] ?? '')]);
        db()->prepare('DELETE FROM horario WHERE docente_id = ? AND grupo_id = ? AND asignatura = ?')
            ->execute([(int)$d['docente_id'], (int)$d['grupo_id'], (string)$d['asignatura']]);
        bitacora($u['id'], 'borra_carga', $d['asignatura'] ?? '');
        responder(['ok' => true]);
    }

    case 'asignar_director': {
        $u = exigir('secretaria');
        $g = entero($d, 'grupo_id'); $doc = (int)($d['docente_id'] ?? 0) ?: null;
        db()->prepare('UPDATE grupos SET director_id = ? WHERE id = ?')->execute([$doc, $g]);
        bitacora($u['id'], 'director_grupo', "grupo $g");
        responder(['ok' => true]);
    }

    // ---------- Horario por grupo ----------
    case 'horario_grupo': {
        exigir();
        $g = grupo_por_id((int)($_GET['grupo_id'] ?? $d['grupo_id'] ?? 0));
        $h = db()->prepare('SELECT h.dia, h.bloque, h.asignatura, h.docente_id, u.nombre AS docente FROM horario h JOIN usuarios u ON u.id = h.docente_id WHERE h.grupo_id = ?');
        $h->execute([$g['id']]);
        $c = db()->prepare('SELECT dg.usuario_id AS docente_id, u.nombre AS docente, dg.asignatura, dg.intensidad FROM docente_grupo dg JOIN usuarios u ON u.id = dg.usuario_id WHERE dg.grupo_id = ? ORDER BY dg.asignatura');
        $c->execute([$g['id']]);
        responder(['ok' => true, 'grupo' => $g, 'nivel' => nivel_de($g['nombre']), 'bloques' => bloques_de($g['nombre'], true), 'celdas' => $h->fetchAll(), 'carga' => $c->fetchAll()]);
    }

    case 'guardar_horario': {
        $u = exigir('secretaria');
        $g = grupo_por_id(entero($d, 'grupo_id'));
        $celdas = $d['celdas'] ?? [];
        if (!is_array($celdas)) error_api('Horario no válido.');
        db()->beginTransaction();
        db()->prepare('DELETE FROM horario WHERE grupo_id = ?')->execute([$g['id']]);
        $ins = db()->prepare('INSERT INTO horario (grupo_id, dia, bloque, asignatura, docente_id) VALUES (?,?,?,?,?)');
        $cruce = db()->prepare('SELECT g.nombre FROM horario h JOIN grupos g ON g.id = h.grupo_id WHERE h.docente_id = ? AND h.dia = ? AND h.bloque = ? AND h.grupo_id <> ?');
        $cruces = [];
        foreach ($celdas as $c) {
            $dia = (int)$c['dia']; $bl = (int)$c['bloque']; $doc = (int)$c['docente_id'];
            if ($dia < 1 || $dia > 5 || $bl < 1 || $bl > 7 || !$doc) continue;
            $cruce->execute([$doc, $dia, $bl, $g['id']]);
            if ($otro = $cruce->fetchColumn()) $cruces[] = DIAS_SEMANA[$dia] . " hora $bl: el docente ya tiene clase en $otro";
            $ins->execute([$g['id'], $dia, $bl, mb_substr((string)$c['asignatura'], 0, 60), $doc]);
        }
        if ($cruces) { db()->rollBack(); error_api('Hay cruces de horario: ' . implode('; ', array_slice($cruces, 0, 4)) . '.'); }
        db()->commit();
        bitacora($u['id'], 'horario', $g['nombre']);
        responder(['ok' => true]);
    }

    // ---------- Novedades de horario (entra tarde, sale temprano, sin jornada única) ----------
    case 'crear_novedad_horario': {
        $u = exigir('secretaria', 'coordinacion');
        [$alcance, $sede, $grupo] = leer_alcance($d, $u);
        $fecha = fecha_valida($d['fecha'] ?? null);
        if ($fecha < date('Y-m-d')) error_api('La fecha no puede ser anterior a hoy.');
        $tipo = $d['tipo'] ?? '';
        if (!in_array($tipo, ['ingreso_tarde', 'salida_temprano', 'sin_jornada_unica'], true)) error_api('Tipo no válido.');
        $hora = $tipo === 'sin_jornada_unica' ? null : hora_valida($d['hora'] ?? null);
        $motivo = texto($d, 'motivo', 200);
        db()->prepare('INSERT INTO novedades_horario (fecha, alcance, sede_id, grupo_id, tipo, hora, motivo, creado_por) VALUES (?,?,?,?,?,?,?,?)')
            ->execute([$fecha, $alcance, $sede, $grupo, $tipo, $hora, $motivo, $u['id']]);
        $quien = texto_alcance($alcance, $sede, $grupo);
        $texto = match ($tipo) {
            'ingreso_tarde' => 'El ' . fecha_corta($fecha) . ", $quien ingresa a las " . hora_texto(substr($hora, 0, 5)) . ". Motivo: $motivo.",
            'salida_temprano' => 'El ' . fecha_corta($fecha) . ", $quien sale a las " . hora_texto(substr($hora, 0, 5)) . ". Motivo: $motivo.",
            default => 'El ' . fecha_corta($fecha) . ", $quien no tiene jornada única: sale una hora antes. Motivo: $motivo.",
        };
        $n = 0;
        if (empty($d['no_avisar'])) foreach (estudiantes_alcance($alcance, $sede, $grupo) as $e) { crear_aviso($e, 'horario', $texto); $n++; }
        bitacora($u['id'], 'novedad_horario', $texto);
        responder(['ok' => true, 'avisados' => $n]);
    }

    case 'novedades_horario': {
        exigir();
        $desde = fecha_valida($_GET['desde'] ?? date('Y-m-d')); $hasta = fecha_valida($_GET['hasta'] ?? date('Y-m-d', strtotime('+30 days')));
        $st = db()->prepare("SELECT n.id, n.fecha, n.alcance, n.sede_id AS sede, g.nombre AS grupo, n.tipo, TIME_FORMAT(n.hora,'%H:%i') AS hora, n.motivo, u.nombre AS creado_por
                             FROM novedades_horario n LEFT JOIN grupos g ON g.id = n.grupo_id JOIN usuarios u ON u.id = n.creado_por
                             WHERE n.fecha BETWEEN ? AND ? ORDER BY n.fecha");
        $st->execute([$desde, $hasta]);
        responder(['ok' => true, 'novedades' => $st->fetchAll()]);
    }

    case 'borrar_novedad_horario': {
        $u = exigir('secretaria', 'coordinacion');
        db()->prepare('DELETE FROM novedades_horario WHERE id = ?')->execute([entero($d, 'id')]);
        bitacora($u['id'], 'borra_novedad_horario', (string)$d['id']);
        responder(['ok' => true]);
    }

    // ---------- Novedades del día (comunicados) ----------
    case 'crear_comunicado': {
        $u = exigir('secretaria', 'coordinacion', 'docente');
        [$alcance, $sede, $grupo] = leer_alcance($d, $u);
        $fecha = fecha_valida($d['fecha'] ?? null);
        $titulo = texto($d, 'titulo', 120); $txt = texto($d, 'texto', 800);
        db()->prepare('INSERT INTO comunicados (fecha, alcance, sede_id, grupo_id, titulo, texto, creado_por) VALUES (?,?,?,?,?,?,?)')
            ->execute([$fecha, $alcance, $sede, $grupo, $titulo, $txt, $u['id']]);
        $id = (int)db()->lastInsertId(); $n = 0;
        if (!empty($d['avisar'])) foreach (estudiantes_alcance($alcance, $sede, $grupo) as $e) { crear_aviso($e, 'general', "$titulo: $txt", $id); $n++; }
        bitacora($u['id'], 'comunicado', $titulo);
        responder(['ok' => true, 'avisados' => $n]);
    }

    case 'comunicados': {
        $u = exigir();
        $desde = fecha_valida($_GET['desde'] ?? date('Y-m-d', strtotime('-7 days')));
        $hasta = fecha_valida($_GET['hasta'] ?? date('Y-m-d', strtotime('+30 days')));
        responder(['ok' => true, 'comunicados' => comunicados_para($u, $desde, $hasta)]);
    }

    case 'borrar_comunicado': {
        $u = exigir('secretaria', 'coordinacion', 'docente');
        $st = db()->prepare('SELECT creado_por FROM comunicados WHERE id = ?'); $st->execute([entero($d, 'id')]);
        $autor = (int)$st->fetchColumn();
        if ($u['rol'] === 'docente' && $autor !== $u['id']) error_api('Solo puede borrar lo que usted publicó.', 403);
        db()->prepare('DELETE FROM comunicados WHERE id = ?')->execute([(int)$d['id']]);
        bitacora($u['id'], 'borra_comunicado', (string)$d['id']);
        responder(['ok' => true]);
    }

    // ---------- Turnos de aseo (director de grupo) ----------
    case 'aseo_grupo': {
        $u = exigir('docente', 'secretaria', 'coordinacion');
        $g = grupo_por_id((int)($_GET['grupo_id'] ?? 0));
        if ($u['rol'] === 'docente' && (int)$g['director_id'] !== $u['id']) error_api('Solo el director de grupo maneja el aseo.', 403);
        $e = db()->prepare("SELECT id, nombres, apellidos FROM estudiantes WHERE grupo_id = ? AND estado = 'activo' ORDER BY apellidos, nombres"); $e->execute([$g['id']]);
        $a = db()->prepare('SELECT dia, estudiante_id FROM aseo WHERE grupo_id = ?'); $a->execute([$g['id']]);
        responder(['ok' => true, 'grupo' => $g, 'estudiantes' => $e->fetchAll(), 'turnos' => $a->fetchAll()]);
    }

    case 'guardar_aseo': {
        $u = exigir('docente', 'secretaria');
        $g = grupo_por_id(entero($d, 'grupo_id'));
        if ($u['rol'] === 'docente' && (int)$g['director_id'] !== $u['id']) error_api('Solo el director de grupo maneja el aseo.', 403);
        $turnos = (array)($d['turnos'] ?? []);
        db()->beginTransaction();
        db()->prepare('DELETE FROM aseo WHERE grupo_id = ?')->execute([$g['id']]);
        $ins = db()->prepare('INSERT IGNORE INTO aseo (grupo_id, dia, estudiante_id) SELECT ?, ?, id FROM estudiantes WHERE id = ? AND grupo_id = ?');
        $por_est = [];
        foreach ($turnos as $t) {
            $dia = (int)$t['dia']; $est = (int)$t['estudiante_id'];
            if ($dia < 1 || $dia > 5) continue;
            $ins->execute([$g['id'], $dia, $est, $g['id']]);
            $por_est[$est][] = DIAS_SEMANA[$dia];
        }
        db()->commit();
        if (!empty($d['avisar'])) foreach ($por_est as $est => $dias) {
            crear_aviso($est, 'aseo', 'Turno de aseo del salón: ' . implode(' y ', $dias) . '. Ese día puede salir unos minutos más tarde.');
        }
        bitacora($u['id'], 'aseo', $g['nombre']);
        responder(['ok' => true]);
    }

    // ---------- Permisos y excusa por llegada tarde ----------
    case 'crear_permiso': {
        $u = exigir('coordinacion', 'secretaria');
        $est = entero($d, 'estudiante_id');
        $tipo = ($d['tipo'] ?? '') === 'llegada_tarde' ? 'llegada_tarde' : 'uniforme';
        $desde = fecha_valida($d['desde'] ?? null); $hasta = fecha_valida($d['hasta'] ?? $desde);
        if ($hasta < $desde) error_api('La fecha final no puede ser anterior a la inicial.');
        $hora = $tipo === 'llegada_tarde' ? hora_valida($d['hora'] ?? null) : null;
        $motivo = texto($d, 'motivo', 200);
        db()->prepare('INSERT INTO permisos (estudiante_id, tipo, desde, hasta, hora, motivo, creado_por) VALUES (?,?,?,?,?,?,?)')
            ->execute([$est, $tipo, $desde, $hasta, $hora, $motivo, $u['id']]);
        crear_aviso($est, 'general', ($tipo === 'uniforme' ? 'Permiso de uniforme' : 'Permiso para llegar hasta las ' . hora_texto(substr($hora, 0, 5)))
            . ' del ' . fecha_corta($desde) . ($hasta !== $desde ? ' al ' . fecha_corta($hasta) : '') . ". Motivo: $motivo.");
        bitacora($u['id'], 'permiso', "$est: $tipo $desde a $hasta");
        responder(['ok' => true]);
    }

    case 'permisos': {
        exigir();
        $fecha = fecha_valida($_GET['fecha'] ?? null);
        $todos = !empty($_GET['todos']);
        $st = db()->prepare("SELECT p.id, p.estudiante_id, e.nombres, e.apellidos, g.nombre AS grupo, p.tipo, p.desde, p.hasta, TIME_FORMAT(p.hora,'%H:%i') AS hora, p.motivo, u.nombre AS autorizo
                             FROM permisos p JOIN estudiantes e ON e.id = p.estudiante_id JOIN grupos g ON g.id = e.grupo_id JOIN usuarios u ON u.id = p.creado_por
                             WHERE " . ($todos ? 'p.hasta >= ?' : '? BETWEEN p.desde AND p.hasta') . ' ORDER BY p.desde DESC');
        $st->execute([$fecha]);
        responder(['ok' => true, 'permisos' => $st->fetchAll()]);
    }

    case 'borrar_permiso': {
        $u = exigir('coordinacion', 'secretaria');
        db()->prepare('DELETE FROM permisos WHERE id = ?')->execute([entero($d, 'id')]);
        bitacora($u['id'], 'borra_permiso', (string)$d['id']);
        responder(['ok' => true]);
    }

    case 'justificar_novedad': {
        $u = exigir('coordinacion', 'secretaria');
        $id = entero($d, 'id');
        $motivo = texto($d, 'motivo', 300);
        $st = db()->prepare("SELECT estudiante_id, tipo FROM novedades WHERE id = ?"); $st->execute([$id]);
        $n = $st->fetch();
        if (!$n) error_api('Novedad no encontrada.', 404);
        if ($n['tipo'] !== 'tarde') error_api('Solo se justifican las llegadas tarde; las demás se deciden como anotación o se anulan.');
        db()->prepare("UPDATE novedades SET estado = 'justificada', motivo_decision = ?, decidido_por = ? WHERE id = ?")->execute([$motivo, $u['id'], $id]);
        crear_aviso((int)$n['estudiante_id'], 'excusa', 'La llegada tarde quedó justificada.', $id);
        bitacora($u['id'], 'justifica_tarde', "$id: $motivo");
        responder(['ok' => true]);
    }

    // ---------- Carnets ----------
    case 'subir_foto': {
        $u = exigir('secretaria');
        $id = entero($d, 'estudiante_id');
        guardar_imagen($_FILES['foto'] ?? null, $CONFIG['carpeta_soportes'] . '/../fotos', "e$id", 3 * 1024 * 1024);
        bitacora($u['id'], 'foto', (string)$id);
        responder(['ok' => true]);
    }
    case 'foto': {
        exigir('secretaria', 'coordinacion', 'porteria');
        enviar_imagen($CONFIG['carpeta_soportes'] . '/../fotos', 'e' . (int)($_GET['id'] ?? 0));
    }
    case 'subir_reverso': {
        $u = exigir('secretaria');
        guardar_imagen($_FILES['reverso'] ?? null, $CONFIG['carpeta_soportes'] . '/../fotos', 'reverso', 5 * 1024 * 1024);
        bitacora($u['id'], 'reverso_carnet');
        responder(['ok' => true]);
    }
    case 'reverso': {
        exigir('secretaria');
        enviar_imagen($CONFIG['carpeta_soportes'] . '/../fotos', 'reverso');
    }
    case 'carnets_datos': {
        exigir('secretaria');
        $g = (int)($_GET['grupo_id'] ?? 0);
        $st = db()->prepare("SELECT e.id, e.codigo, e.documento, e.nombres, e.apellidos, g.nombre AS grupo, g.sede_id AS sede, s.nombre AS sede_nombre
                             FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id JOIN sedes s ON s.id = g.sede_id
                             WHERE e.estado = 'activo' AND (? = 0 OR g.id = ?) ORDER BY g.sede_id, g.nombre, e.apellidos");
        $st->execute([$g, $g]);
        $carpeta = $CONFIG['carpeta_soportes'] . '/../fotos';
        $lista = array_map(fn($e) => $e + ['tiene_foto' => (bool)glob("$carpeta/e{$e['id']}.*")], $st->fetchAll());
        responder(['ok' => true, 'estudiantes' => $lista, 'tiene_reverso' => (bool)glob("$carpeta/reverso.*")]);
    }

    default:
        return false;
    }
}

/** Comunicados que le corresponden a un usuario entre dos fechas. */
function comunicados_para(array $u, string $desde, string $hasta): array {
    $sql = "SELECT c.id, c.fecha, c.alcance, c.sede_id AS sede, g.nombre AS grupo, c.titulo, c.texto, us.nombre AS autor, c.creado_por
            FROM comunicados c LEFT JOIN grupos g ON g.id = c.grupo_id JOIN usuarios us ON us.id = c.creado_por
            WHERE c.fecha BETWEEN ? AND ?";
    $p = [$desde, $hasta];
    if ($u['rol'] === 'acudiente') {
        $sql .= " AND (c.alcance = 'colegio' OR EXISTS (SELECT 1 FROM estudiante_acudiente ea JOIN estudiantes e ON e.id = ea.estudiante_id JOIN grupos gg ON gg.id = e.grupo_id
                  WHERE ea.usuario_id = ? AND ((c.alcance = 'sede' AND gg.sede_id = c.sede_id) OR (c.alcance = 'grupo' AND gg.id = c.grupo_id))))";
        $p[] = $u['id'];
    } elseif (in_array($u['rol'], ['docente', 'porteria'], true) && $u['sede_id']) {
        $sql .= " AND (c.alcance = 'colegio' OR c.sede_id = ? OR g.sede_id = ?)";
        $p[] = $u['sede_id']; $p[] = $u['sede_id'];
    }
    $st = db()->prepare("$sql ORDER BY c.fecha DESC, c.id DESC LIMIT 100");
    $st->execute($p);
    return $st->fetchAll();
}
