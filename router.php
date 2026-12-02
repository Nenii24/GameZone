<?php

/**
 * Router para el servidor embebido de PHP (desarrollo local).
 *
 * Uso:
 *   php -S 127.0.0.1:8000 -t . router.php
 *
 * En un hosting Apache no se usa este archivo: allí se aplica .htaccess.
 * Su objetivo es evitar que se puedan descargar la base de datos, el
 * código interno del backend o el archivo de configuración mientras se
 * trabaja en local.
 */

$__gz_uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$__gz_uri = is_string($__gz_uri) ? rawurldecode($__gz_uri) : '/';
$__gz_uri = str_replace('\\', '/', $__gz_uri);

if ($__gz_uri === '' || $__gz_uri[0] !== '/') {
    $__gz_uri = '/' . $__gz_uri;
}

$__gz_bloqueados = [
    '#^/(?:backend|database)(?:/|$)#i',
    '#^/api/config(?:\.example)?\.php$#i',
    '#(?:^|/)\.#',
    '#(?:^|/)\.\.(?:/|$)#',
    '#\.(?:sql|md|bat|http|log|lock|ini|env|json)$#i',
];

foreach ($__gz_bloqueados as $__gz_patron) {
    if (preg_match($__gz_patron, $__gz_uri)) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        echo "403 - Acceso denegado\n";
        return true;
    }
}

if ($__gz_uri === '/') {
    $__gz_archivo = __DIR__ . '/index.html';
} else {
    $__gz_archivo = __DIR__ . str_replace('/', DIRECTORY_SEPARATOR, $__gz_uri);
}

if (is_file($__gz_archivo)) {
    $__gz_extension = strtolower(pathinfo($__gz_archivo, PATHINFO_EXTENSION));

    if ($__gz_extension === 'php') {
        (static function () use ($__gz_archivo) {
            require $__gz_archivo;
        })();
        return true;
    }

    // Los archivos estáticos los sirve el propio servidor embebido.
    return false;
}

http_response_code(404);
header('Content-Type: text/plain; charset=utf-8');
echo "404 - No encontrado\n";
return true;
