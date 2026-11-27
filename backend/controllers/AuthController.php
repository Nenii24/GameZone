<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/UsuarioModel.php';

/*
 * Controlador de Autenticación (Login, Registro, Sesión y Logout)
 * Usa sesiones nativas de PHP ($_SESSION) y password_verify() para seguridad básica.
 */
class AuthController {
    private $modelo;

    public function __construct() {
        $this->modelo = new UsuarioModel();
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
            $entrada = leerJsonEntrada();
            if (!$entrada || empty($entrada['accion'])) {
                responder(['error' => 'Debes indicar una acción válida (login, registro o logout).'], 400);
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

        if (!$nuevo) {
            responder(['error' => 'No se pudo registrar la cuenta en el servidor.'], 500);
        }

        $_SESSION['usuario'] = $nuevo;

        responder([
            'mensaje' => 'Cuenta registrada correctamente.',
            'usuario' => $nuevo
        ], 201);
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
