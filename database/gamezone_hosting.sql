-- =====================================================================
-- PROYECTO FINAL - PROGRAMACIÓN WEB
-- Sistema: GameZone / UltiHub
-- SCRIPT PARA HOSTING COMPARTIDO (Plesk, cPanel, DirectAdmin, etc.)
-- Motor: MySQL 8.x / MariaDB 10.4+
-- =====================================================================
-- IMPORTANTE:
--   Este archivo NO crea la base de datos, NO crea usuarios y NO otorga
--   permisos. En un hosting compartido esas tareas se hacen desde el panel
--   de control (Plesk, cPanel o DirectAdmin).
--
-- CÓMO IMPORTARLO:
--   1. Crea la base de datos y su usuario en el panel del hosting.
--   2. Abre phpMyAdmin y selecciona esa base de datos.
--   3. Importa este archivo .sql.
--   4. Configura api/config.php con el host, puerto, base, usuario y
--      contraseña que te dio el panel.
--
-- ADVERTENCIA:
--   Al inicio se eliminan las vistas, tablas y procedimientos con el mismo
--   nombre. Úsalo en una base nueva o cuando quieras reiniciar la demo:
--   si lo reimportas sobre una base con datos, esos datos se pierden.
--
-- Para XAMPP local usa gamezone_proyecto_final.sql, que sí incluye
-- CREATE DATABASE, los usuarios de mínimo privilegio y las pruebas ACID.
-- =====================================================================

SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS vw_comentarios_publicacion;
DROP VIEW IF EXISTS vw_top_publicaciones;
DROP VIEW IF EXISTS vw_resumen_torneos;
DROP VIEW IF EXISTS vw_perfil_publico;

DROP TABLE IF EXISTS comentarios;
DROP TABLE IF EXISTS publicacion_likes;
DROP TABLE IF EXISTS torneo_inscripciones;
DROP TABLE IF EXISTS bitacora_eventos;
DROP TABLE IF EXISTS datos_privados_usuario;
DROP TABLE IF EXISTS usuario_generos;
DROP TABLE IF EXISTS publicaciones;
DROP TABLE IF EXISTS torneos;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS juegos;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS generos;

SET FOREIGN_KEY_CHECKS = 1;

DROP PROCEDURE IF EXISTS sp_registrar_usuario;
DROP PROCEDURE IF EXISTS sp_inscribir_torneo;
DROP PROCEDURE IF EXISTS sp_dar_like;

-- =====================================================================
-- 1. TABLA: USUARIOS
-- =====================================================================
CREATE TABLE usuarios (
    id_usuario        INT AUTO_INCREMENT PRIMARY KEY,
    nombre            VARCHAR(60)  NOT NULL,
    apellido          VARCHAR(60)  NOT NULL,
    edad              TINYINT UNSIGNED NOT NULL,
    nacionalidad      VARCHAR(60)  NOT NULL DEFAULT 'México',
    sexo              ENUM('MASCULINO','FEMENINO','OTRO') NOT NULL DEFAULT 'OTRO',
    gamertag          VARCHAR(30)  NOT NULL,
    correo            VARCHAR(120) NOT NULL,
    password_hash     VARCHAR(255) NOT NULL,
    plataforma        ENUM('PC','PLAYSTATION','XBOX','SWITCH','MOVIL') NOT NULL,
    rol               ENUM('ADMIN','USUARIO') NOT NULL DEFAULT 'USUARIO',
    estado            ENUM('EN_LINEA','EN_PARTIDA','DESCONECTADO') NOT NULL DEFAULT 'DESCONECTADO',
    juego_actual      VARCHAR(80)  NOT NULL DEFAULT 'Explorando UltiHub',
    avatar_url        VARCHAR(255) DEFAULT NULL,
    activo            BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultima_conexion   DATETIME DEFAULT NULL,

    CONSTRAINT uq_usuarios_gamertag UNIQUE (gamertag),
    CONSTRAINT uq_usuarios_correo   UNIQUE (correo),
    CONSTRAINT chk_usuarios_nombre   CHECK (CHAR_LENGTH(nombre) >= 2),
    CONSTRAINT chk_usuarios_apellido CHECK (CHAR_LENGTH(apellido) >= 2),
    CONSTRAINT chk_usuarios_gamertag CHECK (CHAR_LENGTH(gamertag) >= 3),
    CONSTRAINT chk_usuarios_edad     CHECK (edad BETWEEN 13 AND 100),
    CONSTRAINT chk_usuarios_hash     CHECK (CHAR_LENGTH(password_hash) >= 60),
    -- Solo bcrypt ($2...) o Argon2 ($argon...). Rechaza texto plano, MD5 y SHA1.
    CONSTRAINT chk_usuarios_algoritmo CHECK (
        LEFT(password_hash, 2) = '$2' OR LEFT(password_hash, 6) = '$argon'
    )
) ENGINE = InnoDB;

