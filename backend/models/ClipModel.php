<?php

/*
 * Modelo de Clips y Publicaciones (MVC - Capa de Datos)
 * Almacena tanto Clips (con video) como Posts (solo texto o con imagen).
 * Clasificación automática mediante los campos: tipo ('clip' | 'post') y tiene_imagen (bool).
 */
class ClipModel {
    private $archivoJson;

    public function __construct() {
        $this->archivoJson = __DIR__ . '/../data/clips.json';
        $this->asegurarDatosIniciales();
    }

    private function asegurarDatosIniciales() {
        if (!file_exists($this->archivoJson)) {
            $iniciales = [
                [
                    'id' => 1,
                    'titulo' => 'Valorant - Bring It All (Music Video)',
                    'descripcion' => 'Clip musical oficial de Valorant con jugadas y cinemáticas de agentes.',
                    'juego' => 'Valorant',
                    'categoria' => 'Clips',
                    'tipo' => 'clip',
                    'tiene_imagen' => false,
                    'autor' => 'Player#0001',
                    'video_url' => 'uploads/videos/valorant-bring-it-all.mp4',
                    'imagen_url' => '',
                    'vistas' => 1520,
                    'likes' => 340,
                    'fecha_creacion' => '2026-10-18'
                ],
                [
                    'id' => 2,
                    'titulo' => 'Overwatch 2 x LE SSERAFIM - Perfect Night',
                    'descripcion' => 'Cinemática especial de Overwatch 2 con LE SSERAFIM.',
                    'juego' => 'Overwatch 2',
                    'categoria' => 'Esports',
                    'tipo' => 'clip',
                    'tiene_imagen' => false,
                    'autor' => 'Valkyrie#102',
                    'video_url' => 'uploads/videos/overwatch-le-sserafim.mp4',
                    'imagen_url' => '',
                    'vistas' => 2810,
                    'likes' => 612,
                    'fecha_creacion' => '2026-10-19'
                ],
                [
                    'id' => 3,
                    'titulo' => 'Fortnite - BIRDBRAIN (Kasane Teto)',
                    'descripcion' => 'Video musical de Fortnite protagonizado por Kasane Teto.',
                    'juego' => 'Fortnite',
                    'categoria' => 'Destacados',
                    'tipo' => 'clip',
                    'tiene_imagen' => false,
                    'autor' => 'ProGamer#77',
                    'video_url' => 'uploads/videos/fortnite-birdbrain-teto.mp4',
                    'imagen_url' => '',
                    'vistas' => 950,
                    'likes' => 216,
                    'fecha_creacion' => '2026-10-20'
                ],
                [
                    'id' => 4,
                    'titulo' => '¿Quién se arma escuadra para el torneo semanal?',
                    'descripcion' => 'Ando buscando 2 personas de soporte o tanque para practicar hoy a las 8 PM en Overwatch 2. Dejen su gamertag en Amigos.',
                    'juego' => 'Overwatch 2',
                    'categoria' => 'Comunidad',
                    'tipo' => 'post',
                    'tiene_imagen' => false,
                    'autor' => 'Player#0001',
                    'video_url' => '',
                    'imagen_url' => '',
                    'vistas' => 142,
                    'likes' => 28,
                    'fecha_creacion' => '2026-10-21'
                ],
                [
                    'id' => 5,
                    'titulo' => 'Mi nueva skin favorita de Juno',
                    'descripcion' => 'Les comparto esta captura de la temporada actual, quedó increíble el diseño en el mapa nuevo.',
                    'juego' => 'Overwatch 2',
                    'categoria' => 'Destacados',
                    'tipo' => 'post',
                    'tiene_imagen' => true,
                    'autor' => 'Valkyrie#102',
                    'video_url' => '',
                    'imagen_url' => 'assets/img/overwatch-juno.jpeg',
                    'vistas' => 410,
                    'likes' => 89,
                    'fecha_creacion' => '2026-10-22'
                ]
            ];
            $this->guardarTodos($iniciales);
        }
    }

    // Normaliza registros antiguos que no tenían tipo/tiene_imagen/imagen_url/likes_usuarios
    private function normalizar($item, $idUsuarioActual = null) {
        $videoUrl = $item['video_url'] ?? '';
        $imagenUrl = $item['imagen_url'] ?? '';
        $likesUsuarios = array_values(array_map('intval', $item['likes_usuarios'] ?? []));

        if (!isset($item['tipo'])) {
            $item['tipo'] = $videoUrl !== '' ? 'clip' : 'post';
        }
        if (!isset($item['tiene_imagen'])) {
            $item['tiene_imagen'] = $imagenUrl !== '';
        }
        if (!isset($item['imagen_url'])) {
            $item['imagen_url'] = $imagenUrl;
        }
        if (!isset($item['video_url'])) {
            $item['video_url'] = $videoUrl;
        }
        $item['likes_usuarios'] = $likesUsuarios;
        $item['usuario_dio_like'] = $idUsuarioActual !== null && in_array((int)$idUsuarioActual, $likesUsuarios, true);
        return $item;
    }

