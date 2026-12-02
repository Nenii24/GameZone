# Despliegue de GameZone / UltiHub en un hosting gratuito

Esta guía explica cómo publicar la aplicación en internet **sin GitHub Pages**,
porque Pages solo sirve HTML, CSS y JavaScript: no ejecuta PHP ni conecta con
MySQL/MariaDB.

La opción recomendada es **HelioHost (servidor Johnny)**, un hosting gratuito con
PHP 8, MariaDB, phpMyAdmin, Plesk y SSL. También se incluyen alternativas por si
no consigues cupo.

---

## 0. Resumen rápido

| Opción | PHP + MySQL | ¿Sirve para este proyecto? | Dificultad |
| --- | --- | --- | --- |
| **HelioHost Johnny** | Sí | **Sí** (recomendada) | Media: hay que conseguir cupo |
| **GoogieHost Free** | Sí | Sí, si acepta procedimientos y triggers | Baja: registro inmediato |
| **Oracle Cloud Always Free** | Sí | Sí, con control total | Alta: administras un VPS |
| **GitHub Pages** | No | **No**: solo archivos estáticos | Baja, pero insuficiente |
| **InfinityFree** | Sí, pero sin procedimientos | **No** para este proyecto | Baja |

> El proyecto necesita **procedimientos almacenados, triggers, vistas y
> transacciones**. InfinityFree no permite procedimientos almacenados, así que
> no es una opción para la entrega completa.

### Archivos importantes

| Archivo | Para qué sirve |
| --- | --- |
| `database/gamezone_proyecto_final.sql` | Instalación local en XAMPP: crea la base, usuarios, permisos y pruebas |
| `database/gamezone_hosting.sql` | Instalación en hosting: **no** crea base ni usuarios; solo tablas, datos, vistas, procedimientos y triggers |
| `api/config.php` | Credenciales de conexión. **No se sube a Git** |
| `.htaccess` | Protege `backend/`, `database/`, `.sql`, `config.php`, etc. en Apache |
| `router.php` | Protección equivalente para el servidor PHP local (`php -S`) |

---

## 1. Preparar el proyecto antes de subirlo

### 1.1 Elige qué subir

Al hosting sube **solo lo que la aplicación necesita**:

```
api/
assets/
backend/
css/
js/
pages/
uploads/
index.html
.htaccess
```

No subas:

```
.git/
node_modules/
database/          ← scripts SQL; no hacen falta en el servidor
pruebas.http
iniciar.bat
README.md
DESPLIEGUE.md
package.json
package-lock.json
```

`backend/` sí se sube porque contiene las clases PHP. Gracias a `.htaccess`, no se
puede acceder a ella desde el navegador.

### 1.2 Revisa `api/config.php`

En local debe seguir apuntando a XAMPP:

```php
'host' => '127.0.0.1',
'port' => 3307,
'db'   => 'gamezone',
'user' => 'gamezone_app',
'pass' => 'App_GameZone_2026!',
```

En el hosting cambiarás esos valores por los del panel. **Nunca subas
`api/config.php` a GitHub**; ya está en `.gitignore`.

### 1.3 Base de datos para hosting

El archivo que se importa en el hosting es:

```
database/gamezone_hosting.sql
```

Este archivo:

- No contiene `CREATE DATABASE`, `USE`, `CREATE USER` ni `GRANT`.
- Crea las 12 tablas, los datos de demostración, las 4 vistas, los 3
  procedimientos y los 4 triggers.
- Al inicio elimina las tablas/vistas/procedimientos con el mismo nombre.

> **Advertencia:** si lo reimportas sobre una base que ya tiene datos, esos datos
> se pierden. Úsalo para la primera instalación o para reiniciar la demo.

---

## 2. Opción recomendada: HelioHost (Johnny, gratis)

HelioHost ofrece:

- 1 GB de disco.
- PHP 8.x.
- MariaDB con phpMyAdmin.
- Plesk.
- Dominio o subdominio gratuito.
- SSL gratuito.
- Sin anuncios forzados.

### 2.1 Crear la cuenta

1. Entra a <https://heliohost.org/signup/>.
2. Elige el plan **Johnny** (gratis).
3. Los cupos gratuitos se abren **a las 00:00 y a las 12:00 UTC**. A veces se
   llenan en segundos. Si aparece “That plan is already full”, intenta en el
   siguiente horario.
4. Cuando se abra el formulario, escribe tu correo. Tendrás alrededor de una
   hora para terminar el registro.
5. Elige:
   - Nombre de usuario.
   - Contraseña.
   - Un subdominio gratuito, por ejemplo `tunombre.helioho.st` (el sufijo exacto
     lo muestra el formulario).
6. Espera **hasta 2 horas** a que la cuenta se active. Puedes revisar el estado
   en <https://heliohost.org/status/>.

