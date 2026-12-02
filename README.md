# GameZone / UltiHub

Proyecto final de Programación Web: plataforma social gamer con torneos, clips,
publicaciones, likes, amigos y panel de administración.

La aplicación ya **no lee los archivos JSON** de `backend/data/`; toda la
información vive en MySQL/MariaDB. Los JSON quedan únicamente como respaldo
histórico.

## 1. Requisitos

- XAMPP con **MariaDB 10.4+** (incluido en XAMPP) y **PHP 8.1+**.
- Extensiones PHP: `pdo_mysql`, `mysqli`, `mbstring`, `fileinfo`, `session`, `json`.

## 2. Base de datos

El script completo está en:

```
database/gamezone_proyecto_final.sql
```

Incluye:

- 12 tablas en InnoDB con `utf8mb4_unicode_ci`.
- Restricciones `fk_`, `chk_` y `uq_`.
- Contraseñas con hash bcrypt (generado con `password_hash` de PHP).
- Datos sensibles cifrados con `AES_ENCRYPT` / `AES_DECRYPT`.
- 4 vistas, 3 procedimientos almacenados y 4 disparadores.
- Transacciones ACID con `COMMIT`, `ROLLBACK` y `SIGNAL SQLSTATE '45000'`.
- Usuarios de mínimo privilegio:
  - `gamezone_admin` → DDL / administración.
  - `gamezone_app` → solo `SELECT`, `INSERT`, `UPDATE`, `DELETE` y `EXECUTE`.

### Importar

Con MariaDB de XAMPP escuchando en el puerto **3307**:

```powershell
C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -P 3307 -u root < database\gamezone_proyecto_final.sql
```

> El script empieza con `DROP DATABASE IF EXISTS gamezone`, así que volver a
> importarlo restaura los datos de demostración desde cero.

### Configuración de la aplicación

`api/config.php` ya está configurado para:

```php
'host' => '127.0.0.1',
'port' => 3307,
'db'   => 'gamezone',
'user' => 'gamezone_app',
'pass' => 'App_GameZone_2026!',
```

La aplicación nunca se conecta como `root`.

## 3. Iniciar la aplicación

Desde la raíz del proyecto:

```powershell
C:\xampp\php\php.exe -S 127.0.0.1:8000 -t . router.php
```

`router.php` impide que desde el navegador se puedan descargar los scripts SQL,
el código de `backend/` o `api/config.php` mientras trabajas en local.

Abre en el navegador:

```
http://127.0.0.1:8000
```

También puedes ejecutar `iniciar.bat`, que levanta MariaDB en el puerto 3307,
inicia el servidor PHP con el router y abre el navegador.

## 4. Credenciales de demostración

| Correo | Contraseña | Rol |
| --- | --- | --- |
| `admin@ultihub.com` | `Admin123!` | Administrador |
| `diego@ultihub.com` | `Gamer123!` | Usuario |
| `ceyla@ultihub.com` | `Gamer123!` | Usuario |
| `erandeni@ultihub.com` | `Demo123!` | Usuario |

## 5. Estructura

```
api/                  Endpoints PHP (auth, usuarios, clips, comentarios, torneos, juegos)
backend/controllers/  Lógica de cada módulo (MVC)
backend/models/       Acceso a datos vía PDO/MySQL
backend/helpers.php   Sesión, respuestas JSON, catálogo de juegos
backend/data/         JSON históricos (respaldo, ya no se usan)
database/             Script local completo + script para hosting
js/ css/ pages/       Frontend
uploads/              Avatares, imágenes y videos subidos
router.php            Protección para el servidor PHP local
.htaccess             Protección equivalente para Apache
```

## 6. Funcionalidades principales

- Registro e inicio de sesión con sesiones PHP y `password_verify`.
- Perfil editable con avatar, plataforma, juego actual y cambio de contraseña.
- Publicaciones y clips con imagen o video, filtros y likes (1 por usuario).
- Comentarios en publicaciones y clips: cualquier usuario autenticado puede
  comentar, y solo el autor o un administrador pueden eliminar el comentario.
- Torneos con cupos, inscripción/cancelación y control transaccional de cupos.
- Panel de administración para torneos, publicaciones y usuarios.
- Auditoría de cambios de rol/estado/contraseña y de torneos en `bitacora_eventos`.

## 7. Despliegue en hosting

La guía paso a paso está en [`DESPLIEGUE.md`](DESPLIEGUE.md). Incluye:

- Cómo publicar gratis en **HelioHost** (Plesk, MariaDB y SSL).
- Alternativas: **GoogieHost** y **Oracle Cloud Always Free**.
- Cómo importar `database/gamezone_hosting.sql` (sin `CREATE DATABASE` ni
  usuarios, para paneles de hosting).
- Cómo configurar `api/config.php` y los permisos de `uploads/`.
- Cómo subir el proyecto a GitHub sin filtrar credenciales.

> GitHub Pages **no** puede ejecutar esta aplicación: solo sirve archivos
> estáticos, no PHP ni MySQL. Para una demo real usa un hosting con PHP y base de
> datos.