    private function guardarTodos($clips) {
        return file_put_contents(
            $this->archivoJson,
            json_encode(array_values($clips), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
            LOCK_EX
        ) !== false;
    }

    public function obtenerTodos($categoria = '', $tipo = '', $conImagen = '', $idUsuarioActual = null) {
        $contenido = file_get_contents($this->archivoJson);
        $datos = json_decode($contenido, true);
        $clips = is_array($datos)
            ? array_map(function ($item) use ($idUsuarioActual) {
                return $this->normalizar($item, $idUsuarioActual);
            }, $datos)
            : [];

        if ($categoria !== '' && strtolower($categoria) !== 'todos') {
            $clips = array_values(array_filter($clips, function ($clip) use ($categoria) {
                return strtolower($clip['categoria'] ?? '') === strtolower($categoria);
            }));
        }

        if ($tipo !== '' && in_array(strtolower($tipo), ['clip', 'post'], true)) {
            $clips = array_values(array_filter($clips, function ($clip) use ($tipo) {
                return strtolower($clip['tipo'] ?? '') === strtolower($tipo);
            }));
        }

        if ($conImagen === '1' || $conImagen === 'true') {
            $clips = array_values(array_filter($clips, function ($clip) {
                return !empty($clip['tiene_imagen']);
            }));
        } elseif ($conImagen === '0' || $conImagen === 'false') {
            $clips = array_values(array_filter($clips, function ($clip) {
                return empty($clip['tiene_imagen']);
            }));
        }

        // Mostramos los más recientes primero
        usort($clips, function ($a, $b) {
            return (int)$b['id'] - (int)$a['id'];
        });

        return $clips;
    }

    public function obtenerPorId($id, $idUsuarioActual = null) {
        foreach ($this->obtenerTodos('', '', '', $idUsuarioActual) as $clip) {
            if ((int)$clip['id'] === (int)$id) {
                return $clip;
            }
        }
        return null;
    }

    public function crear($datos) {
        $clips = $this->obtenerTodos();
        $ultimoId = 0;
        foreach ($clips as $clip) {
            if ((int)$clip['id'] > $ultimoId) {
                $ultimoId = (int)$clip['id'];
            }
        }

        $videoUrl = $datos['video_url'] ?? '';
        $imagenUrl = $datos['imagen_url'] ?? '';
        $tipo = $datos['tipo'] ?? ($videoUrl !== '' ? 'clip' : 'post');
        $tieneImagen = isset($datos['tiene_imagen']) ? (bool)$datos['tiene_imagen'] : ($imagenUrl !== '');

        $nuevo = [
            'id' => $ultimoId + 1,
            'titulo' => $datos['titulo'],
            'descripcion' => $datos['descripcion'],
            'juego' => $datos['juego'],
            'categoria' => $datos['categoria'] ?? ($tipo === 'clip' ? 'Clips' : 'Comunidad'),
            'tipo' => $tipo,
            'tiene_imagen' => $tieneImagen,
            'autor' => $datos['autor'] ?? 'Gamer',
            'autor_id' => isset($datos['autor_id']) ? (int)$datos['autor_id'] : null,
            'video_url' => $videoUrl,
            'imagen_url' => $imagenUrl,
            'vistas' => 1,
            'likes' => 0,
            'likes_usuarios' => [],
            'fecha_creacion' => date('Y-m-d')
        ];

        $clips[] = $nuevo;
        return $this->guardarTodos($clips) ? $nuevo : null;
    }

    public function actualizar($id, $datos) {
        $clips = $this->obtenerTodos();
        $actualizado = null;

        foreach ($clips as &$clip) {
            if ((int)$clip['id'] === (int)$id) {
                $clip['titulo'] = $datos['titulo'];
                $clip['descripcion'] = $datos['descripcion'];
                $clip['juego'] = $datos['juego'];
                $clip['categoria'] = $datos['categoria'] ?? $clip['categoria'];
                if (!empty($datos['video_url'])) {
                    $clip['video_url'] = $datos['video_url'];
                    $clip['tipo'] = 'clip';
                }
                if (!empty($datos['imagen_url'])) {
                    $clip['imagen_url'] = $datos['imagen_url'];
                    $clip['tipo'] = 'post';
                    $clip['tiene_imagen'] = true;
                }
                $actualizado = $clip;
                break;
            }
        }

        if ($actualizado === null) {
            return null;
        }

        return $this->guardarTodos($clips) ? $actualizado : false;
    }

    // Alterna 1 like por usuario: si ya dio like lo quita (-1), si no lo agrega (+1)
    public function darLike($id, $idUsuario) {
        $contenido = file_get_contents($this->archivoJson);
        $clips = json_decode($contenido, true);
        if (!is_array($clips)) {
            return null;
        }

        $idUsuario = (int)$idUsuario;
        $actualizado = null;

        foreach ($clips as &$clip) {
            if ((int)$clip['id'] === (int)$id) {
                $likesUsuarios = array_values(array_map('intval', $clip['likes_usuarios'] ?? []));

                if (in_array($idUsuario, $likesUsuarios, true)) {
                    $clip['likes_usuarios'] = array_values(array_filter($likesUsuarios, function ($uid) use ($idUsuario) {
                        return $uid !== $idUsuario;
                    }));
                    $clip['likes'] = max(0, (int)($clip['likes'] ?? 0) - 1);
                } else {
                    $likesUsuarios[] = $idUsuario;
                    $clip['likes_usuarios'] = $likesUsuarios;
                    $clip['likes'] = (int)($clip['likes'] ?? 0) + 1;
                }

                $actualizado = $this->normalizar($clip, $idUsuario);
                break;
            }
        }

        if ($actualizado === null) {
            return null;
        }

        return $this->guardarTodos($clips) ? $actualizado : false;
    }

    public function eliminar($id) {
        $clips = $this->obtenerTodos();
        $clipEliminado = null;

        $filtrados = array_filter($clips, function ($clip) use ($id, &$clipEliminado) {
            if ((int)$clip['id'] === (int)$id) {
                $clipEliminado = $clip;
                return false;
            }
            return true;
        });

        if ($clipEliminado === null) {
            return null;
        }

        return $this->guardarTodos($filtrados) ? $clipEliminado : false;
    }
}
