<?php

/**
 * Devuelve una conexión PDO reutilizable a la base de datos MySQL.
 */
function conectar(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $configPath = __DIR__ . '/config.php';
    if (!file_exists($configPath)) {
        throw new RuntimeException('Falta api/config.php. Copia api/config.example.php y configura tus credenciales.');
    }

    $config = require $configPath;
    $puerto = isset($config['port']) ? (int) $config['port'] : 3306;
    $dsn = "mysql:host={$config['host']};port={$puerto};dbname={$config['db']};charset=utf8mb4";

    $pdo = new PDO($dsn, $config['user'], $config['pass'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    return $pdo;
}
