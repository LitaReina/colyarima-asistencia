# Instalación con PHP y MySQL

Pasos para instalar Asistencia Colyarima en un hosting con PHP 8 y MySQL 8 (o MariaDB 10.6 o superior), por ejemplo un plan compartido de un proveedor colombiano.

## 1. Base de datos

1. En el panel del hosting (cPanel u otro), cree una base de datos y un usuario con todos los permisos sobre ella.
2. Abra phpMyAdmin, elija la base y use **Importar** con `sql/01_esquema.sql`.
3. Solo para pruebas, importe también `sql/02_datos_ficticios.sql`. La contraseña de todos los usuarios de prueba es `Colyarima2026`. No cargue este archivo en la base que vaya a tener datos reales.

## 2. Archivos

1. Suba al hosting todo el proyecto, incluida la carpeta `servidor/`.
2. En `servidor/api/`, copie `config.ejemplo.php` como `config.php` y escriba el nombre de la base, el usuario y la contraseña.
3. Ajuste `periodo_inicio` con la fecha en que empezó el periodo académico.
4. La carpeta de soportes de las excusas se crea sola. Si el hosting lo permite, muévala fuera de la carpeta pública y cambie `carpeta_soportes`.

## 3. Activar el modo servidor

En `app/js/config.js` cambie:

```js
modo: 'demo',
```

por:

```js
modo: 'servidor',
```

Desde ese momento la pantalla de ingreso pide usuario y contraseña.

## 4. Antes de usar datos reales

- Active HTTPS en el hosting (casi todos lo ofrecen gratis).
- Cree los usuarios reales y elimine los de prueba.
- Las contraseñas se guardan con `password_hash`; para crear una desde la consola: `php -r 'echo password_hash("clave", PASSWORD_DEFAULT);'`.
- Programe una copia de seguridad semanal de la base de datos.
- Verifique que la política de tratamiento de datos del colegio cubra esta aplicación y que la base esté reportada donde corresponda.

## Acciones de la API

Todas se llaman en `servidor/api/index.php?accion=...` y responden JSON.

| Acción | Rol | Uso |
|---|---|---|
| `login`, `logout`, `sesion` | Todos | Sesión |
| `estudiantes` | Portería, coordinación, docente, secretaría | Lista de estudiantes activos |
| `ingreso`, `novedad`, `sincronizar` | Portería, coordinación | Registros, también los guardados sin conexión |
| `ingresos_hoy`, `cerrar_ingreso` | Portería, coordinación | Ingresos del día y avisos de inasistencia |
| `panel`, `decidir_novedad`, `revisar_excusa`, `bitacora` | Coordinación, secretaría | Panel del día y decisiones |
| `mis_estudiantes`, `avisos`, `enterado`, `excusa`, `mis_excusas` | Acudiente | Avisos y excusas |
| `soporte` | Coordinación, secretaría, acudiente | Descarga del soporte de una excusa |
| `mis_grupos`, `lista`, `guardar_lista` | Docente | Lista de clase |
