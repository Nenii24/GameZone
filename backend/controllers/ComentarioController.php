<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/ComentarioModel.php';

/*
 * Controlador de Comentarios (MVC)
 * - GET    /api/comentarios.php?id_publicacion=N  -> lista pública de comentarios
 * - POST   /api/comentarios.php                   -> crear comentario (sesión requerida)
 * - DELETE /api/comentarios.php?id=N              -> borrar comentario propio o admin
 */
class ComentarioController {
    private $modelo;

    public function __construct() {
        $this->modelo = new ComentarioModel();
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $this->listar();
        } elseif ($metodo === 'POST') {
            $usuario = requerirSesion();
            $this->crear($usuario);
        } elseif ($metodo === 'DELETE') {
            $usuario = requerirSesion();
            $this->eliminar($usuario);
        } else {
            header('Allow: GET, POST, DELETE');
            responder(['error' => 'Método no permitido.'], 405);
        }
    }

    private function listar() {
        $idPublicacion = filter_var($_GET['id_publicacion'] ?? $_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($idPublicacion === false || $idPublicacion === null) {
            responder(['error' => 'ID de publicación inválido.'], 400);
        }

        if (!$this->modelo->publicacionExiste($idPublicacion)) {
            responder(['error' => 'Publicación no encontrada.'], 404);
        }

        $sesion = obtenerUsuarioSesion();
        $comentarios = $this->modelo->obtenerPorPublicacion($idPublicacion, $sesion['id'] ?? null);

        responder($comentarios, 200);
    }

    private function crear($usuario) {
        $entrada = leerJsonEntrada();
        if (!is_array($entrada)) {
            responder(['error' => 'El cuerpo de la petición debe ser JSON válido.'], 422);
        }

        $idPublicacion = filter_var(
            $entrada['id_publicacion'] ?? $_GET['id_publicacion'] ?? null,
            FILTER_VALIDATE_INT
        );
        if ($idPublicacion === false || $idPublicacion === null) {
            responder(['error' => 'ID de publicación inválido.'], 400);
        }

        $contenido = trim((string) ($entrada['contenido'] ?? $entrada['comentario'] ?? ''));
        $longitud = longitudTexto($contenido);

        if ($longitud < 2) {
            responder(['error' => 'El comentario debe tener al menos 2 caracteres.'], 422);
        }
        if ($longitud > 500) {
            responder(['error' => 'El comentario no puede superar los 500 caracteres.'], 422);
        }

        try {
            $creado = $this->modelo->crear($idPublicacion, $usuario['id'], $contenido);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 422);
        }

        if (!$creado) {
            responder(['error' => 'La publicación no existe o no admite comentarios.'], 404);
        }

        responder($creado, 201);
    }

    private function eliminar($usuario) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de comentario inválido.'], 400);
        }

        $esAdmin = ($usuario['rol'] ?? '') === 'admin';

        try {
            $eliminado = $this->modelo->eliminar($id, $usuario['id'], $esAdmin);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 403);
        }

        if (!$eliminado) {
            responder(['error' => 'Comentario no encontrado.'], 404);
        }

        responder([
            'mensaje' => 'Comentario eliminado correctamente.',
            'id' => (int) $id,
            'id_publicacion' => $eliminado['id_publicacion'],
        ], 200);
    }
}