-- =====================================================================
-- 2. TABLA: DATOS PRIVADOS DEL USUARIO (CIFRADOS CON AES)
--    Justificación: contacto y datos de pago para premios de torneos.
-- =====================================================================
CREATE TABLE datos_privados_usuario (
    id_dato_privado     INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario          INT NOT NULL,
    telefono            VARBINARY(255) NOT NULL,
    direccion           VARBINARY(500) NOT NULL,
    cuenta_pago         VARBINARY(255) DEFAULT NULL,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uq_datos_usuario UNIQUE (id_usuario),
    CONSTRAINT fk_datos_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE = InnoDB;

-- =====================================================================
-- 3. TABLA: GÉNEROS (CATÁLOGO)
-- =====================================================================
CREATE TABLE generos (
    id_genero   TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(40) NOT NULL,
    CONSTRAINT uq_generos_nombre UNIQUE (nombre)
) ENGINE = InnoDB;

-- =====================================================================
-- 4. TABLA: USUARIO - GÉNERO (N:M)
-- =====================================================================
CREATE TABLE usuario_generos (
    id_usuario  INT NOT NULL,
    id_genero   TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (id_usuario, id_genero),
    CONSTRAINT fk_ug_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_ug_genero FOREIGN KEY (id_genero)
        REFERENCES generos (id_genero) ON DELETE CASCADE
) ENGINE = InnoDB;

-- =====================================================================
-- 5. TABLA: JUEGOS (CATÁLOGO OFICIAL)
-- =====================================================================
CREATE TABLE juegos (
    id_juego     SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(80) NOT NULL,
    slug         VARCHAR(80) NOT NULL,
    genero       VARCHAR(50) NOT NULL,
    plataforma   VARCHAR(50) NOT NULL,
    precio       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    imagen_url   VARCHAR(255) DEFAULT NULL,
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_juegos_nombre UNIQUE (nombre),
    CONSTRAINT uq_juegos_slug   UNIQUE (slug),
    CONSTRAINT chk_juegos_precio CHECK (precio >= 0)
) ENGINE = InnoDB;

-- =====================================================================
-- 6. TABLA: CATEGORÍAS DE PUBLICACIONES
-- =====================================================================
CREATE TABLE categorias (
    id_categoria TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(40) NOT NULL,
    slug         VARCHAR(40) NOT NULL,
    CONSTRAINT uq_categorias_nombre UNIQUE (nombre),
    CONSTRAINT uq_categorias_slug   UNIQUE (slug)
) ENGINE = InnoDB;

-- =====================================================================
-- 7. TABLA: PUBLICACIONES (POSTS Y CLIPS)
-- =====================================================================
CREATE TABLE publicaciones (
    id_publicacion      INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario          INT DEFAULT NULL,
    id_juego            SMALLINT UNSIGNED NOT NULL,
    id_categoria        TINYINT UNSIGNED NOT NULL,
    titulo              VARCHAR(120) NOT NULL,
    descripcion         TEXT NOT NULL,
    tipo                ENUM('POST','CLIP') NOT NULL DEFAULT 'POST',
    video_url           VARCHAR(255) DEFAULT NULL,
    imagen_url          VARCHAR(255) DEFAULT NULL,
    vistas              INT UNSIGNED NOT NULL DEFAULT 0,
    likes_count         INT UNSIGNED NOT NULL DEFAULT 0,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_pub_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE SET NULL,
    CONSTRAINT fk_pub_juego FOREIGN KEY (id_juego)
        REFERENCES juegos (id_juego) ON DELETE RESTRICT,
    CONSTRAINT fk_pub_categoria FOREIGN KEY (id_categoria)
        REFERENCES categorias (id_categoria) ON DELETE RESTRICT,
    CONSTRAINT chk_pub_titulo CHECK (CHAR_LENGTH(titulo) >= 3),
    CONSTRAINT chk_pub_descripcion CHECK (CHAR_LENGTH(descripcion) >= 5),
    CONSTRAINT chk_pub_likes CHECK (likes_count >= 0)
) ENGINE = InnoDB;

-- =====================================================================
-- 8. TABLA: LIKES (1 POR USUARIO Y PUBLICACIÓN)
-- =====================================================================
CREATE TABLE publicacion_likes (
    id_publicacion INT NOT NULL,
    id_usuario     INT NOT NULL,
    fecha_like     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id_publicacion, id_usuario),
    CONSTRAINT fk_likes_pub FOREIGN KEY (id_publicacion)
        REFERENCES publicaciones (id_publicacion) ON DELETE CASCADE,
    CONSTRAINT fk_likes_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE = InnoDB;

-- =====================================================================
-- 8.1 TABLA: COMENTARIOS EN PUBLICACIONES
--     Relación 1:N con publicaciones y con usuarios. Al eliminar una
--     publicación o un usuario, sus comentarios se eliminan en cascada.
-- =====================================================================
CREATE TABLE comentarios (
    id_comentario       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_publicacion      INT NOT NULL,
    id_usuario          INT NOT NULL,
    contenido           VARCHAR(500) NOT NULL,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_coment_pub FOREIGN KEY (id_publicacion)
        REFERENCES publicaciones (id_publicacion) ON DELETE CASCADE,
    CONSTRAINT fk_coment_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
    CONSTRAINT chk_coment_contenido CHECK (CHAR_LENGTH(contenido) >= 2),

    INDEX idx_comentarios_publicacion (id_publicacion, fecha_creacion),
    INDEX idx_comentarios_usuario (id_usuario)
) ENGINE = InnoDB;

-- =====================================================================
-- 9. TABLA: TORNEOS
-- =====================================================================
CREATE TABLE torneos (
    id_torneo           INT AUTO_INCREMENT PRIMARY KEY,
    titulo              VARCHAR(120) NOT NULL,
    id_juego            SMALLINT UNSIGNED NOT NULL,
    descripcion         TEXT NOT NULL,
    fecha               DATE NOT NULL,
    cupos               SMALLINT UNSIGNED NOT NULL,
    plataforma          VARCHAR(40) NOT NULL,
    premio              VARCHAR(120) NOT NULL DEFAULT 'Por definir',
    imagen_url          VARCHAR(255) DEFAULT NULL,
    estado              ENUM('ABIERTO','LLENO','FINALIZADO','CANCELADO') NOT NULL DEFAULT 'ABIERTO',
    creado_por          INT DEFAULT NULL,
    fecha_creacion      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_torneos_juego FOREIGN KEY (id_juego)
        REFERENCES juegos (id_juego) ON DELETE RESTRICT,
    CONSTRAINT fk_torneos_creador FOREIGN KEY (creado_por)
        REFERENCES usuarios (id_usuario) ON DELETE SET NULL,
    CONSTRAINT chk_torneos_cupos CHECK (cupos > 0),
    CONSTRAINT chk_torneos_titulo CHECK (CHAR_LENGTH(titulo) >= 3)
) ENGINE = InnoDB;

-- =====================================================================
-- 10. TABLA: INSCRIPCIONES A TORNEOS
-- =====================================================================
CREATE TABLE torneo_inscripciones (
    id_inscripcion     INT AUTO_INCREMENT PRIMARY KEY,
    id_torneo          INT NOT NULL,
    id_usuario         INT NOT NULL,
    estado             ENUM('INSCRITO','CANCELADO') NOT NULL DEFAULT 'INSCRITO',
    fecha_inscripcion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_inscripcion UNIQUE (id_torneo, id_usuario),
    CONSTRAINT fk_insc_torneo FOREIGN KEY (id_torneo)
        REFERENCES torneos (id_torneo) ON DELETE CASCADE,
    CONSTRAINT fk_insc_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE = InnoDB;

-- =====================================================================
-- 11. TABLA: BITÁCORA / AUDITORÍA
--     Alimentada por los DISPARADORES de trazabilidad.
-- =====================================================================
CREATE TABLE bitacora_eventos (
    id_bitacora      BIGINT AUTO_INCREMENT PRIMARY KEY,
    tabla_afectada   VARCHAR(50) NOT NULL,
    operacion        ENUM('INSERT','UPDATE','DELETE') NOT NULL,
    id_registro      INT NOT NULL,
    id_usuario       INT DEFAULT NULL,
    descripcion      VARCHAR(255) NOT NULL,
    datos_anteriores JSON DEFAULT NULL,
    datos_nuevos     JSON DEFAULT NULL,
    fecha_evento     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_bitacora_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON DELETE SET NULL
) ENGINE = InnoDB;

-- =====================================================================
-- 12. CARGA INICIAL DE DATOS
-- =====================================================================

-- 12.1 Catálogos
INSERT INTO generos (nombre) VALUES
    ('shooter'),
    ('accion'),
    ('rpg'),
    ('pelea'),
    ('plataformeros'),
    ('ritmo'),
    ('deportes'),
    ('battle royale');

INSERT INTO categorias (nombre, slug) VALUES
    ('Clips', 'clips'),
    ('Esports', 'esports'),
    ('Destacados', 'destacados'),
    ('Comunidad', 'comunidad');

INSERT INTO juegos (nombre, slug, genero, plataforma, precio) VALUES
    ('Fortnite', 'fortnite', 'Battle Royale', 'Crossplay', 0.00),
    ('Valorant', 'valorant', 'Shooter Táctico', 'PC', 0.00),
    ('Rocket League', 'rocket-league', 'Deportes', 'Crossplay', 0.00),
    ('Overwatch', 'overwatch', 'Hero Shooter', 'PC / Consolas', 0.00),
    ('League of Legends', 'league-of-legends', 'MOBA', 'PC', 0.00),
    ('Elden Ring', 'elden-ring', 'RPG de Acción', 'PC / Consolas', 59.99);

-- 12.2 Usuarios (password_hash bcrypt generado con password_hash de PHP)
INSERT INTO usuarios
    (nombre, apellido, edad, nacionalidad, sexo, gamertag, correo, password_hash, plataforma, rol, estado, juego_actual)
VALUES
    ('Administrador', 'UltiHub', 22, 'México', 'OTRO', 'AdminUltiHub', 'admin@ultihub.com',
     '$2y$10$2KaQ3BdilXA802QD/IMM4O5H4HhjFlTvmgcibFzycVg6mLxF1lVQ.',
     'PC', 'ADMIN', 'EN_LINEA', 'Administrando torneos'),
    ('Diego', 'Reyes', 21, 'México', 'MASCULINO', 'Acira', 'diego@ultihub.com',
     '$2y$10$Iuqx.lchgQozWdQ3IDeVtOIx4JPeXMGGKMyUPmu7.xH7Nq/pA5gFi',
     'XBOX', 'USUARIO', 'EN_LINEA', 'Valorant'),
    ('Ceyla', 'Mendoza', 20, 'México', 'FEMENINO', 'Valkyrie#102', 'ceyla@ultihub.com',
     '$2y$10$Iuqx.lchgQozWdQ3IDeVtOIx4JPeXMGGKMyUPmu7.xH7Nq/pA5gFi',
     'PLAYSTATION', 'USUARIO', 'EN_PARTIDA', 'Overwatch 2'),
    ('Erandeni', 'López', 21, 'México', 'FEMENINO', 'ProGamer#77', 'erandeni@ultihub.com',
     '$2y$10$o3ybCpMgDgMddIIixKqvuufcpgFnRCVYiC8FdmZuCVq8/XE9g2mku',
     'SWITCH', 'USUARIO', 'DESCONECTADO', 'Fortnite');

-- 12.3 Datos privados cifrados con AES (la clave debe venir de la app en producción)
SET @clave = 'GameZone_AES_2026_Clave!';

INSERT INTO datos_privados_usuario (id_usuario, telefono, direccion, cuenta_pago) VALUES
    (1, AES_ENCRYPT('6121234567', @clave), AES_ENCRYPT('Av. Universidad 123, La Paz, BCS', @clave), AES_ENCRYPT('4111111111111111', @clave)),
    (2, AES_ENCRYPT('6122345678', @clave), AES_ENCRYPT('Calle Reforma 456, La Paz, BCS', @clave), NULL),
    (3, AES_ENCRYPT('6123456789', @clave), AES_ENCRYPT('Colonia Centro 789, La Paz, BCS', @clave), AES_ENCRYPT('5500000000000004', @clave)),
    (4, AES_ENCRYPT('6124567890', @clave), AES_ENCRYPT('Colonia El Centenario 654, La Paz, BCS', @clave), NULL);

-- 12.4 Géneros por usuario
INSERT INTO usuario_generos (id_usuario, id_genero) VALUES
    (1, 1), (1, 2),
    (2, 1), (2, 3),
    (3, 2), (3, 4),
    (4, 5), (4, 6);

-- 12.5 Publicaciones (likes_count inicia en 0 y se recalcula al final)
INSERT INTO publicaciones
    (id_usuario, id_juego, id_categoria, titulo, descripcion, tipo, video_url, imagen_url, vistas)
VALUES
    (2, 2, 1, 'Valorant - Bring It All',
     'Clip musical oficial de Valorant con jugadas y cinemáticas de agentes.',
     'CLIP', 'uploads/videos/valorant-bring-it-all.mp4', NULL, 1520),
    (3, 4, 2, 'Overwatch 2 x LE SSERAFIM - Perfect Night',
     'Cinemática especial de Overwatch 2 con LE SSERAFIM.',
     'CLIP', 'uploads/videos/overwatch-le-sserafim.mp4', NULL, 2810),
    (4, 1, 3, '¿Escuadra para Fortnite esta noche?',
     'Busco compañeros para Zero Build. Escriban su gamertag y jugamos unas partidas.',
     'POST', NULL, NULL, 950),
    (2, 4, 4, '¿Quién se arma escuadra para el torneo semanal?',
     'Ando buscando 2 personas de soporte o tanque para practicar hoy a las 8 PM.',
     'POST', NULL, NULL, 142),
    (3, 4, 3, 'Mi nueva skin favorita de Juno',
     'Les comparto esta captura de la temporada actual, quedó increíble el diseño.',
     'POST', NULL, 'assets/img/overwatch-juno.jpeg', 410);

-- 12.6 Likes de demostración
INSERT INTO publicacion_likes (id_publicacion, id_usuario) VALUES
    (1, 3), (1, 4),
    (2, 2), (2, 4),
    (3, 2),
    (4, 3),
    (5, 2), (5, 3), (5, 4);

-- Recalculamos el contador para que coincida con la tabla de likes
UPDATE publicaciones p
LEFT JOIN (
    SELECT id_publicacion, COUNT(*) AS total
    FROM publicacion_likes
    GROUP BY id_publicacion
) l ON l.id_publicacion = p.id_publicacion
SET p.likes_count = COALESCE(l.total, 0);

-- 12.7 Torneos
INSERT INTO torneos
    (titulo, id_juego, descripcion, fecha, cupos, plataforma, premio, imagen_url, estado, creado_por)
VALUES
    ('Overwatch Weekly Tournament', 4,
     'Torneo semanal competitivo 5v5 abierto a toda la comunidad. Eliminación directa al mejor de 3 mapas.',
     '2026-12-15', 20, 'PC / Consolas', '1,500 monedas + Insignia de Campeón', 'assets/img/over.jpg', 'ABIERTO', 1),
    ('Valorant AC Series 2', 2,
     'Serie universitaria de Valorant en formato equipos de 5 jugadores.',
     '2026-12-20', 16, 'PC', 'Tarjetas de regalo + Trofeo digital', 'assets/img/overwatch-juno.jpeg', 'ABIERTO', 1),
    ('Fortnite Zero Build Cup', 1,
     'Copa sin construcción en dúos. Tres partidas acumulativas por puntos.',
     '2027-01-10', 100, 'Crossplay', '2,800 Pavos por dúo ganador', 'assets/img/over.jpg', 'ABIERTO', 1),
    ('LoL Clash Universitario', 5,
     'Torneo de Grieta del Invocador para escuadras universitarias.',
     '2027-01-15', 8, 'PC', 'Cofres Hextech + Skin épica', 'assets/img/overwatch-juno.jpeg', 'ABIERTO', 1);

-- 12.8 Inscripciones iniciales
INSERT INTO torneo_inscripciones (id_torneo, id_usuario, estado) VALUES
    (1, 2, 'INSCRITO'),
    (1, 3, 'INSCRITO'),
    (2, 2, 'INSCRITO');

-- 12.9 Comentarios de demostración
INSERT INTO comentarios (id_publicacion, id_usuario, contenido, fecha_creacion) VALUES
    (1, 4, '¡Qué clip! Ese ace en la última ronda estuvo brutal.', '2026-11-28 20:15:00'),
    (1, 3, 'Bring It All nunca falla, ya lo guardé en favoritos.', '2026-11-28 21:02:00'),
    (2, 2, 'La cinemática de LE SSERAFIM está increíble.', '2026-11-29 18:40:00'),
    (2, 4, '¿Alguien para jugar ranked de Overwatch esta noche?', '2026-11-29 19:05:00'),
    (3, 3, 'Yo me apunto, mi gamertag es Valkyrie#102.', '2026-11-30 10:20:00'),
    (4, 4, 'Soy support, puedo cubrir el rol que falte.', '2026-11-30 12:10:00'),
    (5, 2, 'Esa skin de Juno se ve espectacular.', '2026-12-01 09:30:00');

-- =====================================================================
-- 13. VISTAS
-- =====================================================================

-- 13.1 Perfil público con conteo de publicaciones, likes y géneros
CREATE OR REPLACE SQL SECURITY DEFINER VIEW vw_perfil_publico AS
SELECT
    u.id_usuario,
    u.gamertag,
    u.nombre,
    u.apellido,
    u.plataforma,
    u.estado,
    u.juego_actual,
    u.avatar_url,
    u.rol,
    (SELECT COUNT(*)
       FROM publicaciones p
      WHERE p.id_usuario = u.id_usuario
        AND p.activo = TRUE) AS total_publicaciones,
    (SELECT COALESCE(SUM(p.likes_count), 0)
       FROM publicaciones p
      WHERE p.id_usuario = u.id_usuario
        AND p.activo = TRUE) AS likes_recibidos,
    (SELECT GROUP_CONCAT(g.nombre ORDER BY g.nombre SEPARATOR ', ')
       FROM usuario_generos ug
       INNER JOIN generos g ON g.id_genero = ug.id_genero
      WHERE ug.id_usuario = u.id_usuario) AS generos
FROM usuarios u
WHERE u.activo = TRUE;

-- 13.2 Resumen de torneos con cupos disponibles y porcentaje de ocupación
CREATE OR REPLACE SQL SECURITY DEFINER VIEW vw_resumen_torneos AS
SELECT
    t.id_torneo,
    t.titulo,
    j.nombre AS juego,
    t.fecha,
    t.cupos,
    COUNT(i.id_usuario) AS inscritos,
    GREATEST(t.cupos - COUNT(i.id_usuario), 0) AS cupos_disponibles,
    ROUND(COUNT(i.id_usuario) / t.cupos * 100, 2) AS porcentaje_ocupacion,
    t.estado,
    t.plataforma,
    t.premio,
    t.imagen_url
FROM torneos t
INNER JOIN juegos j
        ON j.id_juego = t.id_juego
LEFT JOIN torneo_inscripciones i
       ON i.id_torneo = t.id_torneo AND i.estado = 'INSCRITO'
GROUP BY
    t.id_torneo, t.titulo, j.nombre, t.fecha, t.cupos,
    t.estado, t.plataforma, t.premio, t.imagen_url;

-- 13.3 Top de publicaciones con cálculo de engagement
CREATE OR REPLACE SQL SECURITY DEFINER VIEW vw_top_publicaciones AS
SELECT
    p.id_publicacion,
    p.titulo,
    p.tipo,
    u.gamertag AS autor,
    j.nombre AS juego,
    c.nombre AS categoria,
    p.vistas,
    p.likes_count,
    ROUND(p.likes_count / GREATEST(p.vistas, 1) * 100, 2) AS engagement,
    p.fecha_creacion
FROM publicaciones p
LEFT JOIN usuarios u   ON u.id_usuario = p.id_usuario
INNER JOIN juegos j    ON j.id_juego = p.id_juego
INNER JOIN categorias c ON c.id_categoria = p.id_categoria
WHERE p.activo = TRUE
ORDER BY p.likes_count DESC, p.vistas DESC;

-- 13.4 Comentarios con datos del autor y de la publicación
CREATE OR REPLACE SQL SECURITY DEFINER VIEW vw_comentarios_publicacion AS
SELECT
    c.id_comentario,
    c.id_publicacion,
    p.titulo AS publicacion,
    c.id_usuario,
    u.gamertag AS autor,
    u.avatar_url,
    c.contenido,
    c.fecha_creacion
FROM comentarios c
INNER JOIN publicaciones p ON p.id_publicacion = c.id_publicacion
INNER JOIN usuarios u      ON u.id_usuario = c.id_usuario
WHERE c.activo = TRUE;

-- =====================================================================
-- 14. PROCEDIMIENTOS ALMACENADOS
-- =====================================================================

-- 14.1 Registro de usuario.
--      La contraseña llega YA hasheada desde PHP con password_hash().
--      El procedimiento valida duplicados y persiste el hash.
DELIMITER //

CREATE PROCEDURE sp_registrar_usuario(
    IN  p_nombre        VARCHAR(60),
    IN  p_apellido      VARCHAR(60),
    IN  p_edad          TINYINT,
    IN  p_nacionalidad  VARCHAR(60),
    IN  p_sexo          VARCHAR(15),
    IN  p_gamertag      VARCHAR(30),
    IN  p_correo        VARCHAR(120),
    IN  p_password_hash VARCHAR(255),
    IN  p_plataforma    VARCHAR(15),
    OUT p_id_usuario    INT,
    OUT p_mensaje       VARCHAR(255)
)
BEGIN
    DECLARE v_existe INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Rechazamos cualquier valor que no sea bcrypt o Argon2
    IF p_password_hash IS NULL
       OR (LEFT(p_password_hash, 2) <> '$2' AND LEFT(p_password_hash, 6) <> '$argon') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: La contraseña debe llegar cifrada con bcrypt o Argon2 desde la aplicación.';
    END IF;

    IF UPPER(p_sexo) NOT IN ('MASCULINO','FEMENINO','OTRO') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El sexo debe ser MASCULINO, FEMENINO u OTRO.';
    END IF;

    IF UPPER(p_plataforma) NOT IN ('PC','PLAYSTATION','XBOX','SWITCH','MOVIL') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: La plataforma indicada no es válida.';
    END IF;

    START TRANSACTION;

    SELECT COUNT(*)
      INTO v_existe
      FROM usuarios
     WHERE correo = LOWER(p_correo)
        OR gamertag = p_gamertag;

    IF v_existe > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Ya existe una cuenta con ese correo o gamertag.';
    END IF;

    INSERT INTO usuarios
        (nombre, apellido, edad, nacionalidad, sexo, gamertag, correo,
         password_hash, plataforma, rol, estado, juego_actual)
    VALUES
        (p_nombre, p_apellido, p_edad, COALESCE(p_nacionalidad, 'México'),
         UPPER(p_sexo), p_gamertag, LOWER(p_correo), p_password_hash, UPPER(p_plataforma),
         'USUARIO', 'DESCONECTADO', 'Explorando UltiHub');

    SET p_id_usuario = LAST_INSERT_ID();

    COMMIT;

    SET p_mensaje = 'Usuario registrado correctamente.';
END //

DELIMITER ;

-- 14.2 Inscripción a torneo.
--      TRANSACCIÓN ACID que afecta 2 tablas:
--      torneo_inscripciones (INSERT/UPDATE) y torneos (estado = LLENO).
DELIMITER //

CREATE PROCEDURE sp_inscribir_torneo(
    IN  p_id_torneo INT,
    IN  p_id_usuario INT,
    OUT p_mensaje   VARCHAR(255)
)
BEGIN
    DECLARE v_cupos     INT DEFAULT NULL;
    DECLARE v_estado    VARCHAR(20) DEFAULT NULL;
    DECLARE v_inscritos INT DEFAULT 0;
    DECLARE v_existe    INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- Bloqueamos la fila del torneo para evitar sobreventa de cupos
    SELECT cupos, estado
      INTO v_cupos, v_estado
      FROM torneos
     WHERE id_torneo = p_id_torneo
     FOR UPDATE;

    IF v_cupos IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El torneo especificado no existe.';
    END IF;

    IF v_estado <> 'ABIERTO' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El torneo no está abierto para inscripciones.';
    END IF;

    SELECT COUNT(*)
      INTO v_inscritos
      FROM torneo_inscripciones
     WHERE id_torneo = p_id_torneo
       AND estado = 'INSCRITO';

    IF v_inscritos >= v_cupos THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El torneo ya no tiene cupos disponibles.';
    END IF;

    SELECT COUNT(*)
      INTO v_existe
      FROM torneo_inscripciones
     WHERE id_torneo = p_id_torneo
       AND id_usuario = p_id_usuario
       AND estado = 'INSCRITO';

    IF v_existe > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El usuario ya está inscrito en este torneo.';
    END IF;

    -- Si existía una inscripción cancelada, se reactiva
    INSERT INTO torneo_inscripciones (id_torneo, id_usuario, estado)
    VALUES (p_id_torneo, p_id_usuario, 'INSCRITO')
    ON DUPLICATE KEY UPDATE
        estado = 'INSCRITO',
        fecha_inscripcion = CURRENT_TIMESTAMP;

    -- Segunda tabla afectada dentro de la misma transacción
    IF (v_inscritos + 1) >= v_cupos THEN
        UPDATE torneos
           SET estado = 'LLENO'
         WHERE id_torneo = p_id_torneo;
    END IF;

    COMMIT;

    SET p_mensaje = CONCAT(
        'Inscripción exitosa. Cupos disponibles: ',
        GREATEST(v_cupos - (v_inscritos + 1), 0)
    );
END //

DELIMITER ;

-- 14.3 Like / unlike.
--      TRANSACCIÓN ACID que afecta 2 tablas:
--      publicacion_likes (INSERT/DELETE) y publicaciones (likes_count).
DELIMITER //

CREATE PROCEDURE sp_dar_like(
    IN  p_id_publicacion INT,
    IN  p_id_usuario     INT,
    OUT p_accion         VARCHAR(20)
)
BEGIN
    DECLARE v_likes  INT DEFAULT NULL;
    DECLARE v_existe INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT likes_count
      INTO v_likes
      FROM publicaciones
     WHERE id_publicacion = p_id_publicacion
       AND activo = TRUE
     FOR UPDATE;

    IF v_likes IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: La publicación no existe o está inactiva.';
    END IF;

    SELECT COUNT(*)
      INTO v_existe
      FROM publicacion_likes
     WHERE id_publicacion = p_id_publicacion
       AND id_usuario = p_id_usuario;

    IF v_existe > 0 THEN
        DELETE FROM publicacion_likes
         WHERE id_publicacion = p_id_publicacion
           AND id_usuario = p_id_usuario;

        UPDATE publicaciones
           SET likes_count = GREATEST(likes_count - 1, 0)
         WHERE id_publicacion = p_id_publicacion;

        SET p_accion = 'QUITADO';
    ELSE
        INSERT INTO publicacion_likes (id_publicacion, id_usuario)
        VALUES (p_id_publicacion, p_id_usuario);

        UPDATE publicaciones
           SET likes_count = likes_count + 1
         WHERE id_publicacion = p_id_publicacion;

        SET p_accion = 'DADO';
    END IF;

    COMMIT;
END //

DELIMITER ;

-- =====================================================================
-- 15. DISPARADORES (TRIGGERS)
-- =====================================================================

-- 15.1 Integridad: un CLIP debe tener video y un POST no puede tener video.
DELIMITER //

CREATE TRIGGER trg_publicaciones_before_insert
BEFORE INSERT ON publicaciones
FOR EACH ROW
BEGIN
    IF NEW.tipo = 'CLIP' AND (NEW.video_url IS NULL OR NEW.video_url = '') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Una publicación de tipo CLIP debe tener un video asociado.';
    END IF;

    IF NEW.tipo = 'POST' AND NEW.video_url IS NOT NULL AND NEW.video_url <> '' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Una publicación de tipo POST no puede tener video.';
    END IF;
END //

DELIMITER ;

-- 15.2 Trazabilidad: auditoría de cambios de rol, estado o contraseña.
DELIMITER //

CREATE TRIGGER trg_usuarios_after_update
AFTER UPDATE ON usuarios
FOR EACH ROW
BEGIN
    IF (OLD.rol <> NEW.rol)
       OR (OLD.estado <> NEW.estado)
       OR (OLD.password_hash <> NEW.password_hash) THEN

        INSERT INTO bitacora_eventos
            (tabla_afectada, operacion, id_registro, id_usuario,
             descripcion, datos_anteriores, datos_nuevos)
        VALUES
            ('usuarios', 'UPDATE', NEW.id_usuario, NEW.id_usuario,
             'Cambio de rol, estado o contraseña',
             JSON_OBJECT(
                 'rol', OLD.rol,
                 'estado', OLD.estado,
                 'password', '***'
             ),
             JSON_OBJECT(
                 'rol', NEW.rol,
                 'estado', NEW.estado,
                 'password', IF(OLD.password_hash = NEW.password_hash, '***', 'ACTUALIZADO')
             ));
    END IF;
END //

DELIMITER ;

-- 15.3 Trazabilidad: auditoría de cambios de estado o cupos en torneos.
DELIMITER //

CREATE TRIGGER trg_torneos_after_update
AFTER UPDATE ON torneos
FOR EACH ROW
BEGIN
    IF (OLD.estado <> NEW.estado) OR (OLD.cupos <> NEW.cupos) THEN
        INSERT INTO bitacora_eventos
            (tabla_afectada, operacion, id_registro, id_usuario,
             descripcion, datos_anteriores, datos_nuevos)
        VALUES
            ('torneos', 'UPDATE', NEW.id_torneo, NEW.creado_por,
             'Cambio de estado o cupos del torneo',
             JSON_OBJECT('estado', OLD.estado, 'cupos', OLD.cupos),
             JSON_OBJECT('estado', NEW.estado, 'cupos', NEW.cupos));
    END IF;
END //

DELIMITER ;

-- 15.4 Saneamiento: recorta espacios y rechaza comentarios demasiado cortos.
DELIMITER //

CREATE TRIGGER trg_comentarios_before_insert
BEFORE INSERT ON comentarios
FOR EACH ROW
BEGIN
    SET NEW.contenido = TRIM(NEW.contenido);

    IF CHAR_LENGTH(NEW.contenido) < 2 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: El comentario debe tener al menos 2 caracteres.';
    END IF;
END //

DELIMITER ;
