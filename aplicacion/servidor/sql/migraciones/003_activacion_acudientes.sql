-- Sprint 3: activación de la cuenta del acudiente con cédula + documento + fecha de nacimiento del estudiante.
-- No se edita una migración ya aplicada; los cambios nuevos van en otra con el número siguiente.
ALTER TABLE estudiantes ADD COLUMN fecha_nacimiento DATE NULL AFTER documento;
-- Acelera el conteo de intentos fallidos de activación (bloqueo de 15 minutos).
ALTER TABLE bitacora ADD KEY idx_accion_fecha (accion, creado_en);
