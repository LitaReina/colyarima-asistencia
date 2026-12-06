-- Datos ficticios para probar la aplicación. Contraseña de todos los usuarios: Colyarima2026
-- Cámbiela antes de usar la aplicación con datos reales.
SET NAMES utf8mb4;

INSERT INTO sedes (id, nombre) VALUES ('A', 'Sede A · Principal'), ('B', 'Sede B · Escuela Yarima'), ('C', 'Sede C · Campo 50'), ('D', 'Sede D · Las Clavellinas'), ('F', 'Sede F · El Paraíso'), ('G', 'Sede G · Puerto Rico'), ('H', 'Sede H · Los Colorados');
INSERT INTO grupos (id, sede_id, nombre, anio) VALUES (1, 'A', '6°1', 2026), (2, 'A', '8°2', 2026), (3, 'A', '10°1', 2026), (4, 'A', '11°1', 2026), (5, 'B', '3°1', 2026);
INSERT INTO usuarios (id, usuario, nombre, rol, sede_id, telefono, documento, clave_hash) VALUES
(1, 'porteria.a', 'Portería Sede A', 'porteria', 'A', NULL, NULL, '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(2, 'porteria.b', 'Portería Sede B', 'porteria', 'B', NULL, NULL, '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(3, 'coordinacion', 'Coordinación de convivencia', 'coordinacion', NULL, NULL, NULL, '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(4, 'secretaria', 'Secretaría académica', 'secretaria', NULL, NULL, NULL, '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(5, 'doc.mora', 'Ana Lucía Mora', 'docente', 'A', NULL, '91000655', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(6, 'doc.pinto', 'Hernán Pinto', 'docente', 'A', NULL, '91000786', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(7, 'doc.salcedo', 'Marta Salcedo', 'docente', 'B', NULL, '91000917', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(8, 'doc.arenas', 'Diego Arenas', 'docente', 'A', NULL, '91001048', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(9, 'doc.plata', 'Rocío Plata', 'docente', 'A', NULL, '91001179', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(10, 'doc.quiroga', 'Fabián Quiroga', 'docente', 'A', NULL, '91001310', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(11, 'doc.cardenas', 'Nelly Cárdenas', 'docente', 'A', NULL, '91001441', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(12, 'orientacion', 'Yolanda Serrano', 'orientacion', NULL, NULL, NULL, '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(13, 'doc.rueda', 'Óscar Rueda', 'docente', 'A', NULL, '91001703', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(14, 'doc.villamizar', 'Liced Villamizar', 'docente', 'A', NULL, '91001834', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(15, 'doc.barrera', 'Edwin Barrera', 'docente', 'B', NULL, '91001965', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(16, 'doc.ojeda', 'Carmen Ojeda', 'docente', 'B', NULL, '91002096', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(101, 'acudiente1', 'Gloria Arenas', 'acudiente', NULL, '315 614 9385', '190904006', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(102, 'acudiente2', 'Wilson Báez', 'acudiente', NULL, '311 328 7891', '757923749', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(103, 'acudiente3', 'Luz Marina Cáceres', 'acudiente', NULL, '319 660 9042', '904140765', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(104, 'acudiente4', 'Édgar Duarte', 'acudiente', NULL, '319 551 4931', '869407983', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(105, 'acudiente5', 'Rocío Ferreira', 'acudiente', NULL, '319 182 2814', '65721764', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(106, 'acudiente6', 'Fabio Galvis', 'acudiente', NULL, '311 560 1188', '371421828', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(107, 'acudiente7', 'Yolanda Hernández', 'acudiente', NULL, '317 795 6148', '937844773', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(108, 'acudiente8', 'Jairo Jaimes', 'acudiente', NULL, '316 357 6696', '288727008', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(109, 'acudiente9', 'Sandra León', 'acudiente', NULL, '315 924 7166', '1060846851', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(110, 'acudiente10', 'Hernando Martínez', 'acudiente', NULL, '318 753 2250', '863979098', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(111, 'acudiente11', 'Nubia Navas', 'acudiente', NULL, '315 191 9815', '839435574', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(112, 'acudiente12', 'Orlando Ortiz', 'acudiente', NULL, '314 568 3308', '376663472', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(113, 'acudiente13', 'Claudia Pineda', 'acudiente', NULL, '319 416 1405', '1004107657', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(114, 'acudiente14', 'Rubén Quintero', 'acudiente', NULL, '315 472 8554', '973312162', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(115, 'acudiente15', 'Elsa Ramírez', 'acudiente', NULL, '311 508 9166', '516352586', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(116, 'acudiente16', 'Alirio Sánchez', 'acudiente', NULL, '311 535 9296', '994176056', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(117, 'acudiente17', 'Marleny Torres', 'acudiente', NULL, '319 996 9045', '924730688', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(118, 'acudiente18', 'Javier Uribe', 'acudiente', NULL, '318 364 7880', '490508601', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(119, 'acudiente19', 'Doris Vargas', 'acudiente', NULL, '317 625 9486', '668590520', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(120, 'acudiente20', 'Ramiro Zambrano', 'acudiente', NULL, '310 689 4678', '927548086', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(121, 'acudiente21', 'Esperanza Acevedo', 'acudiente', NULL, '312 937 1800', '885299757', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(122, 'acudiente22', 'Germán Becerra', 'acudiente', NULL, '318 786 2680', '1096718374', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(123, 'acudiente23', 'Blanca Cristancho', 'acudiente', NULL, '319 539 8701', '833203091', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(124, 'acudiente24', 'Álvaro Delgado', 'acudiente', NULL, '317 334 2999', '215914319', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(125, 'acudiente25', 'Miryam Espinosa', 'acudiente', NULL, '317 790 8690', '735882330', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(126, 'acudiente26', 'Nelson Flórez', 'acudiente', NULL, '318 357 7587', '830213565', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(127, 'acudiente27', 'Patricia García', 'acudiente', NULL, '314 661 9223', '782142805', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa'),
(128, 'acudiente28', 'Isidro Ibáñez', 'acudiente', NULL, '317 924 7585', '812819208', '$2y$10$603.BaYeV8FCh5tUCe.xnOFc4Dd3R9f905l26b93MoakVGNbSFExa');
UPDATE grupos SET director_id = 9 WHERE id = 1;
UPDATE grupos SET director_id = 5 WHERE id = 2;
UPDATE grupos SET director_id = 8 WHERE id = 3;
UPDATE grupos SET director_id = 6 WHERE id = 4;
UPDATE grupos SET director_id = 7 WHERE id = 5;
INSERT INTO estudiantes (id, codigo, documento, nombres, apellidos, grupo_id) VALUES
(1, '20407', '1097007919', 'Valentina', 'Arenas Quiroga', 1),
(2, '20414', '1097015838', 'Juan Esteban', 'Báez Mantilla', 1),
(3, '20421', '1097023757', 'Sara Lucía', 'Cáceres Ruiz', 1),
(4, '20428', '1097031676', 'Miguel Ángel', 'Duarte Pabón', 1),
(5, '20435', '1097039595', 'Mariana', 'Ferreira Olarte', 1),
(6, '20442', '1097047514', 'Santiago', 'Galvis Rincón', 1),
(7, '20449', '1097055433', 'Laura Sofía', 'Hernández Vera', 2),
(8, '20456', '1097063352', 'Andrés Felipe', 'Jaimes Toloza', 2),
(9, '20463', '1097071271', 'Isabella', 'León Camacho', 2),
(10, '20470', '1097079190', 'Kevin Yesid', 'Martínez Ardila', 2),
(11, '20477', '1097087109', 'Daniela', 'Navas Prada', 2),
(12, '20484', '1097095028', 'Samuel', 'Ortiz Díaz', 2),
(13, '20491', '1097102947', 'Paula Andrea', 'Pineda Suárez', 2),
(14, '20498', '1097110866', 'Nicolás', 'Quintero Bayona', 3),
(15, '20505', '1097118785', 'Karen Dayana', 'Ramírez Castellanos', 3),
(16, '20512', '1097126704', 'Brayan Stiven', 'Sánchez Luna', 3),
(17, '20519', '1097134623', 'Ángela María', 'Torres Gélvez', 3),
(18, '20526', '1097142542', 'Julián David', 'Uribe Méndez', 3),
(19, '20533', '1097150461', 'Tatiana', 'Vargas Peña', 3),
(20, '20540', '1097158380', 'Camilo Andrés', 'Zambrano Ortiz', 4),
(21, '20547', '1097166299', 'Natalia', 'Acevedo Rueda', 4),
(22, '20554', '1097174218', 'Sebastián', 'Becerra Calderón', 4),
(23, '20561', '1097182137', 'Yuliana', 'Cristancho Mora', 4),
(24, '20568', '1097190056', 'Óscar Iván', 'Delgado Arias', 4),
(25, '20575', '1097197975', 'Emily', 'Espinosa Tarazona', 5),
(26, '20582', '1097205894', 'Thiago', 'Flórez Niño', 5),
(27, '20589', '1097213813', 'Salomé', 'García Patiño', 5),
(28, '20596', '1097221732', 'Matías', 'Hernández Vera', 5),
(29, '20603', '1097229651', 'Luciana', 'Ibáñez Solano', 5);
INSERT INTO estudiante_acudiente (estudiante_id, usuario_id, parentesco) VALUES (1, 101, 'Madre'), (2, 102, 'Abuelo'), (3, 103, 'Tía'), (4, 104, 'Padre'), (5, 105, 'Madre'), (6, 106, 'Abuelo'), (7, 107, 'Tía'), (8, 108, 'Padre'), (9, 109, 'Madre'), (10, 110, 'Abuelo'), (11, 111, 'Tía'), (12, 112, 'Padre'), (13, 113, 'Madre'), (14, 114, 'Abuelo'), (15, 115, 'Tía'), (16, 116, 'Padre'), (17, 117, 'Madre'), (18, 118, 'Abuelo'), (19, 119, 'Tía'), (20, 120, 'Padre'), (21, 121, 'Madre'), (22, 122, 'Abuelo'), (23, 123, 'Tía'), (24, 124, 'Padre'), (25, 125, 'Madre'), (26, 126, 'Abuelo'), (27, 127, 'Tía'), (28, 107, 'Tía'), (29, 128, 'Padre');
INSERT INTO docente_grupo (usuario_id, grupo_id, asignatura, intensidad) VALUES (5, 1, 'Matemáticas', 5), (8, 1, 'Lengua castellana', 5), (9, 1, 'Ciencias naturales', 4), (6, 1, 'Ciencias sociales', 4), (11, 1, 'Inglés', 3), (10, 1, 'Educación física', 2), (6, 1, 'Axiología', 2), (9, 1, 'Tecnología e informática', 2), (8, 1, 'Artística', 2), (5, 1, 'Economía', 2), (5, 2, 'Matemáticas', 5), (8, 2, 'Lengua castellana', 5), (9, 2, 'Ciencias naturales', 4), (6, 2, 'Ciencias sociales', 4), (11, 2, 'Inglés', 3), (10, 2, 'Educación física', 2), (6, 2, 'Axiología', 2), (9, 2, 'Tecnología e informática', 2), (8, 2, 'Artística', 2), (5, 2, 'Economía', 2), (5, 3, 'Matemáticas', 5), (8, 3, 'Lengua castellana', 5), (9, 3, 'Ciencias naturales', 4), (6, 3, 'Ciencias sociales', 4), (11, 3, 'Inglés', 3), (10, 3, 'Educación física', 2), (6, 3, 'Axiología', 2), (9, 3, 'Tecnología e informática', 2), (8, 3, 'Artística', 2), (5, 3, 'Economía', 2), (5, 4, 'Matemáticas', 5), (8, 4, 'Lengua castellana', 5), (9, 4, 'Ciencias naturales', 4), (6, 4, 'Ciencias sociales', 4), (11, 4, 'Inglés', 3), (10, 4, 'Educación física', 2), (6, 4, 'Axiología', 2), (9, 4, 'Tecnología e informática', 2), (8, 4, 'Artística', 2), (5, 4, 'Economía', 2), (7, 5, 'Matemáticas', 6), (7, 5, 'Lengua castellana', 6), (7, 5, 'Ciencias naturales', 4), (7, 5, 'Ciencias sociales', 4), (7, 5, 'Inglés', 2), (7, 5, 'Educación física', 2), (7, 5, 'Artística', 2), (7, 5, 'Axiología', 2), (7, 5, 'Tecnología e informática', 2);
INSERT INTO horario (grupo_id, dia, bloque, asignatura, docente_id) VALUES (1, 1, 1, 'Matemáticas', 5), (1, 1, 4, 'Matemáticas', 5), (1, 1, 7, 'Matemáticas', 5), (1, 2, 3, 'Matemáticas', 5), (1, 2, 6, 'Matemáticas', 5), (1, 3, 2, 'Lengua castellana', 8), (1, 3, 5, 'Lengua castellana', 8), (1, 4, 1, 'Lengua castellana', 8), (1, 4, 4, 'Lengua castellana', 8), (1, 4, 7, 'Lengua castellana', 8), (1, 5, 3, 'Ciencias naturales', 9), (1, 5, 6, 'Ciencias naturales', 9), (1, 1, 2, 'Ciencias naturales', 9), (1, 1, 5, 'Ciencias naturales', 9), (1, 2, 1, 'Ciencias sociales', 6), (1, 2, 4, 'Ciencias sociales', 6), (1, 2, 7, 'Ciencias sociales', 6), (1, 3, 3, 'Ciencias sociales', 6), (1, 3, 6, 'Inglés', 11), (1, 4, 2, 'Inglés', 11), (1, 4, 5, 'Inglés', 11), (1, 5, 1, 'Educación física', 10), (1, 5, 4, 'Educación física', 10), (1, 5, 7, 'Axiología', 6), (1, 1, 3, 'Axiología', 6), (1, 1, 6, 'Tecnología e informática', 9), (1, 2, 2, 'Tecnología e informática', 9), (1, 2, 5, 'Artística', 8), (1, 3, 1, 'Artística', 8), (1, 3, 4, 'Economía', 5), (1, 3, 7, 'Economía', 5), (2, 1, 2, 'Matemáticas', 5), (2, 1, 5, 'Matemáticas', 5), (2, 2, 1, 'Matemáticas', 5), (2, 2, 4, 'Matemáticas', 5), (2, 2, 7, 'Matemáticas', 5), (2, 3, 3, 'Lengua castellana', 8), (2, 3, 6, 'Lengua castellana', 8), (2, 4, 2, 'Lengua castellana', 8), (2, 4, 5, 'Lengua castellana', 8), (2, 5, 1, 'Lengua castellana', 8), (2, 5, 4, 'Ciencias naturales', 9), (2, 5, 7, 'Ciencias naturales', 9), (2, 1, 3, 'Ciencias naturales', 9), (2, 1, 7, 'Ciencias naturales', 9), (2, 2, 3, 'Ciencias sociales', 6), (2, 2, 6, 'Ciencias sociales', 6), (2, 3, 2, 'Ciencias sociales', 6), (2, 3, 5, 'Ciencias sociales', 6), (2, 4, 1, 'Inglés', 11), (2, 4, 4, 'Inglés', 11), (2, 4, 7, 'Inglés', 11), (2, 5, 3, 'Educación física', 10), (2, 5, 6, 'Educación física', 10), (2, 1, 4, 'Axiología', 6), (2, 2, 2, 'Axiología', 6), (2, 2, 5, 'Tecnología e informática', 9), (2, 3, 1, 'Tecnología e informática', 9), (2, 3, 4, 'Artística', 8), (2, 3, 7, 'Artística', 8), (2, 4, 3, 'Economía', 5), (2, 4, 6, 'Economía', 5), (3, 1, 3, 'Matemáticas', 5), (3, 1, 6, 'Matemáticas', 5), (3, 2, 2, 'Matemáticas', 5), (3, 2, 5, 'Matemáticas', 5), (3, 3, 1, 'Matemáticas', 5), (3, 4, 3, 'Lengua castellana', 8), (3, 4, 6, 'Lengua castellana', 8), (3, 5, 2, 'Lengua castellana', 8), (3, 5, 5, 'Lengua castellana', 8), (3, 1, 1, 'Lengua castellana', 8), (3, 1, 4, 'Ciencias naturales', 9), (3, 2, 1, 'Ciencias naturales', 9), (3, 2, 4, 'Ciencias naturales', 9), (3, 2, 7, 'Ciencias naturales', 9), (3, 3, 4, 'Ciencias sociales', 6), (3, 3, 7, 'Ciencias sociales', 6), (3, 4, 4, 'Ciencias sociales', 6), (3, 4, 7, 'Ciencias sociales', 6), (3, 5, 3, 'Inglés', 11), (3, 5, 6, 'Inglés', 11), (3, 1, 2, 'Inglés', 11), (3, 1, 5, 'Educación física', 10), (3, 2, 3, 'Educación física', 10), (3, 3, 6, 'Axiología', 6), (3, 4, 2, 'Axiología', 6), (3, 4, 5, 'Tecnología e informática', 9), (3, 5, 1, 'Tecnología e informática', 9), (3, 5, 4, 'Artística', 8), (3, 5, 7, 'Artística', 8), (3, 3, 2, 'Economía', 5), (3, 3, 5, 'Economía', 5), (4, 3, 3, 'Matemáticas', 5), (4, 3, 6, 'Matemáticas', 5), (4, 4, 2, 'Matemáticas', 5), (4, 4, 5, 'Matemáticas', 5), (4, 5, 1, 'Matemáticas', 5), (4, 5, 6, 'Lengua castellana', 8), (4, 1, 2, 'Lengua castellana', 8), (4, 1, 5, 'Lengua castellana', 8), (4, 2, 1, 'Lengua castellana', 8), (4, 2, 4, 'Lengua castellana', 8), (4, 3, 2, 'Ciencias naturales', 9), (4, 3, 5, 'Ciencias naturales', 9), (4, 4, 1, 'Ciencias naturales', 9), (4, 4, 4, 'Ciencias naturales', 9), (4, 5, 2, 'Ciencias sociales', 6), (4, 5, 5, 'Ciencias sociales', 6), (4, 1, 1, 'Ciencias sociales', 6), (4, 1, 6, 'Ciencias sociales', 6), (4, 2, 2, 'Inglés', 11), (4, 2, 5, 'Inglés', 11), (4, 3, 1, 'Inglés', 11), (4, 3, 4, 'Educación física', 10), (4, 3, 7, 'Educación física', 10), (4, 4, 3, 'Axiología', 6), (4, 4, 6, 'Axiología', 6), (4, 2, 3, 'Tecnología e informática', 9), (4, 2, 6, 'Tecnología e informática', 9), (4, 5, 3, 'Artística', 8), (4, 1, 3, 'Artística', 8), (4, 4, 7, 'Economía', 5), (4, 5, 4, 'Economía', 5), (5, 1, 1, 'Matemáticas', 7), (5, 1, 4, 'Matemáticas', 7), (5, 2, 1, 'Matemáticas', 7), (5, 2, 4, 'Matemáticas', 7), (5, 3, 1, 'Matemáticas', 7), (5, 3, 4, 'Matemáticas', 7), (5, 4, 1, 'Lengua castellana', 7), (5, 4, 4, 'Lengua castellana', 7), (5, 5, 1, 'Lengua castellana', 7), (5, 5, 4, 'Lengua castellana', 7), (5, 1, 2, 'Lengua castellana', 7), (5, 1, 5, 'Lengua castellana', 7), (5, 2, 2, 'Ciencias naturales', 7), (5, 2, 5, 'Ciencias naturales', 7), (5, 3, 2, 'Ciencias naturales', 7), (5, 3, 5, 'Ciencias naturales', 7), (5, 4, 2, 'Ciencias sociales', 7), (5, 4, 5, 'Ciencias sociales', 7), (5, 5, 2, 'Ciencias sociales', 7), (5, 5, 5, 'Ciencias sociales', 7), (5, 1, 3, 'Inglés', 7), (5, 1, 6, 'Inglés', 7), (5, 2, 3, 'Educación física', 7), (5, 2, 6, 'Educación física', 7), (5, 3, 3, 'Artística', 7), (5, 3, 6, 'Artística', 7), (5, 4, 3, 'Axiología', 7), (5, 4, 6, 'Axiología', 7), (5, 5, 3, 'Tecnología e informática', 7), (5, 5, 6, 'Tecnología e informática', 7);
INSERT INTO periodos (anio, numero, inicio, fin, jornada_unica) VALUES (2026,1,'2026-01-26','2026-04-10',1),(2026,2,'2026-04-13','2026-06-19',1),(2026,3,'2026-07-21','2026-10-02',1),(2026,4,'2026-10-13','2026-12-04',1);
INSERT INTO dias_sin_clase (desde, hasta, tipo, motivo, creado_por) VALUES ('2026-03-30','2026-04-04','receso','Receso de Semana Santa',4),('2026-06-22','2026-07-17','receso','Vacaciones de mitad de año',4),('2026-10-05','2026-10-09','receso','Semana de receso de octubre',4);
INSERT INTO excusas (estudiante_id, desde, hasta, motivo, descripcion, enviada_por, estado)
VALUES (9, CURDATE() - INTERVAL 1 DAY, CURDATE() - INTERVAL 1 DAY, 'cita_medica',
        'Tenía cita de control con el médico en San Vicente.', (SELECT usuario_id FROM estudiante_acudiente WHERE estudiante_id = 9 LIMIT 1), 'pendiente');

-- Historial de prueba: ingresos y novedades de los últimos días hábiles.
DROP PROCEDURE IF EXISTS sembrar_historial;
DELIMITER //
CREATE PROCEDURE sembrar_historial()
BEGIN
  DECLARE d INT DEFAULT 1;
  DECLARE habiles INT DEFAULT 0;
  DECLARE f DATE;
  WHILE habiles < 10 DO
    SET f = CURDATE() - INTERVAL d DAY;
    IF DAYOFWEEK(f) BETWEEN 2 AND 6 AND f NOT IN ('2025-01-01', '2025-01-06', '2025-03-24', '2025-04-17', '2025-04-18', '2025-05-01', '2025-06-02', '2025-06-23', '2025-06-30', '2025-06-30', '2025-07-20', '2025-08-07', '2025-08-18', '2025-10-13', '2025-11-03', '2025-11-17', '2025-12-08', '2025-12-25', '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25')
       AND NOT EXISTS (SELECT 1 FROM dias_sin_clase x WHERE f BETWEEN x.desde AND x.hasta) THEN
      SET habiles = habiles + 1;
      IF habiles = 4 THEN
        INSERT INTO jornadas_sin_control (fecha, sede_id, motivo, observacion, registrado_por) VALUES (f, 'A', 'lluvia', 'Aguacero desde las 6:15 a. m.', 1);
      END IF;
      INSERT IGNORE INTO ingresos (uid, estudiante_id, fecha, hora, medio, registrado_por)
        SELECT UUID(), e.id, f, SEC_TO_TIME(6*3600 + 30*60 + FLOOR(RAND()*40)*60), 'carnet', IF(g.sede_id = 'A', 1, 2)
        FROM estudiantes e JOIN grupos g ON g.id = e.grupo_id
        WHERE (RAND() > 0.06 OR e.id IN (12, 15)) AND NOT (habiles = 4 AND g.sede_id = 'A');
      -- Dos estudiantes con novedades tres días seguidos (reincidencia).
      IF habiles <= 3 THEN
        INSERT INTO novedades (uid, estudiante_id, fecha, hora, tipo, detalle, registrado_por, estado)
          VALUES (UUID(), 12, f, '07:09:00', 'tarde', NULL, 1, 'anotacion'),
                 (UUID(), 15, f, '06:55:00', 'uniforme', IF(habiles = 2, 'medias', 'correa'), 1, 'anotacion');
      END IF;
      IF habiles = 5 THEN
        INSERT INTO novedades (uid, estudiante_id, fecha, hora, tipo, registrado_por, estado, enterado_en)
          VALUES (UUID(), 3, f, '06:58:00', 'sin_carnet', 1, 'anotacion', f + INTERVAL 18 HOUR);
      END IF;
    END IF;
    SET d = d + 1;
  END WHILE;
END //
DELIMITER ;
CALL sembrar_historial();
DROP PROCEDURE sembrar_historial;
