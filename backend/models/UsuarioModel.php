<?php

/*
 * Modelo de Usuarios (MVC - Capa de Datos)
 * Maneja registro, autenticación y listado para Amigos / Panel Admin.
 * Las contraseñas se almacenan encriptadas con password_hash().
 */
class UsuarioModel {
    private $archivoJson;

    public function __construct() {
        $this->archivoJson = __DIR__ . '/../data/usuarios.json';
        $this->asegurarDatosIniciales();
    }

    private function asegurarDatosIniciales() {
        if (!file_exists($this->archivoJson)) {
            $iniciales = [
                [
                    'id' => 1,
                    'nombre' => 'Administrador',
                    'apellido' => 'UltiHub',
                    'edad' => 22,
                    'nacionalidad' => 'México',
                    'sexo' => 'otro',
                    'gamertag' => 'AdminUltiHub',
                    'correo' => 'admin@ultihub.com',
                    'password_hash' => password_hash('Admin123!', PASSWORD_DEFAULT),
                    'plataforma' => 'pc',
                    'generos' => ['shooter', 'accion'],
                    'rol' => 'admin',
                    'estado' => 'En línea',
                    'juego_actual' => 'Administrando torneos'
                ],
                [
                    'id' => 2,
                    'nombre' => 'Diego',
                    'apellido' => 'Reyes',
                    'edad' => 21,
                    'nacionalidad' => 'México',
                    'sexo' => 'masculino',
                    'gamertag' => 'Player#0001',
                    'correo' => 'diego@ultihub.com',
                    'password_hash' => password_hash('Gamer123!', PASSWORD_DEFAULT),
                    'plataforma' => 'pc',
                    'generos' => ['shooter', 'rpg'],
                    'rol' => 'usuario',
                    'estado' => 'En línea',
                    'juego_actual' => 'Valorant'
                ],
                [
                    'id' => 3,
                    'nombre' => 'Ceyla',
                    'apellido' => 'Mendoza',
                    'edad' => 20,
                    'nacionalidad' => 'México',
                    'sexo' => 'femenino',
                    'gamertag' => 'Valkyrie#102',
                    'correo' => 'ceyla@ultihub.com',
                    'password_hash' => password_hash('Gamer123!', PASSWORD_DEFAULT),
                    'plataforma' => 'playstation',
                    'generos' => ['accion', 'pelea'],
                    'rol' => 'usuario',
                    'estado' => 'En partida',
                    'juego_actual' => 'Overwatch 2'
                ],
                [
                    'id' => 4,
                    'nombre' => 'Erandeni',
                    'apellido' => 'López',
                    'edad' => 21,
                    'nacionalidad' => 'México',
                    'sexo' => 'femenino',
                    'gamertag' => 'ProGamer#77',
                    'correo' => 'erandeni@ultihub.com',
                    'password_hash' => password_hash('Gamer123!', PASSWORD_DEFAULT),
                    'plataforma' => 'switch',
                    'generos' => ['plataformeros', 'ritmo'],
                    'rol' => 'usuario',
                    'estado' => 'Desconectado',
                    'juego_actual' => 'Fortnite'
                ]
            ];
            $this->guardarTodos($iniciales);
        }
    }

    private function guardarTodos($usuarios) {
        return file_put_contents(
            $this->archivoJson,
            json_encode(array_values($usuarios), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
            LOCK_EX
        ) !== false;
    }

    // Nunca exponemos el password_hash hacia el frontend
    public function limpiarCamposSensibles($usuario) {
        unset($usuario['password_hash']);
        return $usuario;
    }

    public function obtenerTodos() {
        $contenido = file_get_contents($this->archivoJson);
        $datos = json_decode($contenido, true);
        return is_array($datos) ? $datos : [];
    }

    public function obtenerTodosPublicos() {
        return array_map([$this, 'limpiarCamposSensibles'], $this->obtenerTodos());
    }

    public function obtenerPorCorreo($correo) {
        foreach ($this->obtenerTodos() as $usuario) {
            if (strtolower($usuario['correo']) === strtolower(trim($correo))) {
                return $usuario;
            }
        }
        return null;
    }

    public function obtenerPorId($id) {
        foreach ($this->obtenerTodos() as $usuario) {
            if ((int)$usuario['id'] === (int)$id) {
                return $usuario;
            }
        }
        return null;
    }

    public function actualizarPerfil($id, $datos) {
        $usuarios = $this->obtenerTodos();
        $actualizado = null;

        foreach ($usuarios as &$usuario) {
            if ((int)$usuario['id'] === (int)$id) {
                if (isset($datos['gamertag'])) {
                    $usuario['gamertag'] = $datos['gamertag'];
                }
                if (isset($datos['plataforma'])) {
                    $usuario['plataforma'] = $datos['plataforma'];
                }
                if (isset($datos['juego_actual'])) {
                    $usuario['juego_actual'] = $datos['juego_actual'];
                }
                if (!empty($datos['avatar_url'])) {
                    $usuario['avatar_url'] = $datos['avatar_url'];
                }
                if (!empty($datos['password_hash'])) {
                    $usuario['password_hash'] = $datos['password_hash'];
                }
                $actualizado = $this->limpiarCamposSensibles($usuario);
                break;
            }
        }

        if ($actualizado === null) {
            return null;
        }

        return $this->guardarTodos($usuarios) ? $actualizado : false;
    }

    public function crear($datos) {
        $usuarios = $this->obtenerTodos();
        $ultimoId = 0;
        foreach ($usuarios as $usuario) {
            if ((int)$usuario['id'] > $ultimoId) {
                $ultimoId = (int)$usuario['id'];
            }
        }

        $nuevo = [
            'id' => $ultimoId + 1,
            'nombre' => $datos['nombre'],
            'apellido' => $datos['apellido'],
            'edad' => (int)$datos['edad'],
            'nacionalidad' => $datos['nacionalidad'] ?? 'México',
            'sexo' => $datos['sexo'] ?? 'otro',
            'gamertag' => $datos['gamertag'],
            'correo' => strtolower($datos['correo']),
            'password_hash' => password_hash($datos['password'], PASSWORD_DEFAULT),
            'plataforma' => $datos['plataforma'],
            'generos' => $datos['generos'] ?? [],
            'rol' => 'usuario',
            'estado' => 'En línea',
            'juego_actual' => 'Explorando UltiHub'
        ];

        $usuarios[] = $nuevo;
        return $this->guardarTodos($usuarios) ? $this->limpiarCamposSensibles($nuevo) : null;
    }

    public function actualizarRol($id, $rol) {
        $usuarios = $this->obtenerTodos();
        $actualizado = null;

        foreach ($usuarios as &$usuario) {
            if ((int)$usuario['id'] === (int)$id) {
                $usuario['rol'] = $rol;
                $actualizado = $this->limpiarCamposSensibles($usuario);
                break;
            }
        }

        if ($actualizado === null) {
            return null;
        }

        return $this->guardarTodos($usuarios) ? $actualizado : false;
    }

    public function eliminar($id) {
        $usuarios = $this->obtenerTodos();
        $filtrados = array_filter($usuarios, function ($usuario) use ($id) {
            return (int)$usuario['id'] !== (int)$id;
        });

        if (count($filtrados) === count($usuarios)) {
            return false;
        }

        return $this->guardarTodos($filtrados);
    }
}
