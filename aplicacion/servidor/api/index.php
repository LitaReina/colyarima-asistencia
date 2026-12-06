<?php
// API de Asistencia Colyarima. Un solo punto de entrada: index.php?accion=...
// Funciona en hostings compartidos sin reglas de reescritura.

declare(strict_types=1);
require __DIR__ . '/lib.php';
require __DIR__ . '/modulos.php';

iniciar_sesion();
$accion = $_GET['accion'] ?? '';
$d = entrada();
// Tareas automáticas pendientes (por ejemplo, avisos del día de lluvia a la hora de corte).
try { tarea_lluvia(); } catch (Throwable $e) { error_log('[colyarima] tarea_lluvia: ' . $e->getMessage()); }

try {
    switch ($accion) {

    // ---------- Sesión ----------
    case 'login': {
        $usuario = texto($d, 'usuario', 60);
        $clave = (string)($d['clave'] ?? '');
        // Se entra con el usuario o con la cédula.
        $st = db()->prepare('SELECT id, usuario, nombre, rol, sede_id, clave_hash, activo FROM usuarios WHERE usuario = ? OR documento = ? LIMIT 1');
        $st->execute([$usuario, $usuario]);
        $u = $st->fetch();
        if ($u && $u['activo'] && $u['clave_hash'] === null) error_api('Su cuenta aún no está activada. Use "Activar mi cuenta".', 401);
        if (!$u || !$u['activo'] || !password_verify($clave, $u['clave_hash'])) {
            usleep(400000); // frena los intentos por fuerza bruta
            bitacora(null, 'login_fallido', $usuario);
            error_api('Usuario o contraseña incorrectos.', 401);
        }
        session_regenerate_id(true);
        unset($u['clave_hash'], $u['activo']);
        $u['id'] = (int)$u['id'];
        $rel = db()->prepare('SELECT 1 FROM estudiante_acudiente WHERE usuario_id = ? LIMIT 1'); $rel->execute([$u['id']]);
        $u['es_acudiente'] = $u['rol'] === 'acudiente' || (bool)$rel->fetchColumn();
        $dir = db()->prepare('SELECT 1 FROM grupos WHERE director_id = ? LIMIT 1'); $dir->execute([$u['id']]);
        $u['es_director'] = (bool)$dir->fetchColumn();
        $_SESSION['usuario'] = $u;
        db()->prepare('UPDATE usuarios SET ultimo_ingreso = NOW() WHERE id = ?')->execute([$u['id']]);
        bitacora($u['id'], 'login');
        responder(['ok' => true, 'usuario' => $u]);
    }

    case 'logout': {
        $u = usuario_actual();
        if ($u) bitacora($u['id'], 'logout');
        $_SESSION = [];
        session_destroy();
        responder(['ok' => true]);
    }

    case 'sesion':
        responder(['ok' => true, 'usuario' => usuario_actual()]);

    // ---------- Estudiantes ----------
    case 'estudiantes': {
        $u = exigir('porteria', 'coordinacion', 'secretaria', 'docente');
        $sql = "SELECT e.id, e.codigo, e.nombres, e.apellidos, g.nombre AS grupo, g.id AS grupo_id, g.sede_id AS sede
                FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id
                WHERE e.estado = 'activo'";
        $p = [];
        if ($u['rol'] === 'porteria' && $u['sede_id']) { $sql .= ' AND g.sede_id = ?'; $p[] = $u['sede_id']; }
        $sql .= ' ORDER BY e.apellidos, e.nombres';
        $st = db()->prepare($sql); $st->execute($p);
        $lista = $st->fetchAll();
        // Permisos vigentes hoy y hora límite de ingreso de cada grupo (novedades de horario).
        $hoy = date('Y-m-d');
        $pe = db()->prepare("SELECT estudiante_id, tipo, TIME_FORMAT(hora,'%H:%i') AS hora, motivo, hasta FROM permisos WHERE ? BETWEEN desde AND hasta");
        $pe->execute([$hoy]);
        $permisos = [];
        foreach ($pe->fetchAll() as $x) $permisos[$x['estudiante_id']][] = $x;
        $limites = [];
        foreach ($lista as &$e) {
            $e['permisos'] = $permisos[$e['id']] ?? [];
            $limites[$e['grupo_id']] ??= hora_limite($hoy, ['id' => $e['grupo_id'], 'sede_id' => $e['sede']]);
            $e['hora_limite'] = $limites[$e['grupo_id']];
        }
        unset($e);
        responder(['ok' => true, 'estudiantes' => $lista]);
    }

    // ---------- Portería ----------
    case 'ingreso':
    case 'novedad':
    case 'sincronizar': {
        $u = exigir('porteria', 'coordinacion', 'secretaria', 'docente');
        // "sincronizar" recibe un lote de operaciones guardadas sin conexión.
        $ops = $accion === 'sincronizar' ? ($d['operaciones'] ?? []) : [['tipo' => $accion, 'datos' => $d]];
        if (!is_array($ops) || count($ops) > 500) error_api('Lote no válido.');
        $resultados = [];
        foreach ($ops as $op) {
            try {
                $resultados[] = ($op['tipo'] ?? '') === 'ingreso'
                    ? registrar_ingreso($u, (array)($op['datos'] ?? []))
                    : registrar_novedad($u, (array)($op['datos'] ?? []));
            } catch (ErrorApi $e) {
                // Un registro con error no detiene el resto del lote.
                $resultados[] = ['uid' => $op['datos']['uid'] ?? null, 'ok' => false, 'error' => $e->getMessage()];
            }
        }
        responder(['ok' => true, 'resultados' => $resultados]);
    }

    case 'ingresos_hoy': {
        exigir('porteria', 'coordinacion', 'docente', 'secretaria');
        $fecha = fecha_valida($_GET['fecha'] ?? null);
        $st = db()->prepare("SELECT i.estudiante_id, TIME_FORMAT(i.hora,'%H:%i') AS hora, e.nombres, e.apellidos, g.nombre AS grupo
                             FROM ingresos i JOIN estudiantes e ON e.id = i.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                             WHERE i.fecha = ? ORDER BY i.hora DESC");
        $st->execute([$fecha]);
        responder(['ok' => true, 'ingresos' => $st->fetchAll()]);
    }

    // ---------- Día sin control de ingreso (lluvia u otro motivo) ----------
    case 'dia_sin_control': {
        $u = exigir('porteria', 'coordinacion', 'secretaria');
        $sede = $u['sede_id'] ?: strtoupper(substr((string)($d['sede'] ?? 'A'), 0, 1));
        $motivo = ($d['motivo'] ?? '') === 'otro' ? 'otro' : 'lluvia';
        $obs = texto($d, 'observacion', 300, $motivo === 'otro');
        $st = db()->prepare('INSERT IGNORE INTO jornadas_sin_control (fecha, sede_id, motivo, observacion, registrado_por) VALUES (CURDATE(),?,?,?,?)');
        $st->execute([$sede, $motivo, $obs, $u['id']]);
        if (!$st->rowCount()) error_api('Hoy ya está marcado como día sin control en esta sede.');
        bitacora($u['id'], 'dia_sin_control', "Sede $sede: $motivo" . ($obs ? " · $obs" : ''));
        responder(['ok' => true]);
    }

    case 'anular_dia_sin_control': {
        $u = exigir('porteria', 'coordinacion', 'secretaria');
        $sede = $u['sede_id'] ?: strtoupper(substr((string)($d['sede'] ?? 'A'), 0, 1));
        $st = db()->prepare('DELETE FROM jornadas_sin_control WHERE fecha = CURDATE() AND sede_id = ?');
        $st->execute([$sede]);
        if (!$st->rowCount()) error_api('Hoy no está marcado como día sin control.');
        bitacora($u['id'], 'anula_dia_sin_control', "Sede $sede");
        responder(['ok' => true]);
    }

    case 'jornadas_hoy': {
        exigir();
        responder(['ok' => true, 'jornadas' => jornadas_entre(date('Y-m-d'), date('Y-m-d'))]);
    }

    case 'cerrar_ingreso': {
        $u = exigir('porteria', 'coordinacion', 'secretaria');
        $fecha = date('Y-m-d');
        if ($u['sede_id']) {
            $st = db()->prepare('SELECT 1 FROM jornadas_sin_control WHERE fecha = ? AND sede_id = ?'); $st->execute([$fecha, $u['sede_id']]);
            if ($st->fetchColumn()) error_api('Hoy es día sin control de ingreso: no se envían avisos de inasistencia.');
        }
        $ya = db()->prepare("SELECT COUNT(*) FROM bitacora WHERE accion = 'cierre_ingreso' AND DATE(creado_en) = ?");
        $ya->execute([$fecha]);
        if ($ya->fetchColumn() > 0) error_api('El ingreso de hoy ya se cerró.');
        $info = info_dia($fecha, $u['sede_id'] ?? null);
        if (!$info['hay_clase']) error_api('Hoy no hay clase: ' . $info['motivo'] . '.');
        // Ausentes sin ingreso y sin excusa aprobada que cubra la fecha.
        $st = db()->prepare("SELECT e.id FROM estudiantes e
            WHERE e.estado = 'activo'
              AND NOT EXISTS (SELECT 1 FROM ingresos i WHERE i.estudiante_id = e.id AND i.fecha = ?)
              AND NOT EXISTS (SELECT 1 FROM excusas x WHERE x.estudiante_id = e.id AND x.estado = 'aprobada' AND ? BETWEEN x.desde AND x.hasta)
              AND NOT EXISTS (SELECT 1 FROM grupos g JOIN jornadas_sin_control j ON j.sede_id = g.sede_id AND j.fecha = ? WHERE g.id = e.grupo_id)");
        $st->execute([$fecha, $fecha, $fecha]);
        $ausentes = array_column($st->fetchAll(), 'id');
        foreach ($ausentes as $id) {
            crear_aviso((int)$id, 'inasistencia', 'Inasistencia registrada hoy. Puede enviar la excusa desde la aplicación.');
        }
        bitacora($u['id'], 'cierre_ingreso', count($ausentes) . ' inasistencias');
        responder(['ok' => true, 'inasistencias' => count($ausentes)]);
    }

    // ---------- Reportes (coordinación y secretaría) ----------
    case 'reporte': {
        exigir('coordinacion', 'secretaria');
        $desde = fecha_valida($_GET['desde'] ?? $d['desde'] ?? null);
        $hasta = fecha_valida($_GET['hasta'] ?? $d['hasta'] ?? null);
        if ($hasta < $desde) error_api('La fecha final no puede ser anterior a la inicial.');
        $sede = $_GET['sede'] ?? $d['sede'] ?? '';
        $grupo = (int)($_GET['grupo_id'] ?? $d['grupo_id'] ?? 0);
        $filtro = "e.estado = 'activo'"; $p = [];
        if ($sede !== '') { $filtro .= ' AND g.sede_id = ?'; $p[] = $sede; }
        if ($grupo) { $filtro .= ' AND g.id = ?'; $p[] = $grupo; }
        $st = db()->prepare("SELECT e.id, e.codigo, e.nombres, e.apellidos, g.id AS grupo_id, g.nombre AS grupo, g.sede_id AS sede
                             FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id WHERE $filtro ORDER BY g.sede_id, g.nombre, e.apellidos");
        $st->execute($p);
        $ests = $st->fetchAll();
        $ids = array_column($ests, 'id') ?: [0];
        $in = implode(',', array_fill(0, count($ids), '?'));
        $st = db()->prepare("SELECT fecha, TIME_FORMAT(hora,'%H:%i') AS hora, estudiante_id, tipo, detalle, observacion, estado, enterado_en IS NOT NULL AS enterado
                             FROM novedades WHERE estudiante_id IN ($in) AND fecha BETWEEN ? AND ? AND estado NOT IN ('anulada','justificada') ORDER BY fecha, hora");
        $st->execute(array_merge($ids, [$desde, $hasta]));
        $novedades = $st->fetchAll();
        // Días de clase = días en que hubo ingresos registrados.
        $st = db()->prepare('SELECT fecha FROM ingresos WHERE fecha BETWEEN ? AND ? UNION SELECT fecha FROM jornadas_sin_control WHERE fecha BETWEEN ? AND ? ORDER BY fecha');
        $st->execute([$desde, $hasta, $desde, $hasta]);
        $dias = array_values(array_filter(array_column($st->fetchAll(), 'fecha'), fn($f) => info_dia($f)['hay_clase']));
        $jornadas = jornadas_entre($desde, $hasta);
        $lluvia = [];
        foreach ($jornadas as $j) $lluvia[$j['fecha'] . '|' . $j['sede']] = true;
        // Hoy solo cuenta para inasistencias cuando ya se cerró el ingreso.
        $cerrado = (bool)db()->query("SELECT COUNT(*) FROM bitacora WHERE accion = 'cierre_ingreso' AND DATE(creado_en) = CURDATE()")->fetchColumn();
        if (!$cerrado) $dias = array_values(array_filter($dias, fn($f) => $f !== date('Y-m-d')));
        $st = db()->prepare("SELECT estudiante_id, fecha FROM ingresos WHERE estudiante_id IN ($in) AND fecha BETWEEN ? AND ?");
        $st->execute(array_merge($ids, [$desde, $hasta]));
        $entro = [];
        foreach ($st->fetchAll() as $r) $entro[$r['estudiante_id'] . '|' . $r['fecha']] = true;
        $st = db()->prepare("SELECT estudiante_id, desde, hasta FROM excusas WHERE estado = 'aprobada' AND estudiante_id IN ($in) AND hasta >= ? AND desde <= ?");
        $st->execute(array_merge($ids, [$desde, $hasta]));
        $excusas = $st->fetchAll();
        $inasistencias = [];
        foreach ($dias as $f) foreach ($ests as $e) {
            if (isset($lluvia[$f . '|' . $e['sede']])) continue; // día sin control: no cuenta como inasistencia
            if (isset($entro[$e['id'] . '|' . $f])) continue;
            $just = false;
            foreach ($excusas as $x) if ((int)$x['estudiante_id'] === (int)$e['id'] && $x['desde'] <= $f && $f <= $x['hasta']) { $just = true; break; }
            $inasistencias[] = ['fecha' => $f, 'estudiante_id' => (int)$e['id'], 'justificada' => $just];
        }
        responder(['ok' => true, 'desde' => $desde, 'hasta' => $hasta, 'dias' => $dias, 'jornadas' => $jornadas,
                   'estudiantes' => $ests, 'novedades' => $novedades, 'inasistencias' => $inasistencias]);
    }

    // ---------- Ficha completa de un estudiante (secretaría y coordinación) ----------
    case 'ficha_estudiante': {
        exigir('secretaria', 'coordinacion');
        $id = (int)($_GET['id'] ?? $d['id'] ?? 0);
        $st = db()->prepare('SELECT e.id, e.codigo, e.documento, e.nombres, e.apellidos, e.estado, g.nombre AS grupo, g.sede_id AS sede FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id WHERE e.id = ?');
        $st->execute([$id]);
        $est = $st->fetch();
        if (!$est) error_api('Estudiante no encontrado.', 404);
        $q = function (string $sql) use ($id) { $st = db()->prepare($sql); $st->execute([$id]); return $st->fetchAll(); };
        responder(['ok' => true, 'estudiante' => $est,
            'acudientes' => $q('SELECT u.nombre, u.documento, u.telefono, ea.parentesco FROM estudiante_acudiente ea JOIN usuarios u ON u.id = ea.usuario_id WHERE ea.estudiante_id = ?'),
            'ingresos' => $q("SELECT fecha, TIME_FORMAT(hora,'%H:%i') AS hora, medio FROM ingresos WHERE estudiante_id = ? ORDER BY fecha DESC LIMIT 120"),
            'novedades' => $q("SELECT fecha, TIME_FORMAT(hora,'%H:%i') AS hora, tipo, detalle, observacion, estado, motivo_decision, enterado_en, descargos FROM novedades WHERE estudiante_id = ? ORDER BY fecha DESC, hora DESC"),
            'avisos' => $q("SELECT a.tipo, a.texto, DATE_FORMAT(a.creado_en,'%Y-%m-%d %H:%i') AS creado_en, a.leido_en, u.nombre AS acudiente FROM avisos a JOIN usuarios u ON u.id = a.usuario_id WHERE a.estudiante_id = ? ORDER BY a.creado_en DESC LIMIT 120"),
            'excusas' => $q("SELECT desde, hasta, motivo, descripcion, estado, comentario, IF(soporte IS NULL, NULL, 'Soporte adjunto') AS soporte FROM excusas WHERE estudiante_id = ? ORDER BY desde DESC"),
            'asistencia' => $q('SELECT a.fecha, a.asignatura, u.nombre AS docente, a.presente, a.alerta_evasion FROM asistencia_clase a JOIN usuarios u ON u.id = a.docente_id WHERE a.estudiante_id = ? ORDER BY a.fecha DESC LIMIT 200'),
        ]);
    }

    // ---------- Secretaría académica ----------
    case 'grupos': {
        exigir('secretaria', 'coordinacion');
        $g = db()->query("SELECT id, sede_id AS sede, nombre FROM grupos WHERE anio = YEAR(CURDATE()) ORDER BY sede_id, nombre")->fetchAll();
        $s = db()->query('SELECT id, nombre FROM sedes WHERE activa = 1 ORDER BY id')->fetchAll();
        responder(['ok' => true, 'grupos' => $g, 'sedes' => $s]);
    }

    case 'estudiantes_admin': {
        exigir('secretaria');
        $filas = db()->query("SELECT e.id, e.codigo, e.documento, e.nombres, e.apellidos, e.estado, e.grupo_id, g.nombre AS grupo, g.sede_id AS sede,
                                     u.nombre AS acu_nombre, u.documento AS acu_documento, u.telefono AS acu_telefono, u.usuario AS acu_usuario, ea.parentesco
                              FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id
                              LEFT JOIN estudiante_acudiente ea ON ea.estudiante_id = e.id AND ea.principal = 1
                              LEFT JOIN usuarios u ON u.id = ea.usuario_id
                              ORDER BY e.apellidos, e.nombres")->fetchAll();
        $lista = array_map(function ($f) {
            $f['acudiente'] = $f['acu_nombre'] ? ['nombre' => $f['acu_nombre'], 'documento' => $f['acu_documento'], 'telefono' => $f['acu_telefono'],
                                                   'parentesco' => $f['parentesco'], 'usuario' => $f['acu_usuario']] : null;
            unset($f['acu_nombre'], $f['acu_documento'], $f['acu_telefono'], $f['acu_usuario'], $f['parentesco']);
            return $f;
        }, $filas);
        responder(['ok' => true, 'estudiantes' => $lista]);
    }

    case 'guardar_estudiante': {
        $u = exigir('secretaria');
        db()->beginTransaction();
        $r = guardar_estudiante_db($d, false);
        db()->commit();
        bitacora($u['id'], $r['nuevo'] ? 'estudiante_creado' : 'estudiante_editado', ($d['nombres'] ?? '') . ' ' . ($d['apellidos'] ?? ''));
        responder(['ok' => true] + $r);
    }

    case 'cambiar_estado': {
        $u = exigir('secretaria');
        $id = entero($d, 'id');
        $estado = $d['estado'] ?? '';
        if (!in_array($estado, ['activo', 'retirado', 'desertor'], true)) error_api('Estado no válido.');
        db()->prepare('UPDATE estudiantes SET estado = ? WHERE id = ?')->execute([$estado, $id]);
        bitacora($u['id'], 'estado_estudiante', "$id: $estado");
        responder(['ok' => true]);
    }

    case 'importar_estudiantes': {
        $u = exigir('secretaria');
        $filas = $d['filas'] ?? [];
        if (!is_array($filas) || count($filas) > 2000) error_api('El archivo debe tener máximo 2.000 filas.');
        $creados = 0; $actualizados = 0; $errores = [];
        foreach ($filas as $i => $f) {
            // Cada fila en su propia transacción: una fila con error no detiene las demás.
            db()->beginTransaction();
            try {
                $r = guardar_estudiante_db((array)$f, true);
                db()->commit();
                $r['nuevo'] ? $creados++ : $actualizados++;
            } catch (ErrorApi $e) {
                db()->rollBack();
                $errores[] = ['fila' => $f['_fila'] ?? $i + 2, 'error' => $e->getMessage()];
            }
        }
        bitacora($u['id'], 'carga_masiva', "$creados creados, $actualizados actualizados, " . count($errores) . ' con error');
        responder(['ok' => true, 'creados' => $creados, 'actualizados' => $actualizados, 'errores' => $errores]);
    }

    // ---------- Coordinación ----------
    case 'panel': {
        exigir('coordinacion', 'secretaria');
        $hoy = date('Y-m-d');
        $total = (int)db()->query("SELECT COUNT(*) FROM estudiantes WHERE estado = 'activo'")->fetchColumn();
        $st = db()->prepare('SELECT COUNT(*) FROM ingresos WHERE fecha = ?'); $st->execute([$hoy]);
        $ingresaron = (int)$st->fetchColumn();
        $st = db()->prepare("SELECT n.id, n.tipo, n.detalle, n.observacion, n.estado, TIME_FORMAT(n.hora,'%H:%i') AS hora,
                                    e.nombres, e.apellidos, g.nombre AS grupo, n.enterado_en
                             FROM novedades n JOIN estudiantes e ON e.id = n.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                             WHERE n.fecha = ? ORDER BY n.hora DESC");
        $st->execute([$hoy]);
        $novedades = $st->fetchAll();
        $pendientes = db()->query("SELECT x.id, x.desde, x.hasta, x.motivo, x.descripcion, x.soporte IS NOT NULL AS tiene_soporte,
                                          e.nombres, e.apellidos, g.nombre AS grupo
                                   FROM excusas x JOIN estudiantes e ON e.id = x.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                                   WHERE x.estado = 'pendiente' ORDER BY x.enviada_en")->fetchAll();
        $st = db()->prepare("SELECT a.id, e.nombres, e.apellidos, g.nombre AS grupo, a.asignatura
                             FROM asistencia_clase a JOIN estudiantes e ON e.id = a.estudiante_id JOIN grupos g ON g.id = a.grupo_id
                             WHERE a.fecha = ? AND a.alerta_evasion = 1");
        $st->execute([$hoy]);
        responder(['ok' => true, 'jornadas' => jornadas_entre($hoy, $hoy),
            'total' => $total, 'ingresaron' => $ingresaron,
            'novedades' => $novedades, 'excusas' => $pendientes,
            'evasiones' => $st->fetchAll(), 'reincidentes' => faltas_leves_periodo(), 'alertas_inasistencia' => alertas_inasistencia(),
            'cerrado' => (bool)db()->query("SELECT COUNT(*) FROM bitacora WHERE accion = 'cierre_ingreso' AND DATE(creado_en) = CURDATE()")->fetchColumn()]);
    }

    case 'decidir_novedad': {
        $u = exigir('coordinacion');
        $id = entero($d, 'id');
        $decision = $d['decision'] ?? '';
        if (!in_array($decision, ['anotacion', 'falta_manual', 'anulada'], true)) error_api('Decisión no válida.');
        $motivo = texto($d, 'motivo', 300, $decision === 'anulada');
        db()->prepare('UPDATE novedades SET estado = ?, motivo_decision = ?, decidido_por = ? WHERE id = ?')
            ->execute([$decision, $motivo, $u['id'], $id]);
        bitacora($u['id'], 'decision_novedad', "$id: $decision " . ($motivo ?? ''));
        responder(['ok' => true]);
    }

    case 'revisar_excusa': {
        $u = exigir('coordinacion', 'secretaria');
        $id = entero($d, 'id');
        $estado = $d['estado'] ?? '';
        if (!in_array($estado, ['aprobada', 'rechazada'], true)) error_api('Estado no válido.');
        $comentario = texto($d, 'comentario', 300, $estado === 'rechazada');
        db()->prepare('UPDATE excusas SET estado = ?, comentario = ?, revisada_por = ?, revisada_en = NOW() WHERE id = ? AND estado = "pendiente"')
            ->execute([$estado, $comentario, $u['id'], $id]);
        $est = db()->prepare('SELECT estudiante_id FROM excusas WHERE id = ?'); $est->execute([$id]);
        crear_aviso((int)$est->fetchColumn(), 'excusa', $estado === 'aprobada' ? 'Su excusa fue aprobada.' : 'Su excusa fue revisada. Consulte el comentario en la aplicación.', $id);
        bitacora($u['id'], 'revision_excusa', "$id: $estado");
        responder(['ok' => true]);
    }

    case 'soporte': {
        $u = exigir('coordinacion', 'secretaria', 'acudiente');
        $id = (int)($_GET['id'] ?? 0);
        $st = db()->prepare('SELECT estudiante_id, soporte FROM excusas WHERE id = ?'); $st->execute([$id]);
        $x = $st->fetch();
        if (!$x || !$x['soporte']) error_api('Soporte no encontrado.', 404);
        if ($u['rol'] === 'acudiente' && !es_acudiente_de($u['id'], (int)$x['estudiante_id'])) error_api('Sin permiso.', 403);
        $ruta = $CONFIG['carpeta_soportes'] . '/' . basename($x['soporte']);
        header('Content-Type: ' . (str_ends_with($ruta, '.pdf') ? 'application/pdf' : 'image/jpeg'));
        header('Cache-Control: private, no-store');
        readfile($ruta);
        exit;
    }

    // ---------- Acudiente ----------
    case 'mis_estudiantes': {
        $u = exigir('acudiente');
        $st = db()->prepare("SELECT e.id, e.nombres, e.apellidos, g.nombre AS grupo, g.sede_id AS sede
                             FROM estudiante_acudiente ea JOIN estudiantes e ON e.id = ea.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                             WHERE ea.usuario_id = ?");
        $st->execute([$u['id']]);
        $lista = $st->fetchAll();
        $a = db()->prepare('SELECT dia FROM aseo WHERE estudiante_id = ? ORDER BY dia');
        $pe = db()->prepare("SELECT tipo, desde, hasta, TIME_FORMAT(hora,'%H:%i') AS hora, motivo FROM permisos WHERE estudiante_id = ? AND hasta >= CURDATE()");
        foreach ($lista as &$e) {
            $a->execute([$e['id']]); $e['aseo'] = array_map('intval', array_column($a->fetchAll(), 'dia'));
            $pe->execute([$e['id']]); $e['permisos'] = $pe->fetchAll();
        }
        unset($e);
        responder(['ok' => true, 'estudiantes' => $lista]);
    }

    case 'avisos': {
        $u = exigir('acudiente');
        $st = db()->prepare("SELECT a.id, a.tipo, a.texto, a.referencia_id, a.creado_en, a.leido_en, a.estudiante_id,
                                    n.tipo AS novedad_tipo, n.detalle, n.observacion, TIME_FORMAT(n.hora,'%H:%i') AS hora, n.enterado_en,
                                    n.estado AS estado_novedad, x.comentario
                             FROM avisos a
                             LEFT JOIN novedades n ON a.tipo = 'anotacion' AND n.id = a.referencia_id
                             LEFT JOIN excusas x ON a.tipo = 'excusa' AND x.id = a.referencia_id
                             WHERE a.usuario_id = ? ORDER BY a.creado_en DESC LIMIT 60");
        $st->execute([$u['id']]);
        responder(['ok' => true, 'avisos' => $st->fetchAll()]);
    }

    case 'enterado': {
        $u = exigir('acudiente');
        $aviso = entero($d, 'aviso_id');
        $st = db()->prepare('SELECT estudiante_id, tipo, referencia_id FROM avisos WHERE id = ? AND usuario_id = ?');
        $st->execute([$aviso, $u['id']]);
        $a = $st->fetch();
        if (!$a) error_api('Aviso no encontrado.', 404);
        db()->prepare('UPDATE avisos SET leido_en = NOW() WHERE id = ?')->execute([$aviso]);
        if ($a['tipo'] === 'anotacion' && $a['referencia_id']) {
            $descargos = texto($d, 'descargos', 800, false);
            db()->prepare('UPDATE novedades SET enterado_en = COALESCE(enterado_en, NOW()), descargos = COALESCE(?, descargos) WHERE id = ?')
                ->execute([$descargos, $a['referencia_id']]);
        }
        bitacora($u['id'], 'enterado', (string)$aviso);
        responder(['ok' => true]);
    }

    case 'excusa': {
        $u = exigir('acudiente');
        $est = entero($d, 'estudiante_id');
        if (!es_acudiente_de($u['id'], $est)) error_api('Este estudiante no está a su cargo.', 403);
        $desde = fecha_valida($d['desde'] ?? null);
        $hasta = fecha_valida($d['hasta'] ?? $desde);
        if ($hasta < $desde) error_api('La fecha final no puede ser anterior a la inicial.');
        if (dias_habiles_entre($desde, date('Y-m-d')) > $CONFIG['dias_tramite_excusa']) {
            error_api('Pasaron más de ' . $CONFIG['dias_tramite_excusa'] . ' días hábiles. Acérquese a coordinación.');
        }
        $motivo = $d['motivo'] ?? '';
        if (!in_array($motivo, ['enfermedad', 'cita_medica', 'calamidad', 'viaje_tramite', 'otro'], true)) error_api('Motivo no válido.');
        $descripcion = texto($d, 'descripcion', 500);
        $soporte = guardar_soporte($_FILES['soporte'] ?? null);
        db()->prepare('INSERT INTO excusas (estudiante_id, desde, hasta, motivo, descripcion, soporte, enviada_por) VALUES (?,?,?,?,?,?,?)')
            ->execute([$est, $desde, $hasta, $motivo, $descripcion, $soporte, $u['id']]);
        bitacora($u['id'], 'excusa_enviada', (string)$est);
        responder(['ok' => true, 'id' => (int)db()->lastInsertId()]);
    }

    case 'mis_excusas': {
        $u = exigir('acudiente');
        $st = db()->prepare("SELECT x.id, x.estudiante_id, x.desde, x.hasta, x.motivo, x.descripcion, x.estado, x.comentario,
                                    IF(x.soporte IS NULL, NULL, 'Soporte adjunto') AS soporte, e.nombres, e.apellidos, g.nombre AS grupo
                             FROM excusas x JOIN estudiante_acudiente ea ON ea.estudiante_id = x.estudiante_id AND ea.usuario_id = ?
                             JOIN estudiantes e ON e.id = x.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                             ORDER BY x.enviada_en DESC");
        $st->execute([$u['id']]);
        responder(['ok' => true, 'excusas' => $st->fetchAll()]);
    }

    case 'bitacora': {
        exigir('coordinacion', 'secretaria');
        $r = db()->query("SELECT COALESCE(u.nombre, '—') AS usuario, b.accion, b.detalle, DATE_FORMAT(b.creado_en, '%Y-%m-%d %H:%i') AS creado_en
                          FROM bitacora b LEFT JOIN usuarios u ON u.id = b.usuario_id ORDER BY b.id DESC LIMIT 200")->fetchAll();
        responder(['ok' => true, 'registros' => $r]);
    }

    // ---------- Docente ----------
    case 'mis_grupos': {
        $u = exigir('docente', 'secretaria');
        // La secretaría consulta las listas de todos los docentes.
        $sql = 'SELECT g.id, g.nombre, g.sede_id AS sede, dg.asignatura, dg.usuario_id AS docente_id, u.nombre AS docente
                FROM docente_grupo dg JOIN grupos g ON g.id = dg.grupo_id JOIN usuarios u ON u.id = dg.usuario_id';
        if ($u['rol'] === 'secretaria') { $st = db()->prepare("$sql ORDER BY g.sede_id, g.nombre, dg.asignatura"); $st->execute(); }
        else { $st = db()->prepare("$sql WHERE dg.usuario_id = ? ORDER BY g.nombre"); $st->execute([$u['id']]); }
        $grupos = $st->fetchAll();
        // Bloques de hoy de cada asignación, para abrir la clase que está dando en este momento.
        $dia = (int)date('N'); $hora = date('H:i');
        $h = db()->prepare('SELECT bloque FROM horario WHERE grupo_id = ? AND docente_id = ? AND asignatura = ? AND dia = ? ORDER BY bloque');
        foreach ($grupos as &$g) {
            $h->execute([$g['id'], $g['docente_id'], $g['asignatura'], $dia]);
            $g['bloques_hoy'] = array_map('intval', array_column($h->fetchAll(), 'bloque'));
            $ju = jornada_unica(date('Y-m-d'), ['id' => $g['id'], 'sede_id' => $g['sede']]);
            $g['bloque_actual'] = bloque_actual($g['nombre'], $hora, $ju);
        }
        unset($g);
        responder(['ok' => true, 'grupos' => $grupos]);
    }

    case 'lista': {
        $u = exigir('docente', 'secretaria');
        $grupo = (int)($_GET['grupo_id'] ?? 0);
        if ($u['rol'] === 'docente') docente_del_grupo($u['id'], $grupo);
        $hoy = date('Y-m-d');
        $docente = $u['rol'] === 'secretaria' ? (int)($_GET['docente_id'] ?? 0) : $u['id'];
        $asignatura = (string)($_GET['asignatura'] ?? '');
        $st = db()->prepare("SELECT e.id, e.nombres, e.apellidos,
                    (SELECT TIME_FORMAT(hora,'%H:%i') FROM ingresos i WHERE i.estudiante_id = e.id AND i.fecha = ?) AS ingreso,
                    (SELECT COUNT(*) FROM excusas x WHERE x.estudiante_id = e.id AND x.estado = 'aprobada' AND ? BETWEEN x.desde AND x.hasta) AS excusa,
                    (SELECT presente FROM asistencia_clase a WHERE a.estudiante_id = e.id AND a.fecha = ? AND a.docente_id = ? AND a.asignatura = ?) AS presente
                 FROM estudiantes e WHERE e.grupo_id = ? AND e.estado = 'activo' ORDER BY e.apellidos, e.nombres");
        $st->execute([$hoy, $hoy, $hoy, $docente, $asignatura, $grupo]);
        $lista = $st->fetchAll();
        $pe = db()->prepare("SELECT tipo, TIME_FORMAT(hora,'%H:%i') AS hora, motivo, hasta FROM permisos WHERE estudiante_id = ? AND ? BETWEEN desde AND hasta");
        foreach ($lista as &$e) { $pe->execute([$e['id'], $hoy]); $e['permisos'] = $pe->fetchAll(); }
        unset($e);
        $j = db()->prepare('SELECT j.motivo, j.observacion FROM jornadas_sin_control j JOIN grupos g ON g.sede_id = j.sede_id WHERE g.id = ? AND j.fecha = ?');
        $j->execute([$grupo, $hoy]);
        responder(['ok' => true, 'estudiantes' => $lista, 'sin_control' => $j->fetch() ?: null]);
    }

    case 'guardar_lista': {
        $u = exigir('docente');
        $grupo = entero($d, 'grupo_id');
        $asignatura = texto($d, 'asignatura', 60);
        docente_del_grupo($u['id'], $grupo);
        $hoy = date('Y-m-d');
        $ing = db()->prepare('SELECT 1 FROM ingresos WHERE estudiante_id = ? AND fecha = ?');
        $ins = db()->prepare('INSERT INTO asistencia_clase (estudiante_id, grupo_id, docente_id, asignatura, fecha, presente, alerta_evasion)
                              VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE presente = VALUES(presente), alerta_evasion = VALUES(alerta_evasion)');
        $alertas = 0;
        foreach ((array)($d['marcas'] ?? []) as $m) {
            $est = (int)($m['estudiante_id'] ?? 0);
            $presente = !empty($m['presente']) ? 1 : 0;
            $ing->execute([$est, $hoy]);
            $entro = (bool)$ing->fetchColumn();
            // Presente sin ingreso: el docente reporta el ingreso y se anula el aviso de inasistencia.
            if ($presente && !$entro) {
                db()->prepare('INSERT IGNORE INTO ingresos (uid, estudiante_id, fecha, hora, medio, registrado_por) VALUES (UUID(),?,?,CURTIME(),"nombre",?)')
                    ->execute([$est, $hoy, $u['id']]);
                db()->prepare("DELETE FROM avisos WHERE estudiante_id = ? AND tipo = 'inasistencia' AND DATE(creado_en) = ?")->execute([$est, $hoy]);
            }
            $evasion = (!$presente && $entro) ? 1 : 0;
            $alertas += $evasion;
            $ins->execute([$est, $grupo, $u['id'], $asignatura, $hoy, $presente, $evasion]);
        }
        bitacora($u['id'], 'lista_guardada', "grupo $grupo, $asignatura");
        responder(['ok' => true, 'alertas' => $alertas]);
    }

    default:
        if (!accion_extra($accion, $d)) error_api('Acción desconocida.', 404);
    }
} catch (ErrorApi $e) {
    responder(['ok' => false, 'error' => $e->getMessage()], $e->getCode() ?: 400);
} catch (PDOException $e) {
    error_log('[colyarima] ' . $e->getMessage());
    error_api('No se pudo completar la operación. Intente de nuevo.', 500);
}

// ================= Funciones de las acciones =================

function registrar_ingreso(array $u, array $d): array {
    $uid = uid_valido($d['uid'] ?? null);
    $est = buscar_estudiante($d);
    $fecha = fecha_valida($d['fecha'] ?? null);
    $hora = hora_valida($d['hora'] ?? null);
    $medio = ($d['medio'] ?? 'carnet') === 'nombre' ? 'nombre' : 'carnet';
    $st = db()->prepare('INSERT IGNORE INTO ingresos (uid, estudiante_id, fecha, hora, medio, registrado_por) VALUES (?,?,?,?,?,?)');
    $st->execute([$uid, $est, $fecha, $hora, $medio, $u['id']]);
    return ['uid' => $uid, 'ok' => true, 'nuevo' => $st->rowCount() > 0];
}

function registrar_novedad(array $u, array $d): array {
    $uid = uid_valido($d['uid'] ?? null);
    $est = buscar_estudiante($d);
    $tipo = $d['tipo_novedad'] ?? '';
    if (!in_array($tipo, ['sin_carnet', 'tarde', 'uniforme', 'otra'], true)) error_api('Tipo de novedad no válido.');
    $detalle = $tipo === 'uniforme' ? texto($d, 'detalle', 40) : null;
    if ($detalle !== null && !in_array($detalle, ['correa', 'medias', 'incorrecto'], true)) error_api('Detalle de uniforme no válido.');
    $obs = texto($d, 'observacion', 500, $tipo === 'otra');
    $st = db()->prepare('INSERT IGNORE INTO novedades (uid, estudiante_id, fecha, hora, tipo, detalle, observacion, registrado_por) VALUES (?,?,?,?,?,?,?,?)');
    $st->execute([$uid, $est, fecha_valida($d['fecha'] ?? null), hora_valida($d['hora'] ?? null), $tipo, $detalle, $obs, $u['id']]);
    if ($st->rowCount() > 0) {
        // Texto neutral: el detalle solo se ve dentro de la aplicación.
        crear_aviso($est, 'anotacion', 'Anotación de convivencia registrada en portería.', (int)db()->lastInsertId());
    }
    return ['uid' => $uid, 'ok' => true];
}

/** Crea o actualiza un estudiante y su acudiente principal (debe llamarse dentro de una transacción). */
function guardar_estudiante_db(array $d, bool $por_codigo): array {
    $codigo = trim((string)($d['codigo'] ?? ''));
    if (!preg_match('/^\d{3,12}$/', $codigo)) error_api('El código del carnet debe tener solo números.');
    $nombres = texto($d, 'nombres', 80); $apellidos = texto($d, 'apellidos', 80);
    $documento = texto($d, 'documento', 20, false);

    // Grupo: por id, o por sede y grado (se crea para el año actual si no existe).
    $grupo = !empty($d['grupo_id']) ? (int)$d['grupo_id'] : 0;
    if (!$grupo) {
        $sede = strtoupper(substr(preg_replace('/^SEDE\s+/i', '', trim((string)($d['sede'] ?? ''))), 0, 1));
        $grado = str_replace(['º', ' '], ['°', ''], trim((string)($d['grado'] ?? '')));
        $st = db()->prepare('SELECT 1 FROM sedes WHERE id = ?'); $st->execute([$sede]);
        if (!$st->fetchColumn()) error_api('La sede "' . ($d['sede'] ?? '') . '" no existe.');
        if ($grado === '') error_api('Falta el grado.');
        db()->prepare('INSERT IGNORE INTO grupos (sede_id, nombre, anio) VALUES (?,?,YEAR(CURDATE()))')->execute([$sede, $grado]);
        $st = db()->prepare('SELECT id FROM grupos WHERE sede_id = ? AND nombre = ? AND anio = YEAR(CURDATE())');
        $st->execute([$sede, $grado]); $grupo = (int)$st->fetchColumn();
    }

    $id = 0;
    if ($por_codigo) {
        $st = db()->prepare('SELECT id FROM estudiantes WHERE codigo = ?'); $st->execute([$codigo]); $id = (int)$st->fetchColumn();
    } elseif (!empty($d['id'])) {
        $id = (int)$d['id'];
    }
    $st = db()->prepare('SELECT nombres, apellidos FROM estudiantes WHERE codigo = ? AND id <> ?');
    $st->execute([$codigo, $id]);
    if ($otro = $st->fetch()) error_api("El código $codigo ya es de {$otro['nombres']} {$otro['apellidos']}.");

    if ($id) {
        db()->prepare('UPDATE estudiantes SET codigo = ?, documento = ?, nombres = ?, apellidos = ?, grupo_id = ? WHERE id = ?')
            ->execute([$codigo, $documento, $nombres, $apellidos, $grupo, $id]);
        $nuevo = false;
    } else {
        db()->prepare('INSERT INTO estudiantes (codigo, documento, nombres, apellidos, grupo_id) VALUES (?,?,?,?,?)')
            ->execute([$codigo, $documento, $nombres, $apellidos, $grupo]);
        $id = (int)db()->lastInsertId(); $nuevo = true;
    }

    // Acudiente principal: se identifica por su documento. Si es nuevo, su usuario y clave inicial son el documento.
    $doc_acu = trim((string)($d['acudiente_documento'] ?? ''));
    $nom_acu = trim((string)($d['acudiente_nombre'] ?? ''));
    if ($doc_acu !== '' && $nom_acu !== '') {
        if (!preg_match('/^\d{5,15}$/', $doc_acu)) error_api('El documento del acudiente debe tener solo números.');
        $tel = trim((string)($d['acudiente_telefono'] ?? '')) ?: null;
        $st = db()->prepare("SELECT id FROM usuarios WHERE documento = ? AND rol = 'acudiente'"); $st->execute([$doc_acu]);
        $acu = (int)$st->fetchColumn();
        if ($acu) {
            db()->prepare('UPDATE usuarios SET nombre = ?, telefono = COALESCE(?, telefono) WHERE id = ?')->execute([mb_substr($nom_acu, 0, 120), $tel, $acu]);
        } else {
            db()->prepare("INSERT INTO usuarios (usuario, nombre, rol, telefono, documento, clave_hash) VALUES (?,?, 'acudiente', ?,?,?)")
                ->execute([$doc_acu, mb_substr($nom_acu, 0, 120), $tel, $doc_acu, password_hash($doc_acu, PASSWORD_DEFAULT)]);
            $acu = (int)db()->lastInsertId();
        }
        db()->prepare('DELETE FROM estudiante_acudiente WHERE estudiante_id = ? AND principal = 1')->execute([$id]);
        db()->prepare('INSERT INTO estudiante_acudiente (estudiante_id, usuario_id, parentesco, principal) VALUES (?,?,?,1)
                       ON DUPLICATE KEY UPDATE parentesco = VALUES(parentesco), principal = 1')
            ->execute([$id, $acu, mb_substr(trim((string)($d['parentesco'] ?? '')) ?: 'Acudiente', 0, 40)]);
    }
    return ['id' => $id, 'nuevo' => $nuevo];
}

function jornadas_entre(string $desde, string $hasta): array {
    $st = db()->prepare("SELECT j.fecha, j.sede_id AS sede, j.motivo, j.observacion, u.nombre AS registrado_por, TIME_FORMAT(j.creado_en,'%H:%i') AS hora
                         FROM jornadas_sin_control j JOIN usuarios u ON u.id = j.registrado_por WHERE j.fecha BETWEEN ? AND ? ORDER BY j.fecha, j.sede_id");
    $st->execute([$desde, $hasta]);
    return $st->fetchAll();
}

function buscar_estudiante(array $d): int {
    if (!empty($d['estudiante_id'])) return (int)$d['estudiante_id'];
    $st = db()->prepare("SELECT id FROM estudiantes WHERE codigo = ? AND estado = 'activo'");
    $st->execute([trim((string)($d['codigo'] ?? ''))]);
    $id = $st->fetchColumn();
    if (!$id) error_api('No hay un estudiante activo con ese código.', 404);
    return (int)$id;
}

function docente_del_grupo(int $docente, int $grupo): void {
    $st = db()->prepare('SELECT 1 FROM docente_grupo WHERE usuario_id = ? AND grupo_id = ?');
    $st->execute([$docente, $grupo]);
    if (!$st->fetchColumn()) error_api('Este grupo no está asignado a usted.', 403);
}

/** Pacto 2027: tres faltas leves (tarde, uniforme, carnet) en el periodo → citar al acudiente. */
function faltas_leves_periodo(): array {
    $p = periodo_de(date('Y-m-d'));
    if (!$p) return [];
    $st = db()->prepare("SELECT e.id, e.nombres, e.apellidos, g.nombre AS grupo, COUNT(*) AS anotaciones,
                                SUM(n.tipo = 'tarde') AS t, SUM(n.tipo = 'uniforme') AS u, SUM(n.tipo = 'sin_carnet') AS c
                         FROM novedades n JOIN estudiantes e ON e.id = n.estudiante_id JOIN grupos g ON g.id = e.grupo_id
                         WHERE n.fecha BETWEEN ? AND ? AND n.tipo IN ('tarde','uniforme','sin_carnet') AND n.estado NOT IN ('anulada','justificada')
                         GROUP BY e.id HAVING COUNT(*) >= 3 ORDER BY anotaciones DESC");
    $st->execute([$p['inicio'], date('Y-m-d')]);
    return $st->fetchAll();
}

/** Pacto 2027: 5 faltas seguidas sin excusa o 10 en el periodo → contactar a la familia. */
function alertas_inasistencia(): array {
    $p = periodo_de(date('Y-m-d'));
    if (!$p) return [];
    $hasta = date('Y-m-d', strtotime('-1 day'));
    $st = db()->prepare('SELECT DISTINCT fecha FROM ingresos WHERE fecha BETWEEN ? AND ? ORDER BY fecha'); $st->execute([$p['inicio'], $hasta]);
    $dias = array_values(array_filter(array_column($st->fetchAll(), 'fecha'), fn($f) => info_dia($f)['hay_clase']));
    if (!$dias) return [];
    $ests = db()->query("SELECT e.id, e.nombres, e.apellidos, g.nombre AS grupo, g.sede_id AS sede FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id WHERE e.estado = 'activo'")->fetchAll();
    $ing = db()->prepare('SELECT estudiante_id, fecha FROM ingresos WHERE fecha BETWEEN ? AND ?'); $ing->execute([$p['inicio'], $hasta]);
    $entro = []; foreach ($ing->fetchAll() as $r) $entro[$r['estudiante_id'] . '|' . $r['fecha']] = true;
    $exc = db()->prepare("SELECT estudiante_id, desde, hasta FROM excusas WHERE estado = 'aprobada' AND hasta >= ?"); $exc->execute([$p['inicio']]);
    $excusas = $exc->fetchAll();
    $llu = []; foreach (jornadas_entre($p['inicio'], $hasta) as $j) $llu[$j['fecha'] . '|' . $j['sede']] = true;
    $r = [];
    foreach ($ests as $e) {
        $total = 0; $seguidas = 0; $max = 0;
        foreach ($dias as $f) {
            if (isset($llu["$f|{$e['sede']}"])) continue;
            if (isset($entro["{$e['id']}|$f"])) { $seguidas = 0; continue; }
            $just = false;
            foreach ($excusas as $x) if ((int)$x['estudiante_id'] === (int)$e['id'] && $x['desde'] <= $f && $f <= $x['hasta']) { $just = true; break; }
            if ($just) continue;
            $total++; $seguidas++; $max = max($max, $seguidas);
        }
        if ($max >= 5 || $total >= 10) $r[] = ['nombres' => $e['nombres'], 'apellidos' => $e['apellidos'], 'grupo' => $e['grupo'], 'total' => $total, 'seguidas' => $max];
    }
    return $r;
}

function reincidentes(): array {
    global $CONFIG;
    $desde = $CONFIG['periodo_inicio'];
    $st = db()->prepare("SELECT estudiante_id, GROUP_CONCAT(DISTINCT fecha) AS dias, COUNT(*) AS total
                         FROM novedades WHERE fecha >= ? AND estado <> 'anulada'
                         GROUP BY estudiante_id HAVING COUNT(DISTINCT fecha) >= 3");
    $st->execute([$desde]);
    $lista = [];
    $ing = db()->prepare('SELECT fecha FROM ingresos WHERE estudiante_id = ? AND fecha >= ?');
    $info = db()->prepare('SELECT e.nombres, e.apellidos, g.nombre AS grupo FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id WHERE e.id = ?');
    foreach ($st->fetchAll() as $r) {
        $dias_nov = explode(',', $r['dias']);
        $ing->execute([$r['estudiante_id'], $desde]);
        $dias_ing = array_unique(array_merge(array_column($ing->fetchAll(), 'fecha'), $dias_nov));
        if (es_reincidente($dias_ing, $dias_nov)) {
            $info->execute([$r['estudiante_id']]);
            $lista[] = $info->fetch() + ['anotaciones' => (int)$r['total']];
        }
    }
    return $lista;
}

function guardar_soporte(?array $archivo): ?string {
    global $CONFIG;
    if (!$archivo || ($archivo['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return null;
    if ($archivo['error'] !== UPLOAD_ERR_OK) error_api('No se pudo recibir el soporte.');
    if ($archivo['size'] > $CONFIG['tamano_max_soporte']) error_api('El soporte supera 5 MB.');
    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($archivo['tmp_name']);
    $ext = ['image/jpeg' => 'jpg', 'application/pdf' => 'pdf'][$tipo] ?? null;
    if (!$ext) error_api('El soporte debe ser JPG o PDF.');
    if (!is_dir($CONFIG['carpeta_soportes'])) mkdir($CONFIG['carpeta_soportes'], 0750, true);
    $nombre = bin2hex(random_bytes(16)) . '.' . $ext;
    if (!move_uploaded_file($archivo['tmp_name'], $CONFIG['carpeta_soportes'] . '/' . $nombre)) error_api('No se pudo guardar el soporte.');
    return $nombre;
}
