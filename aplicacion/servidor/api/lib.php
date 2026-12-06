<?php
// Funciones comunes de la API: conexión, sesión, respuestas y permisos.

declare(strict_types=1);

$CONFIG = require __DIR__ . '/config.php';
date_default_timezone_set($CONFIG['zona_horaria']);

function db(): PDO {
    static $pdo = null;
    global $CONFIG;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $CONFIG['db_host'], $CONFIG['db_nombre']);
        $pdo = new PDO($dsn, $CONFIG['db_usuario'], $CONFIG['db_clave'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '-05:00'");
    }
    return $pdo;
}

function iniciar_sesion(): void {
    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Strict',
            'secure' => !empty($_SERVER['HTTPS']),
        ]);
        session_name('colyarima');
        session_start();
    }
}

function responder($datos, int $codigo = 200): void {
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

final class ErrorApi extends RuntimeException {}

/** Lanza un error controlado; index.php lo convierte en respuesta JSON. */
function error_api(string $mensaje, int $codigo = 400): never {
    throw new ErrorApi($mensaje, $codigo);
}

function entrada(): array {
    if (!empty($_POST)) return $_POST;
    $crudo = file_get_contents('php://input');
    $json = json_decode($crudo ?: '[]', true);
    return is_array($json) ? $json : [];
}

function usuario_actual(): ?array {
    return $_SESSION['usuario'] ?? null;
}

/** Exige sesión y uno de los roles indicados. */
function exigir(string ...$roles): array {
    $u = usuario_actual();
    if (!$u) error_api('Debe iniciar sesión.', 401);
    // Un docente o funcionario que también es acudiente puede usar las acciones de acudiente.
    $permitido = !$roles || in_array($u['rol'], $roles, true) || (in_array('acudiente', $roles, true) && !empty($u['es_acudiente']));
    if (!$permitido) error_api('Su rol no tiene permiso para esta acción.', 403);
    return $u;
}

// ================= Calendario escolar =================

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher). */
function pascua(int $y): DateTime {
    $a = $y % 19; $b = intdiv($y, 100); $c = $y % 100; $d = intdiv($b, 4); $e = $b % 4;
    $f = intdiv($b + 8, 25); $g = intdiv($b - $f + 1, 3); $h = (19 * $a + $b - $d - $g + 15) % 30;
    $i = intdiv($c, 4); $k = $c % 4; $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7; $m = intdiv($a + 11 * $h + 22 * $l, 451);
    $mes = intdiv($h + $l - 7 * $m + 114, 31); $dia = (($h + $l - 7 * $m + 114) % 31) + 1;
    return new DateTime(sprintf('%04d-%02d-%02d', $y, $mes, $dia));
}

/** Festivos de Colombia (Ley 51 de 1983): fecha => nombre. */
function festivos(int $y): array {
    $lunes = function (DateTime $d) { $x = clone $d; while ((int)$x->format('N') !== 1) $x->modify('+1 day'); return $x; };
    $f = fn(string $md) => new DateTime("$y-$md");
    $p = pascua($y);
    $mas = function (int $n) use ($p) { $x = clone $p; $x->modify(($n >= 0 ? '+' : '') . $n . ' day'); return $x; };
    $lista = [
        [$f('01-01'), 'Año Nuevo'], [$lunes($f('01-06')), 'Reyes Magos'], [$lunes($f('03-19')), 'San José'],
        [$mas(-3), 'Jueves Santo'], [$mas(-2), 'Viernes Santo'], [$f('05-01'), 'Día del Trabajo'],
        [$lunes($mas(39)), 'Ascensión del Señor'], [$lunes($mas(60)), 'Corpus Christi'], [$lunes($mas(68)), 'Sagrado Corazón'],
        [$lunes($f('06-29')), 'San Pedro y San Pablo'], [$f('07-20'), 'Independencia de Colombia'], [$f('08-07'), 'Batalla de Boyacá'],
        [$lunes($f('08-15')), 'Asunción de la Virgen'], [$lunes($f('10-12')), 'Día de la Raza'], [$lunes($f('11-01')), 'Todos los Santos'],
        [$lunes($f('11-11')), 'Independencia de Cartagena'], [$f('12-08'), 'Inmaculada Concepción'], [$f('12-25'), 'Navidad'],
    ];
    $r = [];
    foreach ($lista as [$d, $n]) $r[$d->format('Y-m-d')] = $n;
    ksort($r);
    return $r;
}

