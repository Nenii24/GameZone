<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/TorneoModel.php';

/*
 * Controlador de Torneos (MVC - Capa de Lógica y Validaciones)
 * Recibe peticiones HTTP, valida los datos en el servidor y llama al Modelo.
 */
class TorneoController {
    private $modelo;

    public function __construct() {
        $this->modelo = new TorneoModel();
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $this->listarODetalle();
        } elseif ($metodo === 'POST') {
            requerirAdmin();
            $this->crear();
        } elseif ($metodo === 'PUT') {
            requerirAdmin();
            $this->actualizar();
        } elseif ($metodo === 'DELETE') {
            requerirAdmin();
            $this->eliminar();
        } else {
            header('Allow: GET, POST, PUT, DELETE');
            responder(['error' => 'Método no permitido. Usa GET, POST, PUT o DELETE.'], 405);
        }
    }

    private function validarDatosTorneo($entrada) {
        $titulo = isset($entrada['titulo']) && is_string($entrada['titulo']) ? trim($entrada['titulo']) : '';
        $juego = isset($entrada['juego']) && is_string($entrada['juego']) ? trim($entrada['juego']) : '';
        $descripcion = isset($entrada['descripcion']) && is_string($entrada['descripcion']) ? trim($entrada['descripcion']) : '';
        $fecha = isset($entrada['fecha']) && is_string($entrada['fecha']) ? trim($entrada['fecha']) : '';
        $plataforma = isset($entrada['plataforma']) && is_string($entrada['plataforma']) ? trim($entrada['plataforma']) : '';
        $premio = isset($entrada['premio']) && is_string($entrada['premio']) ? trim($entrada['premio']) : 'Por definir';
        $cuposRecibidos = $entrada['cupos'] ?? null;

        $errores = [];

        if ($titulo === '' || longitudTexto($titulo) < 3) {
            $errores[] = 'El título del torneo debe tener al menos 3 caracteres.';
        }
        if ($juego === '' || longitudTexto($juego) < 2) {
            $errores[] = 'El nombre del juego debe tener al menos 2 caracteres.';
        }
        if ($fecha === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
            $errores[] = 'La fecha del torneo debe tener formato válido (AAAA-MM-DD).';
        }
        if ($plataforma === '') {
            $errores[] = 'La plataforma es obligatoria.';
        }

        $cuposValidos = (is_int($cuposRecibidos) || (is_string($cuposRecibidos) && trim($cuposRecibidos) !== ''))
            ? filter_var($cuposRecibidos, FILTER_VALIDATE_INT)
            : false;

        if ($cuposValidos === false || $cuposValidos <= 0) {
            $errores[] = 'Los cupos deben ser un número entero positivo.';
        }

        if (!empty($errores)) {
            responder(['error' => implode(' ', $errores), 'errores' => $errores], 422);
        }

        return [
            'titulo' => $titulo,
            'juego' => $juego,
            'descripcion' => $descripcion !== '' ? $descripcion : 'Torneo oficial organizado en UltiHub.',
            'fecha' => $fecha,
            'cupos' => $cuposValidos,
            'plataforma' => $plataforma,
            'premio' => $premio !== '' ? $premio : 'Por definir'
        ];
    }

    private function listarODetalle() {
        if (isset($_GET['id'])) {
            $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
            if ($id === false) {
                responder(['error' => 'ID de torneo inválido.'], 400);
            }
            $torneo = $this->modelo->obtenerPorId($id);
            if (!$torneo) {
                responder(['error' => 'Torneo no encontrado.'], 404);
            }
            responder($torneo, 200);
        }

        responder($this->modelo->obtenerTodos(), 200);
    }

    private function crear() {
        $entrada = leerJsonEntrada();
        if (!$entrada) {
            responder(['error' => 'El cuerpo de la petición debe ser un JSON válido.'], 422);
        }

        $datosValidos = $this->validarDatosTorneo($entrada);
        $creado = $this->modelo->crear($datosValidos);

        if (!$creado) {
            responder(['error' => 'No se pudo guardar el torneo en el servidor.'], 500);
        }

        responder($creado, 201);
    }

    private function actualizar() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $entrada = leerJsonEntrada();

        if (!$entrada) {
            responder(['error' => 'El cuerpo de la petición debe ser un JSON válido.'], 422);
        }

        if ($id === false && isset($entrada['id'])) {
            $id = filter_var($entrada['id'], FILTER_VALIDATE_INT);
        }

        if ($id === false || $id === null) {
            responder(['error' => 'Debes indicar un ID de torneo válido para editar.'], 400);
        }

        $datosValidos = $this->validarDatosTorneo($entrada);
        $actualizado = $this->modelo->actualizar($id, $datosValidos);

        if ($actualizado === null) {
            responder(['error' => 'Torneo no encontrado.'], 404);
        }
        if ($actualizado === false) {
            responder(['error' => 'No se pudo actualizar el torneo.'], 500);
        }

        responder($actualizado, 200);
    }

    private function eliminar() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'Debes indicar un ID de torneo válido para eliminar.'], 400);
        }

        $eliminado = $this->modelo->eliminar($id);
        if (!$eliminado) {
            responder(['error' => 'Torneo no encontrado o no se pudo eliminar.'], 404);
        }

        responder(['mensaje' => 'Torneo eliminado correctamente.', 'id' => $id], 200);
    }
}