> **Truco:** si no quieres esperar a los horarios gratuitos, HelioHost acepta una
> donación única de 2 USD para crear una cuenta **Tommy** sin esperar cupo. No es
> obligatorio; el plan Johnny es gratis.

### 2.2 Entrar a Plesk

1. Entra a <https://heliohost.org/login/>.
2. Inicia sesión y pulsa **Continue to Plesk**.
3. En Plesk verás tu dominio o subdominio.

### 2.3 Crear la base de datos

1. En Plesk, abre **Databases**.
2. Pulsa **Add Database**.
3. Completa:
   - **Database name:** `gamezone` (Plesk le añadirá tu usuario delante; por
     ejemplo, `juan_gamezone`).
   - **Server:** `localhost:3306`.
   - **User:** deja la opción de crear usuario y usa el mismo nombre o el que
     proponga Plesk. También quedará con prefijo.
   - **Password:** una contraseña fuerte. **Apúntala.**
   - **Access:** local connections only.
4. Pulsa **OK**.
5. Anota el **nombre exacto de la base** y el **usuario exacto**. Los necesitas
   para `api/config.php`.

### 2.4 Importar la base de datos

1. En la ficha de la base de datos, pulsa **phpMyAdmin**.
2. En phpMyAdmin, selecciona tu base en la columna izquierda.
3. Abre la pestaña **Import**.
4. Elige el archivo `database/gamezone_hosting.sql`.
5. Verifica:
   - Character set: `utf-8`.
   - Format: `SQL`.
6. Pulsa **Import** (o **Go**).

Debe terminar sin errores. Luego comprueba:

- **12 tablas** en la columna izquierda.
- Pestaña **Views**: 4 vistas.
- Pestaña **Routines**: 3 procedimientos.
- En cada tabla, pestaña **Triggers**: 4 triggers en total.

También puedes ejecutar esta consulta en la pestaña **SQL**:

```sql
SELECT 'tablas' AS tipo, COUNT(*) AS total
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
UNION ALL
SELECT 'vistas', COUNT(*)
FROM information_schema.views
WHERE table_schema = DATABASE()
UNION ALL
SELECT 'procedimientos', COUNT(*)
FROM information_schema.routines
WHERE routine_schema = DATABASE() AND routine_type = 'PROCEDURE'
UNION ALL
SELECT 'triggers', COUNT(*)
FROM information_schema.triggers
WHERE trigger_schema = DATABASE();
```

Resultado esperado: `12`, `4`, `3`, `4`.

### 2.5 Configurar `api/config.php`

Edita `api/config.php` **en el servidor** (Plesk → File Manager) o edítalo en tu
PC antes de subirlo. Debe quedar así, con tus datos reales:

```php
<?php

return [
    'host' => 'localhost',
    'port' => 3306,
    'db'   => 'juan_gamezone',      // el nombre exacto de Plesk
    'user' => 'juan_gamezone',      // el usuario exacto de Plesk
    'pass' => 'TU_CONTRASEÑA_REAL',
];
```

Si tu panel muestra otro host o puerto, usa los que indique. En HelioHost lo
normal es `localhost` y `3306`.

### 2.6 Subir los archivos

1. En Plesk, abre **Files** o **File Manager**.
2. Entra a la carpeta pública del dominio. Normalmente es `httpdocs`.
3. Sube el contenido del proyecto (no la carpeta que lo contiene):
   - `index.html`
   - `.htaccess`
   - `api/`, `assets/`, `backend/`, `css/`, `js/`, `pages/`, `uploads/`
4. Si el File Manager no permite subir carpetas completas, comprime el proyecto
   en un `.zip`, súbelo y usa **Extract Files**. Luego borra el `.zip`.
5. Comprueba que `index.html` quedó directamente en `httpdocs/index.html`, no en
   `httpdocs/gamezone/index.html` (a menos que quieras publicarlo en
   `https://tudominio/gamezone/`).

### 2.7 Permisos de `uploads/`

La aplicación guarda avatares, imágenes, videos e imágenes de torneos en
`uploads/`.

1. En File Manager, selecciona `uploads/`.
2. Ajusta permisos a **755** (o **775** si el panel lo permite).
3. Haz lo mismo con sus subcarpetas:
   - `uploads/avatares/`
   - `uploads/imagenes/`
   - `uploads/torneos/`
   - `uploads/videos/`

Si los permisos están mal, las subidas fallan con errores de escritura.

### 2.8 Activar HTTPS

1. En Plesk, abre **SSL/TLS Certificates**.
2. Instala un certificado **Let's Encrypt** gratuito para tu dominio o
   subdominio.
3. En **Hosting Settings**, activa **Redirect HTTP to HTTPS** si está
   disponible.

