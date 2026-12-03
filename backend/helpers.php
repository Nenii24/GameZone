<?php

/* Funciones auxiliares globales para el backend MVC de UltiHub */

@ini_set('display_errors', '0');
if (ob_get_level() === 0) {
    ob_start();
}

// Iniciamos la sesión de PHP solo si aún no está iniciada
function iniciarSesionSegura() {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
}

// Enviamos siempre respuestas en formato JSON con el código HTTP correspondiente
function responder($datos, $codigo = 200) {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// Leemos y decodificamos el cuerpo JSON enviado con fetch (POST, PUT, PATCH, DELETE)
function leerJsonEntrada() {
    $cuerpo = file_get_contents('php://input');
    $entrada = json_decode($cuerpo, true);
    return is_array($entrada) ? $entrada : null;
}

// Medimos la longitud de un texto respetando acentos incluso sin extensión mbstring
function longitudTexto($texto) {
    return function_exists('mb_strlen') ? mb_strlen($texto, 'UTF-8') : strlen($texto);
}

// Catálogo oficial de juegos: ahora vive en MySQL (tabla juegos), no en el JSON.
function obtenerJuegosPermitidos() {
    static $juegos = null;
    if ($juegos !== null) {
        return $juegos;
    }

    try {
        require_once __DIR__ . '/../api/db.php';
        $pdo = conectar();
        $juegos = $pdo->query(
            'SELECT nombre FROM juegos WHERE activo = TRUE ORDER BY nombre'
        )->fetchAll(PDO::FETCH_COLUMN);
    } catch (Throwable $e) {
        error_log('No se pudo leer el catálogo de juegos: ' . $e->getMessage());
        $juegos = ['Fortnite', 'League of Legends', 'Overwatch', 'Rocket League', 'Valorant'];
    }

    return $juegos;
}

// Valida que el juego exista en el catálogo y devuelve su nombre canónico o null
function validarJuegoPermitido($juego) {
    $limpio = trim((string)$juego);
    foreach (obtenerJuegosPermitidos() as $permitido) {
        if (strcasecmp($limpio, $permitido) === 0) {
            return $permitido;
        }
    }
    return null;
}

// Verificamos si hay un usuario autenticado en la sesión actual
function obtenerUsuarioSesion() {
    iniciarSesionSegura();
    return $_SESSION['usuario'] ?? null;
}

// Protegemos acciones que requieren cualquier usuario con sesión iniciada
function requerirSesion() {
    $usuario = obtenerUsuarioSesion();
    if (!$usuario) {
        responder(['error' => 'Debes iniciar sesión para realizar esta acción.'], 401);
    }
    return $usuario;
}

// Protegemos acciones que solo puede realizar un administrador
function requerirAdmin() {
    $usuario = requerirSesion();
    if (($usuario['rol'] ?? '') !== 'admin') {
        responder(['error' => 'Acceso denegado. Se requieren permisos de administrador.'], 403);
    }
    return $usuario;
}
