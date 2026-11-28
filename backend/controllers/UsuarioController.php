<?php

require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../models/UsuarioModel.php';

/*
 * Controlador de Usuarios (Sección Amigos y Gestión de Usuarios en Panel Admin)
 */
class UsuarioController {
    private $modelo;

    public function __construct() {
        $this->modelo = new UsuarioModel();
    }

    public function manejarPeticion() {
        $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        if ($metodo === 'GET') {
            $this->listar();
        } elseif ($metodo === 'PUT') {
            $admin = requerirAdmin();
            $this->cambiarRol($admin);
        } elseif ($metodo === 'DELETE') {
            $admin = requerirAdmin();
            $this->eliminar($admin);
        } else {
            header('Allow: GET, PUT, DELETE');
            responder(['error' => 'Método no permitido.'], 405);
        }
    }

    private function listar() {
        $usuarios = $this->modelo->obtenerTodosPublicos();
        $sesion = obtenerUsuarioSesion();

        // Si es admin devolvemos los datos completos (sin contraseña);
        // si es vista pública (Amigos), solo devolvemos datos de perfil público.
        if ($sesion && ($sesion['rol'] ?? '') === 'admin' && isset($_GET['modo']) && $_GET['modo'] === 'admin') {
            responder($usuarios, 200);
        }

        $perfilesPublicos = array_map(function ($u) {
            return [
                'id' => $u['id'],
                'gamertag' => $u['gamertag'],
                'plataforma' => $u['plataforma'],
                'estado' => $u['estado'] ?? 'En línea',
                'juego_actual' => $u['juego_actual'] ?? 'UltiHub',
                'avatar_url' => $u['avatar_url'] ?? '',
                'rol' => $u['rol']
            ];
        }, $usuarios);

        responder($perfilesPublicos, 200);
    }

    private function cambiarRol($admin) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $entrada = leerJsonEntrada();
        $rol = trim($entrada['rol'] ?? '');

        if ($id === false || $id === null || !in_array($rol, ['admin', 'usuario'], true)) {
            responder(['error' => 'ID o rol inválido (solo admin o usuario).'], 422);
        }

        if ((int)$admin['id'] === (int)$id && $rol !== 'admin') {
            responder(['error' => 'No puedes quitarte a ti mismo el rol de administrador.'], 400);
        }

        $actualizado = $this->modelo->actualizarRol($id, $rol);
        if (!$actualizado) {
            responder(['error' => 'Usuario no encontrado.'], 404);
        }

        responder($actualizado, 200);
    }

    private function eliminar($admin) {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null) {
            responder(['error' => 'ID de usuario inválido.'], 400);
        }

        if ((int)$admin['id'] === (int)$id) {
            responder(['error' => 'No puedes eliminar tu propia cuenta de administrador.'], 400);
        }

        $eliminado = $this->modelo->eliminar($id);
        if (!$eliminado) {
            responder(['error' => 'Usuario no encontrado.'], 404);
        }

        responder(['mensaje' => 'Usuario eliminado correctamente.', 'id' => $id], 200);
    }
}
