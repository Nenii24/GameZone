<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/TorneoModel.php';

/*
 * Controlador de Torneos (MVC - Capa de Lógica, Validaciones y Subida de Banner)
 * Recibe peticiones HTTP, valida los datos en el servidor y llama al Modelo.
 */
class TorneoController {
    private $modelo;
    private $carpetaImagenes;
    private $tamanoMaxBytes = 5242880; // 5 MB máximo para imagen banner

    public function __construct() {
        $this->modelo = new TorneoModel();
        $this->carpetaImagenes = __DIR__ . '/../../uploads/torneos';
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        // Soporte para FormData al editar (POST con ?id=N o _method=PUT) porque PHP solo llena $_FILES en POST
        $overridePut = $metodo === 'POST' && (isset($_GET['id']) || ($_POST['_method'] ?? '') === 'PUT');

        if ($metodo === 'GET') {
            $this->listarODetalle();
        } elseif ($overridePut || $metodo === 'PUT') {
            requerirAdmin();
            $this->actualizar();
        } elseif ($metodo === 'POST') {
            $admin = requerirAdmin();
            $this->crear($admin);
        } elseif ($metodo === 'PATCH') {
            $usuario = requerirSesion();
            $this->alternarInscripcion($usuario);
        } elseif ($metodo === 'DELETE') {
            requerirAdmin();
            $this->eliminar();
        } else {
            header('Allow: GET, POST, PUT, PATCH, DELETE');
            responder(['error' => 'Método no permitido. Usa GET, POST, PUT, PATCH o DELETE.'], 405);
        }
    }

    // Procesa la imagen banner opcional subida mediante $_FILES['imagen']
    private function guardarImagenBanner() {
        if (!isset($_FILES['imagen']) || $_FILES['imagen']['error'] === UPLOAD_ERR_NO_FILE) {
            return '';
        }

        $archivo = $_FILES['imagen'];
        if ($archivo['error'] !== UPLOAD_ERR_OK) {
            responder(['error' => 'Error al subir la imagen del banner (máximo 5 MB).'], 422);
        }

        if ($archivo['size'] > $this->tamanoMaxBytes) {
            responder(['error' => 'La imagen del banner supera el límite de 5 MB.'], 422);
        }

        $extension = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
        $permitidas = ['jpg', 'jpeg', 'png', 'webp'];
        if (!in_array($extension, $permitidas, true)) {
            responder(['error' => 'Formato de banner no permitido. Usa JPG, PNG o WebP.'], 422);
        }

        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mime = finfo_file($finfo, $archivo['tmp_name']);
            $mimesPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
            if (!in_array($mime, $mimesPermitidos, true)) {
                responder(['error' => 'El archivo seleccionado no es una imagen válida.'], 422);
            }
        }

        if (!is_dir($this->carpetaImagenes)) {
            mkdir($this->carpetaImagenes, 0775, true);
        }

        $nombreArchivo = 'torneo_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
        $rutaDestino = $this->carpetaImagenes . '/' . $nombreArchivo;

        if (!move_uploaded_file($archivo['tmp_name'], $rutaDestino)) {
            responder(['error' => 'No se pudo guardar la imagen del banner en el servidor.'], 500);
        }

        return 'uploads/torneos/' . $nombreArchivo;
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
        $juegoValido = validarJuegoPermitido($juego);
        if ($juegoValido === null) {
            $errores[] = 'Juego no permitido. Elige uno del catálogo: ' . implode(', ', obtenerJuegosPermitidos()) . '.';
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
            'juego' => $juegoValido,
            'descripcion' => $descripcion !== '' ? $descripcion : 'Torneo oficial organizado en UltiHub.',
            'fecha' => $fecha,
            'cupos' => $cuposValidos,
            'plataforma' => $plataforma,
            'premio' => $premio !== '' ? $premio : 'Por definir'
        ];
    }

    private function listarODetalle() {
        $sesion = obtenerUsuarioSesion();
        $idUsuario = $sesion['id'] ?? null;

        if (isset($_GET['id'])) {
            $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
            if ($id === false) {
                responder(['error' => 'ID de torneo inválido.'], 400);
            }
            $torneo = $this->modelo->obtenerPorId($id, $idUsuario);
            if (!$torneo) {
                responder(['error' => 'Torneo no encontrado.'], 404);
            }
            responder($torneo, 200);
        }

        responder($this->modelo->obtenerTodos($idUsuario), 200);
    }

    private function alternarInscripcion($usuario) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'Debes indicar un ID de torneo válido para inscribirte.'], 400);
        }

        $resultado = $this->modelo->alternarInscripcion($id, $usuario['id']);
        if ($resultado === null) {
            responder(['error' => 'Torneo no encontrado.'], 404);
        }
        if ($resultado === 'lleno') {
            responder(['error' => 'Este torneo ya no tiene cupos disponibles.'], 422);
        }
        if ($resultado === false) {
            responder(['error' => 'No se pudo procesar tu inscripción en el servidor.'], 500);
        }

        responder($resultado, 200);
    }

    private function crear($admin = null) {
        $esMultipart = !empty($_POST) || !empty($_FILES);
        $entrada = $esMultipart ? $_POST : leerJsonEntrada();

        if (!is_array($entrada)) {
            responder(['error' => 'Datos inválidos al crear el torneo.'], 422);
        }

        $datosValidos = $this->validarDatosTorneo($entrada);
        $datosValidos['creado_por'] = $admin['id'] ?? null;
        $rutaBanner = $this->guardarImagenBanner();
        if ($rutaBanner !== '') {
            $datosValidos['imagen'] = $rutaBanner;
        }

        try {
            $creado = $this->modelo->crear($datosValidos);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 422);
        }

        if (!$creado) {
            responder(['error' => 'No se pudo guardar el torneo en el servidor.'], 500);
        }

        responder($creado, 201);
    }

    private function actualizar() {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $esMultipart = !empty($_POST) || !empty($_FILES);
        $entrada = $esMultipart ? $_POST : leerJsonEntrada();

        if (!is_array($entrada)) {
            responder(['error' => 'Datos inválidos al actualizar el torneo.'], 422);
        }

        if ($id === false && isset($entrada['id'])) {
            $id = filter_var($entrada['id'], FILTER_VALIDATE_INT);
        }

        if ($id === false || $id === null) {
            responder(['error' => 'Debes indicar un ID de torneo válido para editar.'], 400);
        }

        $datosValidos = $this->validarDatosTorneo($entrada);
        $rutaBanner = $this->guardarImagenBanner();
        if ($rutaBanner !== '') {
            $datosValidos['imagen'] = $rutaBanner;
        }

        try {
            $actualizado = $this->modelo->actualizar($id, $datosValidos);
        } catch (RuntimeException $e) {
            responder(['error' => $e->getMessage()], 422);
        }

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

        if (!empty($eliminado['imagen']) && strpos($eliminado['imagen'], 'uploads/torneos/') === 0) {
            $rutaFisica = __DIR__ . '/../../' . $eliminado['imagen'];
            if (file_exists($rutaFisica)) {
                @unlink($rutaFisica);
            }
        }

        responder(['mensaje' => 'Torneo eliminado correctamente.', 'id' => $id], 200);
    }
}
