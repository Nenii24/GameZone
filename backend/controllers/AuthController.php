<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/UsuarioModel.php';

/*
 * Controlador de Autenticación (Login, Registro, Sesión y Logout)
 * Usa sesiones nativas de PHP ($_SESSION) y password_verify() para seguridad básica.
 */
class AuthController {
    private $modelo;
    private $carpetaAvatares;
    private $tamanoMaxAvatar = 3145728; // 3 MB máximo

    public function __construct() {
        $this->modelo = new UsuarioModel();
        $this->carpetaAvatares = __DIR__ . '/../../uploads/avatares';
    }

    public function manejarPeticion() {
        iniciarSesionSegura();
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $usuario = obtenerUsuarioSesion();
            responder([
                'autenticado' => $usuario !== null,
                'usuario' => $usuario
            ], 200);
        }

        if ($metodo === 'POST') {
            // Soportamos tanto JSON (login, registro, logout) como multipart/form-data (editar perfil con foto)
            $esMultipart = !empty($_POST) || !empty($_FILES);
            $entrada = $esMultipart ? $_POST : leerJsonEntrada();

            if (!is_array($entrada) || empty($entrada['accion'])) {
                responder(['error' => 'Debes indicar una acción válida (login, registro, logout, actualizar_perfil o eliminar_cuenta).'], 400);
            }

            switch ($entrada['accion']) {
                case 'login':
                    $this->login($entrada);
                    break;
                case 'registro':
                    $this->registro($entrada);
                    break;
                case 'logout':
                    $this->logout();
                    break;
                case 'actualizar_perfil':
                    $this->actualizarPerfil($entrada);
                    break;
                case 'eliminar_cuenta':
                    $this->eliminarCuenta($entrada);
                    break;
                default:
                    responder(['error' => 'Acción no reconocida.'], 400);
            }
        }

