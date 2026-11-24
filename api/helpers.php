<?php

/* Funciones auxiliares reutilizables para la API de UltiHub */

// Enviamos siempre respuestas en formato JSON con el código de estado HTTP indicado
function responder($datos, $codigo = 200) {
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}
