<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/ClipModel.php';

/*
 * Controlador de Clips (MVC - Capa de Lógica, Validaciones y Subida de Videos)
 * Permite listar clips, ver detalle, subir videos directamente al servidor (.mp4/.webm),
 * dar like, y (como admin) editar o eliminar clips.
 */
class ClipController {
    private $modelo;
    private $carpetaVideos;
    private $tamanoMaxBytes = 15728640; // 15 MB máximo

    public function __construct() {
        $this->modelo = new ClipModel();
        $this->carpetaVideos = __DIR__ . '/../../uploads/videos';
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $this->listarODetalle();
        } elseif ($metodo === 'POST') {
            $this->crear();
        } elseif ($metodo === 'PUT') {
            requerirAdmin();
            $this->actualizar();
        } elseif ($metodo === 'PATCH') {
            $this->darLike();
        } elseif ($metodo === 'DELETE') {
            requerirAdmin();
            $this->eliminar();
        } else {
            header('Allow: GET, POST, PUT, PATCH, DELETE');
            responder(['error' => 'Método no permitido.'], 405);
        }
    }

    private function listarODetalle() {
        if (isset($_GET['id'])) {
            $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
            if ($id === false) {
                responder(['error' => 'ID de clip inválido.'], 400);
            }
            $clip = $this->modelo->obtenerPorId($id);
            if (!$clip) {
                responder(['error' => 'Clip no encontrado.'], 404);
            }
            responder($clip, 200);
        }

        $categoria = isset($_GET['categoria']) ? trim($_GET['categoria']) : '';
        responder($this->modelo->obtenerTodos($categoria), 200);
    }

    // Procesa la subida de un archivo de video real mediante $_FILES['video']
    private function guardarVideoSubido() {
        if (!isset($_FILES['video']) || $_FILES['video']['error'] === UPLOAD_ERR_NO_FILE) {
            return '';
        }

        $archivo = $_FILES['video'];

        if ($archivo['error'] !== UPLOAD_ERR_OK) {
            responder(['error' => 'Error al subir el archivo de video. Verifica que no exceda el límite del servidor (15 MB).'], 422);
        }

        if ($archivo['size'] > $this->tamanoMaxBytes) {
            responder(['error' => 'El video supera el tamaño máximo permitido de 15 MB.'], 422);
        }

        // Validamos extensión permitida
        $extension = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
        $extensionesPermitidas = ['mp4', 'webm'];
        if (!in_array($extension, $extensionesPermitidas, true)) {
            responder(['error' => 'Formato no permitido. Solo se aceptan videos .mp4 o .webm.'], 422);
        }

        // Validamos tipo MIME real del archivo cuando finfo está disponible
        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mime = finfo_file($finfo, $archivo['tmp_name']);
            finfo_close($finfo);
            $mimesPermitidos = ['video/mp4', 'video/webm', 'application/octet-stream'];
            if (!in_array($mime, $mimesPermitidos, true)) {
                responder(['error' => 'El archivo subido no corresponde a un video válido.'], 422);
            }
        }

        if (!is_dir($this->carpetaVideos)) {
            mkdir($this->carpetaVideos, 0775, true);
        }

        // Generamos un nombre único para evitar sobrescribir otros videos
        $nombreArchivo = 'clip_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
        $rutaDestino = $this->carpetaVideos . '/' . $nombreArchivo;

        if (!move_uploaded_file($archivo['tmp_name'], $rutaDestino)) {
            responder(['error' => 'No se pudo guardar el video en el servidor.'], 500);
        }

        return 'uploads/videos/' . $nombreArchivo;
    }

    private function crear() {
        // Aceptamos tanto multipart/form-data (con archivo de video) como JSON
        $esMultipart = !empty($_POST) || !empty($_FILES);
        $entrada = $esMultipart ? $_POST : leerJsonEntrada();

        if (!is_array($entrada)) {
            responder(['error' => 'Datos inválidos al crear el clip.'], 422);
        }

        $titulo = isset($entrada['titulo']) ? trim($entrada['titulo']) : '';
        $descripcion = isset($entrada['descripcion']) ? trim($entrada['descripcion']) : '';
        $juego = isset($entrada['juego']) ? trim($entrada['juego']) : '';
        $categoria = isset($entrada['categoria']) ? trim($entrada['categoria']) : 'Clips';

        // Si el usuario tiene sesión activa usamos su gamertag; si no, el campo autor o 'Invitado'
        $usuarioSesion = obtenerUsuarioSesion();
        $autor = $usuarioSesion['gamertag'] ?? (isset($entrada['autor']) && trim($entrada['autor']) !== '' ? trim($entrada['autor']) : 'GamerInvitado');

        $errores = [];
        if ($titulo === '' || longitudTexto($titulo) < 3) {
            $errores[] = 'El título del clip debe tener al menos 3 caracteres.';
        }
        if ($descripcion === '' || longitudTexto($descripcion) < 5) {
            $errores[] = 'La descripción debe tener al menos 5 caracteres.';
        }
        if ($juego === '' || longitudTexto($juego) < 2) {
            $errores[] = 'Indica el nombre del juego (mínimo 2 caracteres).';
        }

        if (!empty($errores)) {
            responder(['error' => implode(' ', $errores), 'errores' => $errores], 422);
        }

        $videoUrl = $this->guardarVideoSubido();
        if ($videoUrl === '' && empty($usuarioSesion)) {
            responder(['error' => 'Debes seleccionar un archivo de video (.mp4 o .webm) para subir tu clip.'], 422);
        }

        $creado = $this->modelo->crear([
            'titulo' => $titulo,
            'descripcion' => $descripcion,
            'juego' => $juego,
            'categoria' => $categoria !== '' ? $categoria : 'Clips',
            'autor' => $autor,
            'video_url' => $videoUrl
        ]);

        if (!$creado) {
            responder(['error' => 'No se pudo guardar el clip en el servidor.'], 500);
        }

        responder($creado, 201);
    }

    private function actualizar() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $entrada = leerJsonEntrada();

        if (!$entrada) {
            responder(['error' => 'El cuerpo de la petición debe ser JSON válido.'], 422);
        }

        if ($id === false && isset($entrada['id'])) {
            $id = filter_var($entrada['id'], FILTER_VALIDATE_INT);
        }

        if ($id === false || $id === null) {
            responder(['error' => 'ID de clip inválido.'], 400);
        }

        $titulo = trim($entrada['titulo'] ?? '');
        $descripcion = trim($entrada['descripcion'] ?? '');
        $juego = trim($entrada['juego'] ?? '');
        $categoria = trim($entrada['categoria'] ?? 'Clips');

        if (longitudTexto($titulo) < 3 || longitudTexto($descripcion) < 5 || longitudTexto($juego) < 2) {
            responder(['error' => 'Completa correctamente título (min 3), descripción (min 5) y juego (min 2).'], 422);
        }

        $actualizado = $this->modelo->actualizar($id, [
            'titulo' => $titulo,
            'descripcion' => $descripcion,
            'juego' => $juego,
            'categoria' => $categoria
        ]);

        if ($actualizado === null) {
            responder(['error' => 'Clip no encontrado.'], 404);
        }

        responder($actualizado, 200);
    }

    private function darLike() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de clip inválido.'], 400);
        }

        $actualizado = $this->modelo->darLike($id);
        if (!$actualizado) {
            responder(['error' => 'Clip no encontrado.'], 404);
        }

        responder($actualizado, 200);
    }

    private function eliminar() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de clip inválido.'], 400);
        }

        $eliminado = $this->modelo->eliminar($id);
        if (!$eliminado) {
            responder(['error' => 'Clip no encontrado.'], 404);
        }

        // Si el clip tenía un video subido en uploads/videos/, también borramos el archivo del disco
        if (!empty($eliminado['video_url']) && strpos($eliminado['video_url'], 'uploads/videos/') === 0) {
            $rutaFisica = __DIR__ . '/../../' . $eliminado['video_url'];
            if (file_exists($rutaFisica)) {
                @unlink($rutaFisica);
            }
        }

        responder(['mensaje' => 'Clip eliminado correctamente.', 'id' => $id], 200);
    }
}
