<?php

/*
 * Modelo de Clips (MVC - Capa de Datos)
 * Almacena la información de los videos subidos directamente al servidor.
 * En MySQL solo se guarda la ruta del archivo (video_url), no el binario del video.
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
                    'titulo' => 'ACE ÉPICO en Valorant',
                    'descripcion' => 'Ronda decisiva 1 vs 5 defendiendo sitio A con Vandal.',
                    'juego' => 'Valorant',
                    'categoria' => 'Clips',
                    'autor' => 'Player#0001',
                    'video_url' => '',
                    'vistas' => 1520,
                    'likes' => 340,
                    'fecha_creacion' => '2026-10-18'
                ],
                [
                    'id' => 2,
                    'titulo' => 'Overwatch 2 - Clutch con Juno',
                    'descripcion' => 'Partida de torneo semanal en tiempo extra salvando el punto.',
                    'juego' => 'Overwatch 2',
                    'categoria' => 'Esports',
                    'autor' => 'Valkyrie#102',
                    'video_url' => '',
                    'vistas' => 2810,
                    'likes' => 612,
                    'fecha_creacion' => '2026-10-19'
                ],
                [
                    'id' => 3,
                    'titulo' => 'Fortnite - Victoria Magistral',
                    'descripcion' => 'Solo vs Squads en los círculos finales sin construcción.',
                    'juego' => 'Fortnite',
                    'categoria' => 'Destacados',
                    'autor' => 'ProGamer#77',
                    'video_url' => '',
                    'vistas' => 950,
                    'likes' => 210,
                    'fecha_creacion' => '2026-10-20'
                ]
            ];
            $this->guardarTodos($iniciales);
        }
    }

    private function guardarTodos($clips) {
        return file_put_contents(
            $this->archivoJson,
            json_encode(array_values($clips), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
            LOCK_EX
        ) !== false;
    }

    public function obtenerTodos($categoria = '') {
        $contenido = file_get_contents($this->archivoJson);
        $datos = json_decode($contenido, true);
        $clips = is_array($datos) ? $datos : [];

        if ($categoria !== '' && strtolower($categoria) !== 'todos') {
            $clips = array_values(array_filter($clips, function ($clip) use ($categoria) {
                return strtolower($clip['categoria'] ?? '') === strtolower($categoria);
            }));
        }

        // Mostramos los más recientes primero
        usort($clips, function ($a, $b) {
            return (int)$b['id'] - (int)$a['id'];
        });

        return $clips;
    }

    public function obtenerPorId($id) {
        foreach ($this->obtenerTodos() as $clip) {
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

        $nuevo = [
            'id' => $ultimoId + 1,
            'titulo' => $datos['titulo'],
            'descripcion' => $datos['descripcion'],
            'juego' => $datos['juego'],
            'categoria' => $datos['categoria'] ?? 'Clips',
            'autor' => $datos['autor'] ?? 'Gamer',
            'video_url' => $datos['video_url'] ?? '',
            'vistas' => 1,
            'likes' => 0,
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

    public function darLike($id) {
        $clips = $this->obtenerTodos();
        $actualizado = null;

        foreach ($clips as &$clip) {
            if ((int)$clip['id'] === (int)$id) {
                $clip['likes'] = (int)($clip['likes'] ?? 0) + 1;
                $actualizado = $clip;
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