/** Grado del grupo: "8°2" → 8, "Transición 1" → 0. */
function grado_de(string $grupo): int {
    if (preg_match('/^(transici|tr|0)/i', trim($grupo))) return 0;
    return preg_match('/^(\d{1,2})/', trim($grupo), $m) ? (int)$m[1] : 0;
}
function nivel_de(string $grupo): string {
    $g = grado_de($grupo);
    return $g === 0 ? 'preescolar' : ($g <= 5 ? 'primaria' : 'secundaria');
}

/** Bloques por nivel según la inducción 2027 (se pueden cambiar en la tabla ajustes). */
function bloques_defecto(): array {
    return [
        'secundaria' => ['bloques' => [['07:00','07:55'],['07:55','08:50'],['08:50','09:45'],['10:10','11:05'],['11:05','12:00'],['12:00','12:55'],['12:55','13:50']],
                         'descanso' => ['09:45','10:10'], 'salida' => ['con' => '13:50', 'sin' => '12:50']],
        'primaria'   => ['bloques' => [['07:00','07:55'],['07:55','08:50'],['08:50','10:15'],['10:15','11:10'],['11:10','12:05'],['12:05','13:00']],
                         'descanso' => ['09:15','09:45'], 'salida' => ['con' => '13:00', 'sin' => '12:00']],
        'preescolar' => ['bloques' => [['07:00','12:00']], 'descanso' => ['08:45','09:15'], 'salida' => ['con' => '12:00', 'sin' => '11:00']],
    ];
}
function ajuste(string $clave, $defecto) {
    static $cache = [];
    if (!array_key_exists($clave, $cache)) {
        $st = db()->prepare('SELECT valor FROM ajustes WHERE clave = ?'); $st->execute([$clave]);
        $v = $st->fetchColumn();
        $cache[$clave] = $v === false ? $defecto : json_decode($v, true);
    }
    return $cache[$clave];
}
function bloques_de(string $grupo, bool $jornada_unica): array {
    $n = ajuste('bloques', bloques_defecto())[nivel_de($grupo)];
    $b = $n['bloques'];
    if (!$jornada_unica && count($b) > 1) array_pop($b);
    return ['bloques' => $b, 'descanso' => $n['descanso'], 'salida' => $jornada_unica ? $n['salida']['con'] : $n['salida']['sin']];
}
function bloque_actual(string $grupo, string $hora, bool $ju): int {
    foreach (bloques_de($grupo, $ju)['bloques'] as $i => [$a, $b]) if ($hora >= $a && $hora < $b) return $i + 1;
    return 0;
}

function periodo_de(string $fecha): ?array {
    $st = db()->prepare('SELECT numero, inicio, fin, jornada_unica FROM periodos WHERE ? BETWEEN inicio AND fin');
    $st->execute([$fecha]);
    return $st->fetch() ?: null;
}

/** Si hay clase ese día en esa sede y, si no, el motivo. */
function info_dia(string $fecha, ?string $sede = null): array {
    $d = new DateTime($fecha);
    $fest = festivos((int)$d->format('Y'))[$fecha] ?? null;
    $st = db()->prepare('SELECT motivo FROM dias_sin_clase WHERE ? BETWEEN desde AND hasta AND (sede_id IS NULL OR ? IS NULL OR sede_id = ?) LIMIT 1');
    $st->execute([$fecha, $sede, $sede]);
    $sin = $st->fetchColumn();
    $periodo = periodo_de($fecha);
    $motivo = null;
    if ((int)$d->format('N') >= 6) $motivo = 'Fin de semana';
    elseif ($fest) $motivo = "Festivo: $fest";
    elseif ($sin) $motivo = $sin;
    elseif (!$periodo) $motivo = 'Fuera de los periodos académicos';
    return ['fecha' => $fecha, 'hay_clase' => $motivo === null, 'motivo' => $motivo, 'periodo' => $periodo];
}