La app usa rutas relativas y cookies de sesión del mismo dominio, así que
funciona igual en HTTP y HTTPS. Aun así, usa HTTPS para no enviar contraseñas en
texto plano.

### 2.9 Probar

Abre:

```
https://tunombre.helioho.st/
```

Prueba en este orden:

1. La página principal carga con estilos e imágenes.
2. `https://tunombre.helioho.st/api/clips.php` devuelve JSON.
3. Inicia sesión con `admin@ultihub.com` / `Admin123!`.
4. Da “Me gusta” a una publicación.
5. Abre los comentarios y publica uno.
6. Borra tu comentario.
7. Abre un torneo e inscríbete.
8. Cierra sesión y vuelve a entrar.

Si algo falla, revisa la sección de problemas comunes.

---

## 3. Opción alternativa: GoogieHost Free

GoogieHost es más rápido de registrar, pero tiene menos garantías:

- 1 GB de disco.
- 1 sitio y 1 base de datos MySQL.
- PHP 8.x, DirectAdmin, phpMyAdmin y SSL.
- Suspensión por inactividad: **inicia sesión al menos cada 15 días**.
- No garantiza respaldos.

### 3.1 Crear la cuenta

1. Entra a <https://googiehost.com/freehosting>.
2. Pulsa **Order Free Hosting** o el botón equivalente.
3. Registra un correo real.
4. Elige un subdominio gratuito o conecta un dominio propio.
5. Espera el correo de activación y entra al área de cliente.
6. Abre **DirectAdmin**.

### 3.2 Crear la base de datos

1. En DirectAdmin, busca **MySQL Management**.
2. Crea una base de datos y un usuario.
3. Anota:
   - Nombre de la base.
   - Usuario.
   - Contraseña.
   - Host de la base (normalmente `localhost`; DirectAdmin lo muestra).

### 3.3 Importar

1. Abre **phpMyAdmin** desde DirectAdmin.
2. Selecciona la base.
3. Importa `database/gamezone_hosting.sql`.
4. Verifica que se crearon las 12 tablas, 4 vistas, 3 procedimientos y 4
   triggers.

> Si el import falla al crear procedimientos o triggers, GoogieHost no es
> compatible con la entrega completa. En ese caso usa HelioHost u Oracle Cloud.

### 3.4 Subir y configurar

1. En DirectAdmin, abre **File Manager**.
2. Entra a `public_html` (o `domains/tudominio/public_html`).
3. Sube los mismos archivos de la sección 2.6.
4. Edita `api/config.php` con los datos de DirectAdmin.
5. Ajusta permisos de `uploads/` a 755/775.
6. Activa SSL en DirectAdmin.
7. Prueba la aplicación.

---

## 4. Opción avanzada: Oracle Cloud Always Free

Si quieres un servidor completo, sin las limitaciones de un hosting compartido,
Oracle Cloud ofrece una instancia **Always Free**. Necesitas tarjeta para
verificar la identidad (no cobra si te quedas en el plan gratuito).

Ventajas:

- Control total (root).
- Puedes crear `gamezone_admin` y `gamezone_app` con permisos separados.
- Puedes instalar Apache, PHP y MariaDB a tu manera.
- No hay restricciones de procedimientos/triggers.

Pasos generales:

1. Crea una cuenta en <https://www.oracle.com/cloud/free/>.
2. Crea una instancia **Always Free** con Ubuntu 22.04/24.04.
3. Abre los puertos **80** y **443** en la Security List y en el firewall de la
   instancia.
4. Conéctate por SSH.
5. Instala Apache, PHP y MariaDB:

```bash
sudo apt update
sudo apt install -y apache2 php php-mysql mariadb-server unzip
sudo mysql_secure_installation
```

6. Copia el proyecto a `/var/www/html` y ajusta permisos.
7. Crea la base con el script local (`gamezone_proyecto_final.sql`) o crea la
   base y usa `gamezone_hosting.sql`.
8. Configura `api/config.php` con el usuario de la base.
9. Activa `mod_rewrite` y permite `.htaccess`:

```bash
sudo a2enmod rewrite
sudo nano /etc/apache2/apache2.conf
# Dentro de <Directory /var/www/>:
# AllowOverride All
sudo systemctl restart apache2
```

10. Instala SSL con Certbot:

```bash
sudo apt install -y certbot python3-certbot-apache
sudo certbot --apache
```

Esta opción es la más potente, pero también la que más tiempo requiere. Si la
necesitas, se puede preparar una guía específica con los comandos exactos.

---

## 5. Subir el proyecto a GitHub

GitHub sirve como respaldo y control de versiones, no como servidor de la
aplicación.

