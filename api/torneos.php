<?php

// Cargamos la función responder() desde helpers.php para devolver siempre JSON
require __DIR__ . '/helpers.php';

// Cargamos el arreglo inicial de torneos y la ruta del archivo JSON para los nuevos registros
$torneosIniciales = require __DIR__ . '/data/torneos.php';
$archivoNuevos = __DIR__ . '/data/torneos_nuevos.json';

// Leemos los torneos nuevos guardados en el archivo JSON si existe
$torneosNuevos = [];
if (file_exists($archivoNuevos)) {
    $contenidoJson = file_get_contents($archivoNuevos);
    $decodificados = json_decode($contenidoJson, true);
    if (is_array($decodificados)) {
        $torneosNuevos = $decodificados;
    }
}

// Combinamos el arreglo inicial con los torneos nuevos registrados
$torneos = array_merge($torneosIniciales, $torneosNuevos);

// Medimos el texto respetando acentos aunque la extensión mbstring no esté activa
function longitudTexto($texto) {
    return function_exists('mb_strlen') ? mb_strlen($texto, 'UTF-8') : strlen($texto);
}

// Detectamos el método HTTP de la petición
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/* Petición GET: lista completa o un torneo específico por id */
if ($metodo === 'GET') {
    // Si llega el parámetro ?id=N buscamos ese torneo en la lista
    if (isset($_GET['id'])) {
        $idBuscado = filter_var($_GET['id'], FILTER_VALIDATE_INT);

        if ($idBuscado !== false) {
            foreach ($torneos as $torneo) {
                if ((int)$torneo['id'] === $idBuscado) {
                    responder($torneo, 200);
                }
            }
        }

        // Si el id no existe respondemos 404 con mensaje de error en JSON
        responder([
            'error' => 'Torneo no encontrado.'
        ], 404);
    }

    // Sin parámetro id devolvemos la lista completa de torneos
    responder($torneos, 200);
}

/* Petición POST: validamos los datos recibidos en JSON y guardamos el nuevo torneo */
if ($metodo === 'POST') {
    $cuerpo = file_get_contents('php://input');
    $entrada = json_decode($cuerpo, true);

    // Validamos que el cuerpo recibido sea un JSON válido
    if (!is_array($entrada)) {
        responder([
            'error' => 'El cuerpo de la petición debe ser un JSON válido.'
        ], 422);
    }

    // Obtenemos y limpiamos los campos enviados
    $titulo = isset($entrada['titulo']) && is_string($entrada['titulo']) ? trim($entrada['titulo']) : '';
    $juego = isset($entrada['juego']) && is_string($entrada['juego']) ? trim($entrada['juego']) : '';
    $fecha = isset($entrada['fecha']) && is_string($entrada['fecha']) ? trim($entrada['fecha']) : '';
    $plataforma = isset($entrada['plataforma']) && is_string($entrada['plataforma']) ? trim($entrada['plataforma']) : '';
    $cuposRecibidos = $entrada['cupos'] ?? null;

    // Validamos las reglas en el servidor aunque el front ya haya validado
    $errores = [];

    if ($titulo === '') {
        $errores[] = 'El título del torneo es obligatorio.';
    } elseif (longitudTexto($titulo) < 3) {
        $errores[] = 'El título debe tener al menos 3 caracteres.';
    }

    if ($juego === '') {
        $errores[] = 'El nombre del juego es obligatorio.';
    } elseif (longitudTexto($juego) < 2) {
        $errores[] = 'El nombre del juego debe tener al menos 2 caracteres.';
    }

    if ($fecha === '') {
        $errores[] = 'La fecha del torneo es obligatoria.';
    }

    if ($plataforma === '') {
        $errores[] = 'La plataforma es obligatoria.';
    }

    // Verificamos que los cupos sean un número entero positivo
    $cuposValidos = (is_int($cuposRecibidos) || (is_string($cuposRecibidos) && trim($cuposRecibidos) !== ''))
        ? filter_var($cuposRecibidos, FILTER_VALIDATE_INT)
        : false;

    if ($cuposRecibidos === null || $cuposRecibidos === '') {
        $errores[] = 'La cantidad de cupos es obligatoria.';
    } elseif ($cuposValidos === false || $cuposValidos <= 0) {
        $errores[] = 'Los cupos deben ser un número entero positivo.';
    }

    // Si alguna validación falla devolvemos 422 con un mensaje claro
    if (!empty($errores)) {
        responder([
            'error' => implode(' ', $errores),
            'errores' => $errores
        ], 422);
    }

    // Calculamos el nuevo id en el servidor tomando el último id registrado + 1
    $ultimoId = 0;
    foreach ($torneos as $torneo) {
        if ((int)$torneo['id'] > $ultimoId) {
            $ultimoId = (int)$torneo['id'];
        }
    }

    $nuevoTorneo = [
        'id' => $ultimoId + 1,
        'titulo' => $titulo,
        'juego' => $juego,
        'fecha' => $fecha,
        'cupos' => $cuposValidos,
        'plataforma' => $plataforma
    ];

    // Agregamos el nuevo torneo al arreglo de registros nuevos y lo guardamos en el archivo JSON
    $torneosNuevos[] = $nuevoTorneo;
    $guardado = file_put_contents(
        $archivoNuevos,
        json_encode(array_values($torneosNuevos), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
        LOCK_EX
    );

    if ($guardado === false) {
        responder([
            'error' => 'No se pudo guardar el torneo en el servidor.'
        ], 500);
    }

    // Respondemos 201 Created con el torneo recién creado
    responder($nuevoTorneo, 201);
}

// Cualquier otro método distinto a GET o POST responde 405 Method Not Allowed
header('Allow: GET, POST');
responder([
    'error' => 'Método no permitido. Usa GET o POST.'
], 405);
