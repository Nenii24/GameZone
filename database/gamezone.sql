-- Base de datos para la API CRUD de GameZone (UltiHub)
-- Importar en phpMyAdmin (http://localhost/phpmyadmin) o desde consola MySQL

CREATE DATABASE IF NOT EXISTS gamezone
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gamezone;

CREATE TABLE IF NOT EXISTS juegos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  genero VARCHAR(50) NOT NULL,
  plataforma VARCHAR(50) NOT NULL,
  precio DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO juegos (nombre, genero, plataforma, precio) VALUES
  ('Overwatch', 'Hero Shooter', 'PC / Consolas', 0.00),
  ('Valorant', 'Shooter Táctico', 'PC', 0.00),
  ('Fortnite', 'Battle Royale', 'Crossplay', 0.00),
  ('Rocket League', 'Deportes', 'Crossplay', 0.00),
  ('Elden Ring', 'RPG de Acción', 'PC / Consolas', 59.99);
