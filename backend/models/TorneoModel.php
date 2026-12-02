<?php

require_once __DIR__ . '/../../api/db.php';

/*
 * Modelo de Torneos (MVC - Capa de Datos)
 * Fuente de verdad: MySQL (torneos + torneo_inscripciones).
 * Las inscripciones usan el procedimiento transaccional sp_inscribir_torneo.
 */
class TorneoModel {
    private $pdo;

    public function __construct() {
        $this->pdo = conectar();
    }

    private function sqlBase() {
        return "SELECT
                    t.id_torneo,
                    t.titulo,
                    t.descripcion,
                    t.fecha,
                    t.cupos,
                    t.plataforma,
                    t.premio,
                    t.imagen_url,
                    t.estado,
                    j.nombre AS juego,
                    (SELECT COUNT(*)
                       FROM torneo_inscripciones i
                      WHERE i.id_torneo = t.id_torneo
                        AND i.estado = 'INSCRITO') AS inscritos_count,
                    (SELECT GROUP_CONCAT(i.id_usuario)
                       FROM torneo_inscripciones i
                      WHERE i.id_torneo = t.id_torneo
                        AND i.estado = 'INSCRITO') AS inscritos
                FROM torneos t
                INNER JOIN juegos j ON j.id_juego = t.id_juego";
    }

    private function mapear($fila, $idUsuarioActual = null) {
        $inscritos = [];
        if (!empty($fila['inscritos'])) {
            $inscritos = array_values(array_map('intval', explode(',', $fila['inscritos'])));
        }

        return [
            'id'               => (int) $fila['id_torneo'],
            'titulo'           => $fila['titulo'],
            'juego'            => $fila['juego'],
            'descripcion'      => $fila['descripcion'],
            'fecha'            => substr($fila['fecha'], 0, 10),
            'cupos'            => (int) $fila['cupos'],
            'plataforma'       => $fila['plataforma'],
            'premio'           => $fila['premio'],
            'imagen'           => $fila['imagen_url'] ?: 'assets/img/over.jpg',
            'imagen_url'       => $fila['imagen_url'] ?? '',
            'estado'           => $fila['estado'],
            'inscritos'        => $inscritos,
            'inscritos_count'  => (int) $fila['inscritos_count'],
            'usuario_inscrito' => $idUsuarioActual !== null
                && in_array((int) $idUsuarioActual, $inscritos, true),
        ];
    }

    private function idJuegoPorNombre($nombre) {
        $stmt = $this->pdo->prepare(
            'SELECT id_juego FROM juegos WHERE LOWER(nombre) = LOWER(:nombre) AND activo = TRUE LIMIT 1'
        );
        $stmt->execute([':nombre' => trim((string) $nombre)]);
        $id = $stmt->fetchColumn();
        return $id !== false ? (int) $id : null;
    }

    public function obtenerTodos($idUsuarioActual = null) {
        $stmt = $this->pdo->query($this->sqlBase() . ' ORDER BY t.fecha ASC, t.id_torneo ASC');
        return array_map(function ($fila) use ($idUsuarioActual) {
            return $this->mapear($fila, $idUsuarioActual);
        }, $stmt->fetchAll());
    }

    public function obtenerPorId($id, $idUsuarioActual = null) {
        $stmt = $this->pdo->prepare($this->sqlBase() . ' WHERE t.id_torneo = :id LIMIT 1');
        $stmt->execute([':id' => (int) $id]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila, $idUsuarioActual) : null;
    }

    public function crear($datos) {
        $idJuego = $this->idJuegoPorNombre($datos['juego'] ?? '');
        if ($idJuego === null) {
            throw new RuntimeException('Juego no permitido.');
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO torneos
                (titulo, id_juego, descripcion, fecha, cupos, plataforma, premio,
                 imagen_url, estado, creado_por)
             VALUES
                (:titulo, :id_juego, :descripcion, :fecha, :cupos, :plataforma, :premio,
                 :imagen_url, :estado, :creado_por)'
        );

        $stmt->execute([
            ':titulo'      => $datos['titulo'],
            ':id_juego'    => $idJuego,
            ':descripcion' => $datos['descripcion'] ?? 'Torneo oficial organizado en UltiHub.',
            ':fecha'       => $datos['fecha'],
            ':cupos'       => (int) $datos['cupos'],
            ':plataforma'  => $datos['plataforma'],
            ':premio'      => $datos['premio'] ?? 'Por definir',
            ':imagen_url'  => !empty($datos['imagen']) ? $datos['imagen'] : null,
            ':estado'      => 'ABIERTO',
            ':creado_por'  => $datos['creado_por'] ?? null,
        ]);

        return $this->obtenerPorId((int) $this->pdo->lastInsertId());
    }

