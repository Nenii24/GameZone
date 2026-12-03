<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/ClipModel.php';
require_once __DIR__ . '/../models/UsuarioModel.php';

/*
 * Controlador de Clips y Publicaciones (MVC - Lógica, Validaciones y Clasificación Automática)
 * Clasifica automáticamente cada publicación según el archivo adjunto:
 *   - Sin archivo       -> tipo: 'post', tiene_imagen: false
 *   - Con imagen        -> tipo: 'post', tiene_imagen: true  (uploads/imagenes/)
 *   - Con video         -> tipo: 'clip', tiene_imagen: false (uploads/videos/)
 */
class ClipController {
    private $modelo;
    private $carpetaVideos;
    private $carpetaImagenes;
    private $tamanoMaxVideo = 15728640;  // 15 MB máximo para videos
    private $tamanoMaxImagen = 5242880;  // 5 MB máximo para imágenes

    public function __construct() {
        $this->modelo = new ClipModel();
        $this->carpetaVideos = __DIR__ . '/../../uploads/videos';
        $this->carpetaImagenes = __DIR__ . '/../../uploads/imagenes';
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $this->listarODetalle();
        } elseif ($metodo === 'POST') {
            requerirSesion();
            $this->crear();
        } elseif ($metodo === 'PUT') {
            requerirAdmin();
            $this->actualizar();
        } elseif ($metodo === 'PATCH') {
            $usuario = requerirSesion();
            $this->darLike($usuario);
        } elseif ($metodo === 'DELETE') {
            $usuario = requerirSesion();
            $this->eliminar($usuario);
        } else {
            header('Allow: GET, POST, PUT, PATCH, DELETE');
            responder(['error' => 'Método no permitido.'], 405);
        }
    }

    private function adjuntarAvatarAutor($clip, $mapaPorId, $mapaPorGamertag) {
        $avatar = '';
        if (!empty($clip['autor_id']) && isset($mapaPorId[(int)$clip['autor_id']])) {
            $avatar = $mapaPorId[(int)$clip['autor_id']];
        } else {
            $clave = strtolower(trim($clip['autor'] ?? ''));
            if ($clave !== '' && isset($mapaPorGamertag[$clave])) {
                $avatar = $mapaPorGamertag[$clave];
            }
        }
        $clip['autor_avatar'] = $avatar;
        return $clip;
    }

    private function construirMapasAvatares() {
        $usuarioModel = new UsuarioModel();
        $mapaPorId = [];
        $mapaPorGamertag = [];
        foreach ($usuarioModel->obtenerTodosPublicos() as $u) {
            $avatar = $u['avatar_url'] ?? '';
            if ($avatar !== '') {
                $mapaPorId[(int)$u['id']] = $avatar;
                $clave = strtolower(trim($u['gamertag'] ?? ''));
                if ($clave !== '') {
                    $mapaPorGamertag[$clave] = $avatar;
                }
            }
        }
        return [$mapaPorId, $mapaPorGamertag];
    }

    private function listarODetalle() {
        $sesion = obtenerUsuarioSesion();
        $idUsuario = $sesion['id'] ?? null;
        [$mapaPorId, $mapaPorGamertag] = $this->construirMapasAvatares();

        if (isset($_GET['id'])) {
            $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
            if ($id === false) {
                responder(['error' => 'ID de publicación inválido.'], 400);
            }
            $clip = $this->modelo->obtenerPorId($id, $idUsuario);
            if (!$clip) {
                responder(['error' => 'Publicación no encontrada.'], 404);
            }
            responder($this->adjuntarAvatarAutor($clip, $mapaPorId, $mapaPorGamertag), 200);
        }

        $categoria = isset($_GET['categoria']) ? trim($_GET['categoria']) : '';
        $tipo = isset($_GET['tipo']) ? trim($_GET['tipo']) : '';
        $conImagen = isset($_GET['con_imagen']) ? trim($_GET['con_imagen']) : '';

        $lista = array_map(function ($clip) use ($mapaPorId, $mapaPorGamertag) {
            return $this->adjuntarAvatarAutor($clip, $mapaPorId, $mapaPorGamertag);
        }, $this->modelo->obtenerTodos($categoria, $tipo, $conImagen, $idUsuario));

        responder($lista, 200);
    }

    // Procesa el archivo subido (en $_FILES['archivo'] o $_FILES['video']) y clasifica automáticamente
    private function procesarArchivoMultimedia() {
        $archivo = null;
        if (isset($_FILES['archivo']) && $_FILES['archivo']['error'] !== UPLOAD_ERR_NO_FILE) {
            $archivo = $_FILES['archivo'];
        } elseif (isset($_FILES['video']) && $_FILES['video']['error'] !== UPLOAD_ERR_NO_FILE) {
            $archivo = $_FILES['video'];
        }

        // Caso 1: Solo texto (sin archivo adjunto) -> Post sin imagen
        if ($archivo === null) {
            return [
                'tipo' => 'post',
                'tiene_imagen' => false,
                'video_url' => '',
                'imagen_url' => ''
            ];
        }

        if ($archivo['error'] !== UPLOAD_ERR_OK) {
            responder(['error' => 'Error al subir el archivo. Verifica que no supere el límite permitido del servidor.'], 422);
        }

        $extension = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
        $extVideos = ['mp4', 'webm'];
        $extImagenes = ['jpg', 'jpeg', 'png', 'webp'];

        $mime = '';
        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mime = finfo_file($finfo, $archivo['tmp_name']);
        }

        // Caso 2: Video -> Clasificado como Clip
        if (in_array($extension, $extVideos, true)) {
            if ($archivo['size'] > $this->tamanoMaxVideo) {
                responder(['error' => 'El video supera el tamaño máximo permitido de 15 MB.'], 422);
            }
            $mimesVideo = ['video/mp4', 'video/webm', 'application/octet-stream'];
            if ($mime !== '' && !in_array($mime, $mimesVideo, true)) {
                responder(['error' => 'El archivo subido no corresponde a un video válido (.mp4 o .webm).'], 422);
            }

            if (!is_dir($this->carpetaVideos)) {
                mkdir($this->carpetaVideos, 0775, true);
            }

            $nombreArchivo = 'clip_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
            if (!move_uploaded_file($archivo['tmp_name'], $this->carpetaVideos . '/' . $nombreArchivo)) {
                responder(['error' => 'No se pudo guardar el video en el servidor.'], 500);
            }

            return [
                'tipo' => 'clip',
                'tiene_imagen' => false,
                'video_url' => 'uploads/videos/' . $nombreArchivo,
                'imagen_url' => ''
            ];
        }

        // Caso 3: Imagen -> Clasificado como Post con imagen
        if (in_array($extension, $extImagenes, true)) {
            if ($archivo['size'] > $this->tamanoMaxImagen) {
                responder(['error' => 'La imagen supera el tamaño máximo permitido de 5 MB.'], 422);
            }
            $mimesImagen = ['image/jpeg', 'image/png', 'image/webp'];
            if ($mime !== '' && !in_array($mime, $mimesImagen, true)) {
                responder(['error' => 'El archivo subido no corresponde a una imagen válida (.jpg, .png o .webp).'], 422);
            }

            if (!is_dir($this->carpetaImagenes)) {
                mkdir($this->carpetaImagenes, 0775, true);
            }

            $nombreArchivo = 'post_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
            if (!move_uploaded_file($archivo['tmp_name'], $this->carpetaImagenes . '/' . $nombreArchivo)) {
                responder(['error' => 'No se pudo guardar la imagen en el servidor.'], 500);
            }

            return [
                'tipo' => 'post',
                'tiene_imagen' => true,
                'video_url' => '',
                'imagen_url' => 'uploads/imagenes/' . $nombreArchivo
            ];
        }

        responder(['error' => 'Formato no permitido. Sube una imagen (.jpg, .png, .webp) o un video (.mp4, .webm).'], 422);
    }

    private function crear() {
        $esMultipart = !empty($_POST) || !empty($_FILES);
        $entrada = $esMultipart ? $_POST : leerJsonEntrada();

        if (!is_array($entrada)) {
            responder(['error' => 'Datos inválidos al crear la publicación.'], 422);
        }

        $titulo = isset($entrada['titulo']) ? trim($entrada['titulo']) : '';
        $descripcion = isset($entrada['descripcion']) ? trim($entrada['descripcion']) : '';
        $juego = isset($entrada['juego']) ? trim($entrada['juego']) : '';
        $categoria = isset($entrada['categoria']) ? trim($entrada['categoria']) : '';

        $usuarioSesion = obtenerUsuarioSesion();
        $autor = $usuarioSesion['gamertag'] ?? 'Gamer';

        $errores = [];
        if ($titulo === '' || longitudTexto($titulo) < 3) {
            $errores[] = 'El título debe tener al menos 3 caracteres.';
        }
        if ($descripcion === '' || longitudTexto($descripcion) < 5) {
            $errores[] = 'El contenido o descripción debe tener al menos 5 caracteres.';
        }
        $juegoValido = validarJuegoPermitido($juego);
        if ($juegoValido === null) {
            $errores[] = 'Juego no permitido. Elige uno del catálogo: ' . implode(', ', obtenerJuegosPermitidos()) . '.';
        }

        if (!empty($errores)) {
            responder(['error' => implode(' ', $errores), 'errores' => $errores], 422);
        }

        // Clasificamos automáticamente según si subió video, imagen o solo texto
        $media = $this->procesarArchivoMultimedia();
        $categoriaFinal = $categoria !== '' ? $categoria : ($media['tipo'] === 'clip' ? 'Clips' : 'Comunidad');

        try {
            $creado = $this->modelo->crear([
                'titulo' => $titulo,
                'descripcion' => $descripcion,
                'juego' => $juegoValido,
                'categoria' => $categoriaFinal,
                'tipo' => $media['tipo'],
                'tiene_imagen' => $media['tiene_imagen'],
                'autor' => $autor,
                'autor_id' => $usuarioSesion['id'] ?? null,
                'video_url' => $media['video_url'],
                'imagen_url' => $media['imagen_url']
            ]);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 422);
        }

        if (!$creado) {
            responder(['error' => 'No se pudo guardar la publicación en el servidor.'], 500);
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
            responder(['error' => 'ID de publicación inválido.'], 400);
        }

        $titulo = trim($entrada['titulo'] ?? '');
        $descripcion = trim($entrada['descripcion'] ?? '');
        $juego = trim($entrada['juego'] ?? '');
        $categoria = trim($entrada['categoria'] ?? 'Clips');

        $juegoValido = validarJuegoPermitido($juego);
        if (longitudTexto($titulo) < 3 || longitudTexto($descripcion) < 5 || $juegoValido === null) {
            responder(['error' => 'Completa título (min 3), descripción (min 5) y elige un juego del catálogo (' . implode(', ', obtenerJuegosPermitidos()) . ').'], 422);
        }

        try {
            $actualizado = $this->modelo->actualizar($id, [
                'titulo' => $titulo,
                'descripcion' => $descripcion,
                'juego' => $juegoValido,
                'categoria' => $categoria
            ]);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 422);
        }

        if ($actualizado === null) {
            responder(['error' => 'Publicación no encontrada.'], 404);
        }

        responder($actualizado, 200);
    }

    private function darLike($usuario) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de publicación inválido.'], 400);
        }

        $actualizado = $this->modelo->darLike($id, $usuario['id']);
        if (!$actualizado) {
            responder(['error' => 'Publicación no encontrada.'], 404);
        }

        responder($actualizado, 200);
    }

    private function eliminar($usuario) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de publicación inválido.'], 400);
        }

        $actual = $this->modelo->obtenerPorId($id);
        if (!$actual) {
            responder(['error' => 'Publicación no encontrada.'], 404);
        }

        $esAdmin = ($usuario['rol'] ?? '') === 'admin';
        $esAutorPorId = !empty($actual['autor_id']) && (int)$actual['autor_id'] === (int)($usuario['id'] ?? 0);
        $esAutorPorNombre = strcasecmp(trim((string)($actual['autor'] ?? '')), trim((string)($usuario['gamertag'] ?? ''))) === 0;

        if (!$esAdmin && !$esAutorPorId && !$esAutorPorNombre) {
            responder(['error' => 'No tienes permiso para eliminar esta publicación.'], 403);
        }

        $eliminado = $this->modelo->eliminar($id);
        if (!$eliminado) {
            responder(['error' => 'Publicación no encontrada.'], 404);
        }

        // Eliminamos del disco el video o imagen asociada si se subió al servidor
        if (!empty($eliminado['video_url']) && strpos($eliminado['video_url'], 'uploads/videos/') === 0) {
            $rutaFisica = __DIR__ . '/../../' . $eliminado['video_url'];
            if (file_exists($rutaFisica)) {
                @unlink($rutaFisica);
            }
        }
        if (!empty($eliminado['imagen_url']) && strpos($eliminado['imagen_url'], 'uploads/imagenes/') === 0) {
            $rutaFisica = __DIR__ . '/../../' . $eliminado['imagen_url'];
            if (file_exists($rutaFisica)) {
                @unlink($rutaFisica);
            }
        }

        responder(['mensaje' => 'Publicación eliminada correctamente.', 'id' => $id], 200);
    }
}