/** Jornada única ese día para un grupo (según el periodo y las novedades de horario). */
function jornada_unica(string $fecha, array $grupo): bool {
    $p = periodo_de($fecha);
    if ($p && !(int)$p['jornada_unica']) return false;
    $st = db()->prepare("SELECT 1 FROM novedades_horario WHERE fecha = ? AND tipo = 'sin_jornada_unica'
                         AND (alcance = 'colegio' OR (alcance = 'sede' AND sede_id = ?) OR (alcance = 'grupo' AND grupo_id = ?))");
    $st->execute([$fecha, $grupo['sede_id'], $grupo['id']]);
    return !$st->fetchColumn();
}

/** Hora límite de ingreso de un grupo ese día (7:00 o la de la novedad de ingreso tarde). */
function hora_limite(string $fecha, array $grupo): string {
    $st = db()->prepare("SELECT TIME_FORMAT(MAX(hora),'%H:%i') FROM novedades_horario WHERE fecha = ? AND tipo = 'ingreso_tarde'
                         AND (alcance = 'colegio' OR (alcance = 'sede' AND sede_id = ?) OR (alcance = 'grupo' AND grupo_id = ?))");
    $st->execute([$fecha, $grupo['sede_id'], $grupo['id']]);
    return $st->fetchColumn() ?: $GLOBALS['CONFIG']['hora_ingreso'];
}

/** Días de clase entre dos fechas (sin fines de semana, festivos, recesos ni días sin clase). */
function dias_de_clase(string $desde, string $hasta, ?string $sede = null): array {
    $r = []; $d = new DateTime($desde); $h = new DateTime($hasta);
    while ($d <= $h) { $f = $d->format('Y-m-d'); if (info_dia($f, $sede)['hay_clase']) $r[] = $f; $d->modify('+1 day'); }
    return $r;
}


function bitacora(?int $usuario_id, string $accion, string $detalle = ''): void {
    $st = db()->prepare('INSERT INTO bitacora (usuario_id, accion, detalle, ip) VALUES (?,?,?,?)');
    $st->execute([$usuario_id, $accion, mb_substr($detalle, 0, 500), $_SERVER['REMOTE_ADDR'] ?? null]);
}

function texto(array $d, string $campo, int $max = 500, bool $obligatorio = true): ?string {
    $v = isset($d[$campo]) ? trim((string)$d[$campo]) : '';
    if ($v === '') {
        if ($obligatorio) error_api("Falta el campo $campo.");
        return null;
    }
    return mb_substr($v, 0, $max);
}

function entero(array $d, string $campo): int {
    if (!isset($d[$campo]) || !ctype_digit((string)$d[$campo])) error_api("El campo $campo no es válido.");
    return (int)$d[$campo];
}

function fecha_valida(?string $f): string {
    $f = $f ?: date('Y-m-d');
    $dt = DateTime::createFromFormat('Y-m-d', $f);
    if (!$dt || $dt->format('Y-m-d') !== $f) error_api('Fecha no válida.');
    return $f;
}

function hora_valida(?string $h): string {
    $h = $h ?: date('H:i:s');
    if (!preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $h)) error_api('Hora no válida.');
    return strlen($h) === 5 ? "$h:00" : $h;
}

function uid_valido(?string $uid): string {
    if (!$uid || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $uid)) {
        error_api('Identificador de registro no válido.');
    }
    return strtolower($uid);
}

/** Acudientes de un estudiante, para enviarles avisos. */
function acudientes_de(int $estudiante_id): array {
    $st = db()->prepare('SELECT usuario_id FROM estudiante_acudiente WHERE estudiante_id = ?');
    $st->execute([$estudiante_id]);
    return array_column($st->fetchAll(), 'usuario_id');
}

function crear_aviso(int $estudiante_id, string $tipo, string $texto, ?int $ref = null): void {
    $st = db()->prepare('INSERT INTO avisos (usuario_id, estudiante_id, tipo, texto, referencia_id) VALUES (?,?,?,?,?)');
    foreach (acudientes_de($estudiante_id) as $uid) {
        $st->execute([$uid, $estudiante_id, $tipo, $texto, $ref]);
    }
}

/** Verifica que el acudiente tenga a cargo al estudiante. */
function es_acudiente_de(int $usuario_id, int $estudiante_id): bool {
    $st = db()->prepare('SELECT 1 FROM estudiante_acudiente WHERE usuario_id = ? AND estudiante_id = ?');
    $st->execute([$usuario_id, $estudiante_id]);
    return (bool)$st->fetchColumn();
}

/** Días hábiles (lunes a viernes) entre dos fechas, sin contar la inicial. */
function dias_habiles_entre(string $desde, string $hasta): int {
    $d = new DateTime($desde); $h = new DateTime($hasta); $n = 0;
    while ($d < $h) { $d->modify('+1 day'); if ((int)$d->format('N') <= 5) $n++; }
    return $n;
}

/**
 * Reincidencia: tres días de ingreso seguidos, cada uno con al menos
 * una novedad que no haya sido anulada.
 */
function es_reincidente(array $dias_ingreso, array $dias_novedad): bool {
    sort($dias_ingreso);
    $seguidos = 0;
    foreach ($dias_ingreso as $dia) {
        if (in_array($dia, $dias_novedad, true)) { if (++$seguidos >= 3) return true; }
        else $seguidos = 0;
    }
    return false;
}
