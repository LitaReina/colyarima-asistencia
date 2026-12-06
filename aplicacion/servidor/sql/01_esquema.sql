-- Asistencia Colyarima · esquema de base de datos (MySQL 8 / MariaDB 10.6 o superior)
-- Primera fase: ingreso, novedades de portería, avisos, excusas y lista de clase.
-- Codificación utf8mb4 para tildes y la letra ñ.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS sedes (
  id CHAR(1) PRIMARY KEY,                 -- A, B, C, D, F, G, H
  nombre VARCHAR(80) NOT NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS grupos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sede_id CHAR(1) NOT NULL,
  nombre VARCHAR(20) NOT NULL,            -- 8°2, 10°1, Multigrado
  anio SMALLINT NOT NULL,
  director_id INT NULL,
  UNIQUE KEY uq_grupo (sede_id, nombre, anio),
  FOREIGN KEY (sede_id) REFERENCES sedes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS estudiantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(20) NOT NULL UNIQUE,     -- número del carnet (código de barras)
  documento VARCHAR(20) NULL,
  nombres VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  grupo_id INT NOT NULL,
  estado ENUM('activo','retirado','desertor') NOT NULL DEFAULT 'activo',
  foto VARCHAR(160) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  KEY idx_apellidos (apellidos, nombres)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(60) NOT NULL UNIQUE,
  nombre VARCHAR(120) NOT NULL,
  rol ENUM('porteria','acudiente','coordinacion','docente','secretaria') NOT NULL,
  sede_id CHAR(1) NULL,                   -- portería y docentes trabajan en una sede
  telefono VARCHAR(20) NULL,
  documento VARCHAR(20) NULL UNIQUE,      -- cédula: una sola cuenta por persona (un docente también puede ser acudiente)
  correo VARCHAR(120) NULL,
  clave_hash VARCHAR(255) NULL,           -- password_hash() de PHP; NULL mientras la cuenta no se ha activado
  codigo_hash VARCHAR(255) NULL,          -- código de activación de docentes y personal (cifrado)
  activo TINYINT(1) NOT NULL DEFAULT 1,
  ultimo_ingreso DATETIME NULL,
  FOREIGN KEY (sede_id) REFERENCES sedes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

ALTER TABLE grupos ADD CONSTRAINT fk_grupo_director FOREIGN KEY (director_id) REFERENCES usuarios(id);

-- Un acudiente puede tener varios estudiantes y un estudiante varios acudientes.
CREATE TABLE IF NOT EXISTS estudiante_acudiente (
  estudiante_id INT NOT NULL,
  usuario_id INT NOT NULL,
  parentesco VARCHAR(40) NOT NULL,
  principal TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (estudiante_id, usuario_id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS docente_grupo (
  usuario_id INT NOT NULL,
  grupo_id INT NOT NULL,
  asignatura VARCHAR(60) NOT NULL,
  intensidad TINYINT NOT NULL DEFAULT 1,  -- horas semanales
  PRIMARY KEY (usuario_id, grupo_id, asignatura),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Registro de ingreso en portería. uid lo genera el dispositivo para que un
-- registro hecho sin conexión no se duplique al sincronizar.
CREATE TABLE IF NOT EXISTS ingresos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uid CHAR(36) NOT NULL UNIQUE,
  estudiante_id INT NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  medio ENUM('carnet','nombre') NOT NULL DEFAULT 'carnet',
  registrado_por INT NOT NULL,
  sincronizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ingreso_dia (estudiante_id, fecha),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS novedades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uid CHAR(36) NOT NULL UNIQUE,
  estudiante_id INT NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  tipo ENUM('sin_carnet','tarde','uniforme','otra') NOT NULL,
  detalle VARCHAR(40) NULL,               -- correa, medias, incorrecto
  observacion VARCHAR(500) NULL,          -- obligatoria cuando tipo = otra
  estado ENUM('registrada','anotacion','falta_manual','anulada','justificada') NOT NULL DEFAULT 'registrada',
  motivo_decision VARCHAR(300) NULL,
  decidido_por INT NULL,
  enterado_en DATETIME NULL,              -- acuse del acudiente
  descargos VARCHAR(800) NULL,
  registrado_por INT NOT NULL,
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id),
  FOREIGN KEY (decidido_por) REFERENCES usuarios(id),
  KEY idx_nov_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS excusas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  desde DATE NOT NULL,
  hasta DATE NOT NULL,
  motivo ENUM('enfermedad','cita_medica','calamidad','viaje_tramite','otro') NOT NULL,
  descripcion VARCHAR(500) NOT NULL,
  soporte VARCHAR(160) NULL,              -- ruta del JPG o PDF
  estado ENUM('pendiente','aprobada','rechazada','no_tramitada') NOT NULL DEFAULT 'pendiente',
  comentario VARCHAR(300) NULL,
  enviada_por INT NOT NULL,
  revisada_por INT NULL,
  enviada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revisada_en DATETIME NULL,
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (enviada_por) REFERENCES usuarios(id),
  FOREIGN KEY (revisada_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS asistencia_clase (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  grupo_id INT NOT NULL,
  docente_id INT NOT NULL,
  asignatura VARCHAR(60) NOT NULL,
  fecha DATE NOT NULL,
  presente TINYINT(1) NOT NULL,
  alerta_evasion TINYINT(1) NOT NULL DEFAULT 0, -- ingresó por portería pero no está en clase
  UNIQUE KEY uq_lista (estudiante_id, docente_id, asignatura, fecha),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Avisos que recibe el acudiente. El texto nunca lleva datos sensibles.
CREATE TABLE IF NOT EXISTS avisos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  estudiante_id INT NOT NULL,
  tipo ENUM('anotacion','inasistencia','excusa','salida','general','horario','aseo') NOT NULL,
  texto VARCHAR(300) NOT NULL,
  referencia_id INT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  leido_en DATETIME NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  KEY idx_aviso_usuario (usuario_id, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Días sin control de ingreso en una sede (lluvia u otro motivo). Ese día no se envían
-- avisos de inasistencia ni cuenta como inasistencia en los reportes.
CREATE TABLE IF NOT EXISTS jornadas_sin_control (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATE NOT NULL,
  sede_id CHAR(1) NOT NULL,
  motivo ENUM('lluvia','otro') NOT NULL DEFAULT 'lluvia',
  observacion VARCHAR(300) NULL,
  registrado_por INT NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_jornada (fecha, sede_id),
  FOREIGN KEY (sede_id) REFERENCES sedes(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- ---------- Calendario académico ----------
CREATE TABLE IF NOT EXISTS periodos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  anio SMALLINT NOT NULL,
  numero TINYINT NOT NULL,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  jornada_unica TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_periodo (anio, numero)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Recesos y días sin clase (los festivos de Colombia se calculan solos).
CREATE TABLE IF NOT EXISTS dias_sin_clase (
  id INT AUTO_INCREMENT PRIMARY KEY,
  desde DATE NOT NULL,
  hasta DATE NOT NULL,
  tipo ENUM('receso','sin_clase') NOT NULL,
  motivo VARCHAR(200) NOT NULL,
  sede_id CHAR(1) NULL,                   -- NULL = todo el colegio
  creado_por INT NOT NULL,
  FOREIGN KEY (sede_id) REFERENCES sedes(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Ajustes generales en JSON (horas de los bloques por nivel, hora de corte por lluvia).
CREATE TABLE IF NOT EXISTS ajustes (
  clave VARCHAR(60) PRIMARY KEY,
  valor JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Horario semanal de cada grupo por bloques.
CREATE TABLE IF NOT EXISTS horario (
  grupo_id INT NOT NULL,
  dia TINYINT NOT NULL,                   -- 1 lunes … 5 viernes
  bloque TINYINT NOT NULL,                -- 1 a 7
  asignatura VARCHAR(60) NOT NULL,
  docente_id INT NOT NULL,
  PRIMARY KEY (grupo_id, dia, bloque),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Cambios de horario de un día: un grupo entra tarde, sale temprano o no tiene jornada única.
CREATE TABLE IF NOT EXISTS novedades_horario (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATE NOT NULL,
  alcance ENUM('colegio','sede','grupo') NOT NULL,
  sede_id CHAR(1) NULL,
  grupo_id INT NULL,
  tipo ENUM('ingreso_tarde','salida_temprano','sin_jornada_unica') NOT NULL,
  hora TIME NULL,
  motivo VARCHAR(200) NOT NULL,
  creado_por INT NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_nh_fecha (fecha),
  FOREIGN KEY (sede_id) REFERENCES sedes(id),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Novedades del día para acudientes y docentes (acumulativas, restaurante escolar, etc.).
CREATE TABLE IF NOT EXISTS comunicados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATE NOT NULL,
  alcance ENUM('colegio','sede','grupo') NOT NULL,
  sede_id CHAR(1) NULL,
  grupo_id INT NULL,
  titulo VARCHAR(120) NOT NULL,
  texto VARCHAR(800) NOT NULL,
  creado_por INT NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_com_fecha (fecha),
  FOREIGN KEY (sede_id) REFERENCES sedes(id),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Turnos de aseo que define el director de grupo.
CREATE TABLE IF NOT EXISTS aseo (
  grupo_id INT NOT NULL,
  dia TINYINT NOT NULL,
  estudiante_id INT NOT NULL,
  PRIMARY KEY (grupo_id, dia, estudiante_id),
  FOREIGN KEY (grupo_id) REFERENCES grupos(id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Permisos que registra coordinación: uniforme o llegada tarde, por un rango de fechas.
CREATE TABLE IF NOT EXISTS permisos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  tipo ENUM('uniforme','llegada_tarde') NOT NULL,
  desde DATE NOT NULL,
  hasta DATE NOT NULL,
  hora TIME NULL,                         -- llegada tarde: hasta qué hora puede ingresar
  motivo VARCHAR(200) NOT NULL,
  creado_por INT NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_perm (estudiante_id, desde, hasta),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Tareas automáticas ya hechas (por ejemplo, avisos de lluvia a la hora de corte).
CREATE TABLE IF NOT EXISTS tareas_hechas (
  clave VARCHAR(80) PRIMARY KEY,
  hecho_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Trazabilidad: quién hizo qué y cuándo.
CREATE TABLE IF NOT EXISTS bitacora (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NULL,
  accion VARCHAR(60) NOT NULL,
  detalle VARCHAR(500) NULL,
  ip VARCHAR(45) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  KEY idx_bit_fecha (creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

SET FOREIGN_KEY_CHECKS = 1;