```powershell
git init
git add .
git status
git commit -m "Proyecto GameZone / UltiHub con MySQL y comentarios"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

Antes de hacer `git add .`:

- Confirma que `api/config.php` **no** aparece en `git status` (debe estar
  ignorado).
- No subas `.env`, bases de datos reales ni respaldos con datos personales.
- Los videos de `uploads/videos/` pesan alrededor de 55 MB. GitHub acepta
  archivos de hasta 100 MB, pero si el repositorio se vuelve lento, puedes usar
  **Git LFS** o subir los videos directamente al hosting y excluirlos del repo.

### ¿Y GitHub Pages?

GitHub Pages puede mostrar `index.html`, CSS e imágenes, pero:

- No ejecuta PHP.
- No conecta con MySQL.
- No procesa login, comentarios, likes ni torneos.

Si activas Pages, la página se verá, pero las llamadas a `api/*.php` fallarán.
Para una demo real usa HelioHost, GoogieHost u Oracle Cloud.

---

## 6. Problemas comunes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Página en blanco o error 500 | Error de PHP o configuración | Revisa el log de errores en Plesk/DirectAdmin; suele ser `api/config.php` mal configurado |
| `SQLSTATE[HY000] [1045]` | Usuario o contraseña incorrectos | Copia exactamente el usuario y contraseña del panel |
| `SQLSTATE[HY000] [2002]` | Host o puerto incorrectos | Usa `localhost` y `3306` en HelioHost; revisa el panel |
| `SQLSTATE[HY000] [1044]` | La base no existe o el usuario no tiene permisos | Verifica el nombre exacto con prefijo y los privilegios en el panel |
| Error al crear triggers/procedimientos | El usuario no tiene privilegios de estructura | En Plesk, revisa los privilegios del usuario; si persiste, abre ticket al hosting |
| `#1419` al crear triggers | Binlog activo y falta SUPER | Pide al hosting que active `log_bin_trust_function_creators` o usa un VPS |
| No cargan CSS, JS o imágenes | Archivos subidos en otra carpeta | `index.html` debe estar en `httpdocs/` o `public_html/`; respeta mayúsculas/minúsculas |
| Las subidas fallan | `uploads/` sin permisos o límite de tamaño | Permisos 755/775; ajusta `upload_max_filesize` y `post_max_size` en PHP Settings |
| La sesión no se mantiene | Cookies bloqueadas o dominio distinto | Usa el mismo dominio y HTTPS; no mezcles `www` con el dominio sin `www` |
| Error 403 al abrir `api/config.php` | Protección de `.htaccess` | Es correcto: ese archivo no debe abrirse desde el navegador |
| `.htaccess` provoca error 500 | El hosting no permite `Options` o `Require` | Comenta el bloque `Options -Indexes` o usa la sección de Apache 2.2 |

### Verificar la versión de PHP

En Plesk: **PHP Settings** → elige **PHP 8.1, 8.2 o 8.3**.
En DirectAdmin: **PHP Version Selector**.

La app necesita PHP 8.1 o superior y las extensiones `pdo_mysql`, `mbstring`,
`fileinfo`, `session` y `json`. En hostings normales vienen activas.

### Verificar que la base tiene los datos demo

En phpMyAdmin, pestaña **SQL**:

```sql
SELECT COUNT(*) FROM usuarios;        -- 4
SELECT COUNT(*) FROM publicaciones;   -- 5
SELECT COUNT(*) FROM comentarios;     -- 7
SELECT COUNT(*) FROM torneos;         -- 4
```

---

## 7. Seguridad antes de entregar

- Cambia la contraseña del usuario administrador desde la aplicación.
- Cambia la clave AES de demostración si vas a guardar datos reales. La clave
  actual está en el script SQL y es solo para la demo.
- No dejes `database/`, `pruebas.http` ni `README.md` accesibles en el servidor.
  `.htaccess` los bloquea, pero lo ideal es no subirlos.
- No subas `api/config.php` al repositorio.
- Haz un respaldo de la base desde phpMyAdmin (**Export**) y de los archivos
  desde el panel.
- Si el hosting lo permite, mantén `uploads/` sin permisos de ejecución.

---

## 8. Checklist final

- [ ] Cuenta de hosting activa.
- [ ] Base de datos creada con usuario y contraseña anotados.
- [ ] `database/gamezone_hosting.sql` importado sin errores.
- [ ] 12 tablas, 4 vistas, 3 procedimientos y 4 triggers verificados.
- [ ] `api/config.php` con los datos del hosting.
- [ ] Archivos subidos a `httpdocs/` o `public_html/`.
- [ ] `uploads/` con permisos de escritura.
- [ ] SSL activo y HTTPS funcionando.
- [ ] Login, likes, comentarios, torneos y panel admin probados.
- [ ] Respaldo de base y archivos descargado.
