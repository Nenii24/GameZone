<?php

/*
 * Modelo de Torneos (MVC - Capa de Datos)
 * Actualmente guarda en archivo JSON temporal para trabajar sin MySQL.
 * El compañero de backend solo necesita reemplazar estos métodos por consultas PDO/MySQLi.
 */
class TorneoModel {
    private $archivoJson;

    public function __construct() {
        $this->archivoJson = __DIR__ . '/../data/torneos.json';
        $this->asegurarDatosIniciales();
    }

    // Si el archivo JSON no existe, creamos los torneos iniciales de ejemplo
    private function asegurarDatosIniciales() {
        if (!file_exists($this->archivoJson)) {
            $iniciales = [
                [
                    'id' => 1,
                    'titulo' => 'Overwatch Weekly Tournament',
                    'juego' => 'Overwatch 2',
                    'descripcion' => 'Torneo semanal competitivo 5v5 abierto a toda la comunidad de UltiHub. Eliminación directa al mejor de 3 mapas.',
                    'fecha' => '2026-10-21',
                    'cupos' => 20,
                    'plataforma' => 'PC / Consolas',
                    'premio' => '1,500 monedas + Insignia de Campeón',
                    'imagen' => 'assets/img/over.jpg'
                ],
                [
                    'id' => 2,
                    'titulo' => 'Valorant AC Series 2',
                    'juego' => 'Valorant',
                    'descripcion' => 'Serie universitaria de Valorant en formato equipos de 5 jugadores. Mapas oficiales del pool competitivo.',
                    'fecha' => '2026-10-25',
                    'cupos' => 16,
                    'plataforma' => 'PC',
                    'premio' => 'Tarjetas de regalo + Trofeo digital',
                    'imagen' => 'assets/img/overwatch-juno.jpeg'
                ],
                [
                    'id' => 3,
                    'titulo' => 'Fortnite Zero Build Cup',
                    'juego' => 'Fortnite',
                    'descripcion' => 'Copa sin construcción en dúos. Tres partidas acumulativas por puntos de eliminación y posición final.',
                    'fecha' => '2026-10-28',
                    'cupos' => 100,
                    'plataforma' => 'Crossplay',
                    'premio' => '2,800 Pavos por dúo ganador',
                    'imagen' => 'assets/img/over.jpg'
                ],
                [
                    'id' => 4,
                    'titulo' => 'LoL Clash Universitario',
                    'juego' => 'League of Legends',
                    'descripcion' => 'Torneo de Grieta del Invocador para escuadras universitarias. Fase de grupos y gran final transmitida en vivo.',
                    'fecha' => '2026-11-02',
                    'cupos' => 8,
                    'plataforma' => 'PC',
                    'premio' => 'Cofres Hextech + Skin épica',
                    'imagen' => 'assets/img/overwatch-juno.jpeg'
                ]
            ];
            $this->guardarTodos($iniciales);
        }
    }