    public function actualizar($id, $datos) {
        $actual = $this->obtenerPorId($id);
        if (!$actual) {
            return null;
        }

        $idJuego = $this->idJuegoPorNombre($datos['juego'] ?? $actual['juego']);
        if ($idJuego === null) {
            throw new RuntimeException('Juego no permitido.');
        }

        $imagen = !empty($datos['imagen']) ? $datos['imagen'] : ($actual['imagen_url'] ?: null);

        $estado = $actual['estado'];
        if (!in_array($estado, ['FINALIZADO', 'CANCELADO'], true)) {
            $estado = $actual['inscritos_count'] >= (int) $datos['cupos'] ? 'LLENO' : 'ABIERTO';
        }

        $stmt = $this->pdo->prepare(
            'UPDATE torneos
                SET titulo = :titulo,
                    id_juego = :id_juego,
                    descripcion = :descripcion,
                    fecha = :fecha,
                    cupos = :cupos,
                    plataforma = :plataforma,
                    premio = :premio,
                    imagen_url = :imagen_url,
                    estado = :estado
              WHERE id_torneo = :id'
        );

        $stmt->execute([
            ':titulo'      => $datos['titulo'],
            ':id_juego'    => $idJuego,
            ':descripcion' => $datos['descripcion'] ?? $actual['descripcion'],
            ':fecha'       => $datos['fecha'],
            ':cupos'       => (int) $datos['cupos'],
            ':plataforma'  => $datos['plataforma'],
            ':premio'      => $datos['premio'] ?? $actual['premio'],
            ':imagen_url'  => $imagen,
            ':estado'      => $estado,
            ':id'          => (int) $id,
        ]);

        return $this->obtenerPorId($id);
    }

    public function alternarInscripcion($idTorneo, $idUsuario) {
        $torneo = $this->obtenerPorId($idTorneo, $idUsuario);
        if (!$torneo) {
            return null;
        }

        // Si ya estaba inscrito, se cancela la inscripción (segunda tabla: torneos)
        if ($torneo['usuario_inscrito']) {
            $this->pdo->beginTransaction();
            try {
                $stmt = $this->pdo->prepare(
                    "UPDATE torneo_inscripciones
                        SET estado = 'CANCELADO'
                      WHERE id_torneo = :torneo AND id_usuario = :usuario"
                );
                $stmt->execute([':torneo' => (int) $idTorneo, ':usuario' => (int) $idUsuario]);

                if ($torneo['estado'] === 'LLENO') {
                    $stmt = $this->pdo->prepare(
                        "UPDATE torneos SET estado = 'ABIERTO' WHERE id_torneo = :torneo"
                    );
                    $stmt->execute([':torneo' => (int) $idTorneo]);
                }

                $this->pdo->commit();
            } catch (Throwable $e) {
                $this->pdo->rollBack();
                throw $e;
            }

            return [
                'accion' => 'cancelado',
                'torneo' => $this->obtenerPorId($idTorneo, $idUsuario),
            ];
        }

        if ($torneo['estado'] !== 'ABIERTO' || $torneo['inscritos_count'] >= $torneo['cupos']) {
            return 'lleno';
        }

        try {
            $stmt = $this->pdo->prepare('CALL sp_inscribir_torneo(?, ?, @p_mensaje)');
            $stmt->execute([(int) $idTorneo, (int) $idUsuario]);
            $stmt->closeCursor();
        } catch (PDOException $e) {
            if ($e->getCode() === '45000') {
                return 'lleno';
            }
            throw $e;
        }

        return [
            'accion' => 'inscrito',
            'torneo' => $this->obtenerPorId($idTorneo, $idUsuario),
        ];
    }

    public function eliminar($id) {
        $eliminado = $this->obtenerPorId($id);
        if (!$eliminado) {
            return null;
        }

        $stmt = $this->pdo->prepare('DELETE FROM torneos WHERE id_torneo = :id');
        $stmt->execute([':id' => (int) $id]);

        return $stmt->rowCount() > 0 ? $eliminado : null;
    }
}