        header('Allow: GET, POST');
        responder(['error' => 'Método no permitido.'], 405);
    }

    private function login($entrada) {
        $correo = trim($entrada['correo'] ?? '');
        $password = $entrada['password'] ?? '';

        if ($correo === '' || $password === '') {
            responder(['error' => 'Ingresa tu correo y contraseña.'], 422);
        }

        $usuario = $this->modelo->obtenerPorCorreo($correo);
        if (!$usuario || !password_verify($password, $usuario['password_hash'])) {
            responder(['error' => 'Correo o contraseña incorrectos.'], 401);
        }

        $usuarioSeguro = $this->modelo->limpiarCamposSensibles($usuario);
        $_SESSION['usuario'] = $usuarioSeguro;

        responder([
            'mensaje' => 'Inicio de sesión exitoso.',
            'usuario' => $usuarioSeguro
        ], 200);
    }

    private function registro($entrada) {
        $nombre = trim($entrada['nombre'] ?? '');
        $apellido = trim($entrada['apellido'] ?? '');
        $edad = filter_var($entrada['edad'] ?? null, FILTER_VALIDATE_INT);
        $nacionalidad = trim($entrada['nacionalidad'] ?? 'México');
        $sexo = trim($entrada['sexo'] ?? 'otro');
        $gamertag = trim($entrada['gamertag'] ?? '');
        $correo = trim($entrada['correo'] ?? '');
        $password = $entrada['password'] ?? '';
        $plataforma = trim($entrada['plataforma'] ?? '');
        $generos = is_array($entrada['generos'] ?? null) ? $entrada['generos'] : [];

        $errores = [];
        if (longitudTexto($nombre) < 2) $errores[] = 'El nombre debe tener al menos 2 caracteres.';
        if (longitudTexto($apellido) < 2) $errores[] = 'El apellido debe tener al menos 2 caracteres.';
        if ($edad === false || $edad < 13 || $edad > 100) $errores[] = 'La edad debe estar entre 13 y 100 años.';
        if (longitudTexto($gamertag) < 3) $errores[] = 'El Gamertag debe tener al menos 3 caracteres.';
        if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) $errores[] = 'Ingresa un correo electrónico válido.';
        if (!preg_match('/^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/', $password)) {
            $errores[] = 'La contraseña debe tener mínimo 8 caracteres, al menos un número y un carácter especial.';
        }
        if ($plataforma === '') $errores[] = 'Selecciona tu plataforma principal.';

        if (!empty($errores)) {
            responder(['error' => implode(' ', $errores), 'errores' => $errores], 422);
        }

        if ($this->modelo->obtenerPorCorreo($correo)) {
            responder(['error' => 'Ya existe una cuenta registrada con ese correo.'], 409);
        }

        if ($this->modelo->obtenerPorGamertag($gamertag)) {
            responder(['error' => 'Ya existe una cuenta registrada con ese Gamertag.'], 409);
        }

        try {
            $nuevo = $this->modelo->crear([
                'nombre' => $nombre,
                'apellido' => $apellido,
                'edad' => $edad,
                'nacionalidad' => $nacionalidad,
                'sexo' => $sexo,
                'gamertag' => $gamertag,
                'correo' => $correo,
                'password' => $password,
                'plataforma' => $plataforma,
                'generos' => $generos
            ]);
        } catch (RuntimeException $e) {
            responder(['error' => 'Datos inválidos: ' . $e->getMessage()], 422);
        }

        if (!$nuevo) {
            responder(['error' => 'No se pudo registrar la cuenta: revisa que el correo y el Gamertag no estén repetidos.'], 409);
        }

        $_SESSION['usuario'] = $nuevo;

        responder([
            'mensaje' => 'Cuenta registrada correctamente.',
            'usuario' => $nuevo
        ], 201);
    }

    private function guardarAvatarSubido($idUsuario, $avatarAnterior = '') {
        if (!isset($_FILES['avatar']) || $_FILES['avatar']['error'] === UPLOAD_ERR_NO_FILE) {
            return '';
        }

        $archivo = $_FILES['avatar'];
        if ($archivo['error'] !== UPLOAD_ERR_OK) {
            responder(['error' => 'Error al subir la foto de perfil (máximo 3 MB).'], 422);
        }
        if ($archivo['size'] > $this->tamanoMaxAvatar) {
            responder(['error' => 'La foto de perfil no puede pesar más de 3 MB.'], 422);
        }

        $extension = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
        $permitidas = ['jpg', 'jpeg', 'png', 'webp'];
        if (!in_array($extension, $permitidas, true)) {
            responder(['error' => 'Formato de avatar no permitido. Usa JPG, PNG o WebP.'], 422);
        }

        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mime = finfo_file($finfo, $archivo['tmp_name']);
            if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
                responder(['error' => 'El archivo seleccionado no es una imagen válida.'], 422);
            }
        }

        if (!is_dir($this->carpetaAvatares)) {
            mkdir($this->carpetaAvatares, 0775, true);
        }

        $nombreArchivo = 'avatar_u' . (int)$idUsuario . '_' . time() . '.' . $extension;
        if (!move_uploaded_file($archivo['tmp_name'], $this->carpetaAvatares . '/' . $nombreArchivo)) {
            responder(['error' => 'No se pudo guardar la foto de perfil en el servidor.'], 500);
        }

        // Borramos el avatar anterior del usuario para no acumular imágenes en disco
        if ($avatarAnterior !== '' && strpos($avatarAnterior, 'uploads/avatares/') === 0) {
            $rutaVieja = __DIR__ . '/../../' . $avatarAnterior;
            if (file_exists($rutaVieja)) {
                @unlink($rutaVieja);
            }
        }

        return 'uploads/avatares/' . $nombreArchivo;
    }

    private function actualizarPerfil($entrada) {
        $sesion = requerirSesion();
        $usuarioCompleto = $this->modelo->obtenerPorId($sesion['id']);
        if (!$usuarioCompleto) {
            responder(['error' => 'No se encontró tu cuenta de usuario.'], 404);
        }

        $gamertag = trim($entrada['gamertag'] ?? '');
        $plataforma = trim($entrada['plataforma'] ?? '');
        $juegoActual = trim($entrada['juego_actual'] ?? '');
        $passwordActual = $entrada['password_actual'] ?? '';
        $passwordNueva = $entrada['password_nueva'] ?? '';

        $errores = [];
        if (longitudTexto($gamertag) < 3) {
            $errores[] = 'El Gamertag debe tener al menos 3 caracteres.';
        }
        if ($plataforma === '') {
            $errores[] = 'Selecciona tu plataforma principal.';
        }

        $datosActualizar = [
            'gamertag' => $gamertag,
            'plataforma' => $plataforma,
            'juego_actual' => $juegoActual !== '' ? $juegoActual : 'Explorando UltiHub'
        ];

        // Solo cambiamos contraseña si el usuario escribió una nueva
        if ($passwordNueva !== '') {
            if ($passwordActual === '' || !password_verify($passwordActual, $usuarioCompleto['password_hash'])) {
                $errores[] = 'La contraseña actual es incorrecta.';
            } elseif (!preg_match('/^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/', $passwordNueva)) {
                $errores[] = 'La nueva contraseña debe tener mínimo 8 caracteres, 1 número y 1 carácter especial.';
            } else {
                $datosActualizar['password_hash'] = password_hash($passwordNueva, PASSWORD_DEFAULT);
            }
        }

        if (!empty($errores)) {
            responder(['error' => implode(' ', $errores), 'errores' => $errores], 422);
        }

        $rutaAvatar = $this->guardarAvatarSubido($sesion['id'], $usuarioCompleto['avatar_url'] ?? '');
        if ($rutaAvatar !== '') {
            $datosActualizar['avatar_url'] = $rutaAvatar;
        }

        try {
            $actualizado = $this->modelo->actualizarPerfil($sesion['id'], $datosActualizar);
        } catch (RuntimeException $e) {
            responder(['error' => 'Datos inválidos: ' . $e->getMessage()], 422);
        }

        if (!$actualizado) {
            responder(['error' => 'No se pudieron guardar los cambios: el Gamertag ya está en uso o la plataforma no es válida.'], 409);
        }

        // Actualizamos la sesión activa inmediatamente para reflejar el nuevo gamertag y avatar
        $_SESSION['usuario'] = $actualizado;

        responder([
            'mensaje' => 'Perfil actualizado correctamente.',
            'usuario' => $actualizado
        ], 200);
    }

    private function eliminarCuenta($entrada) {
        $sesion = requerirSesion();
        $usuarioCompleto = $this->modelo->obtenerPorId($sesion['id']);
        if (!$usuarioCompleto) {
            responder(['error' => 'No se encontró tu cuenta de usuario.'], 404);
        }

        $password = $entrada['password'] ?? '';
        if ($password === '') {
            responder(['error' => 'Ingresa tu contraseña actual para confirmar la eliminación.'], 422);
        }

        if (!password_verify($password, $usuarioCompleto['password_hash'])) {
            responder(['error' => 'La contraseña actual es incorrecta.'], 401);
        }

        if (($usuarioCompleto['rol'] ?? '') === 'admin') {
            $otrosAdmins = array_filter($this->modelo->obtenerTodos(), function ($u) use ($sesion) {
                return (int)$u['id'] !== (int)$sesion['id'] && ($u['rol'] ?? '') === 'admin';
            });
            if (count($otrosAdmins) === 0) {
                responder(['error' => 'No puedes eliminar la única cuenta de administrador del sistema.'], 400);
            }
        }

        if (!$this->modelo->eliminar($sesion['id'])) {
            responder(['error' => 'No se pudo eliminar tu cuenta en el servidor.'], 500);
        }

        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();

        responder(['mensaje' => 'Tu cuenta ha sido eliminada correctamente.'], 200);
    }

    private function logout() {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        responder(['mensaje' => 'Sesión cerrada correctamente.'], 200);
    }
}