    private function guardarTodos($torneos) {
        return file_put_contents(
            $this->archivoJson,
            json_encode(array_values($torneos), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
            LOCK_EX
        ) !== false;
    }

    private function formatearTorneo($torneo, $idUsuarioActual = null) {
        $inscritos = array_values(array_map('intval', $torneo['inscritos'] ?? []));
        $torneo['inscritos'] = $inscritos;
        $torneo['inscritos_count'] = count($inscritos);
        $torneo['usuario_inscrito'] = $idUsuarioActual !== null && in_array((int)$idUsuarioActual, $inscritos, true);
        return $torneo;
    }

    public function obtenerTodos($idUsuarioActual = null) {
        $contenido = file_get_contents($this->archivoJson);
        $datos = json_decode($contenido, true);
        if (!is_array($datos)) {
            return [];
        }
        return array_map(function ($torneo) use ($idUsuarioActual) {
            return $this->formatearTorneo($torneo, $idUsuarioActual);
        }, $datos);
    }

    public function obtenerPorId($id, $idUsuarioActual = null) {
        foreach ($this->obtenerTodos($idUsuarioActual) as $torneo) {
            if ((int)$torneo['id'] === (int)$id) {
                return $torneo;
            }
        }
        return null;
    }

    public function crear($datos) {
        $contenido = file_get_contents($this->archivoJson);
        $torneos = json_decode($contenido, true);
        if (!is_array($torneos)) {
            $torneos = [];
        }

        $ultimoId = 0;
        foreach ($torneos as $torneo) {
            if ((int)$torneo['id'] > $ultimoId) {
                $ultimoId = (int)$torneo['id'];
            }
        }

        $nuevo = [
            'id' => $ultimoId + 1,
            'titulo' => $datos['titulo'],
            'juego' => $datos['juego'],
            'descripcion' => $datos['descripcion'] ?? 'Torneo oficial organizado en UltiHub.',
            'fecha' => $datos['fecha'],
            'cupos' => (int)$datos['cupos'],
            'plataforma' => $datos['plataforma'],
            'premio' => $datos['premio'] ?? 'Por definir',
            'imagen' => $datos['imagen'] ?? 'assets/img/over.jpg',
            'inscritos' => []
        ];

        $torneos[] = $nuevo;
        return $this->guardarTodos($torneos) ? $this->formatearTorneo($nuevo) : null;
    }

    public function actualizar($id, $datos) {
        $contenido = file_get_contents($this->archivoJson);
        $torneos = json_decode($contenido, true);
        if (!is_array($torneos)) {
            return null;
        }
        $actualizado = null;

        foreach ($torneos as &$torneo) {
            if ((int)$torneo['id'] === (int)$id) {
                $torneo['titulo'] = $datos['titulo'];
                $torneo['juego'] = $datos['juego'];
                $torneo['descripcion'] = $datos['descripcion'] ?? $torneo['descripcion'];
                $torneo['fecha'] = $datos['fecha'];
                $torneo['cupos'] = (int)$datos['cupos'];
                $torneo['plataforma'] = $datos['plataforma'];
                $torneo['premio'] = $datos['premio'] ?? $torneo['premio'];
                $torneo['inscritos'] = array_values(array_map('intval', $torneo['inscritos'] ?? []));
                if (!empty($datos['imagen'])) {
                    $torneo['imagen'] = $datos['imagen'];
                }
                $actualizado = $this->formatearTorneo($torneo);
                break;
            }
        }

        if ($actualizado === null) {
            return null;
        }

        return $this->guardarTodos($torneos) ? $actualizado : false;
    }

    public function alternarInscripcion($idTorneo, $idUsuario) {
        $contenido = file_get_contents($this->archivoJson);
        $torneos = json_decode($contenido, true);
        if (!is_array($torneos)) {
            return null;
        }

        $idUsuario = (int)$idUsuario;
        $resultado = null;

        foreach ($torneos as &$torneo) {
            if ((int)$torneo['id'] === (int)$idTorneo) {
                $inscritos = array_values(array_map('intval', $torneo['inscritos'] ?? []));

                if (in_array($idUsuario, $inscritos, true)) {
                    $torneo['inscritos'] = array_values(array_filter($inscritos, function ($uid) use ($idUsuario) {
                        return $uid !== $idUsuario;
                    }));
                    $accion = 'cancelado';
                } else {
                    if (count($inscritos) >= (int)$torneo['cupos']) {
                        return 'lleno';
                    }
                    $inscritos[] = $idUsuario;
                    $torneo['inscritos'] = $inscritos;
                    $accion = 'inscrito';
                }

                $resultado = [
                    'accion' => $accion,
                    'torneo' => $this->formatearTorneo($torneo, $idUsuario)
                ];
                break;
            }
        }

        if ($resultado === null) {
            return null;
        }

        return $this->guardarTodos($torneos) ? $resultado : false;
    }

    public function eliminar($id) {
        $torneos = $this->obtenerTodos();
        $eliminado = null;
        $filtrados = array_filter($torneos, function ($torneo) use ($id, &$eliminado) {
            if ((int)$torneo['id'] === (int)$id) {
                $eliminado = $torneo;
                return false;
            }
            return true;
        });

        if ($eliminado === null) {
            return null;
        }

        return $this->guardarTodos($filtrados) ? $eliminado : false;
    }
}
