<?php

require_once __DIR__ . '/../../api/db.php';

/*
 * Modelo de Usuarios (MVC - Capa de Datos)
 * Fuente de verdad: MySQL (tabla usuarios).
 * Los archivos backend/data/*.json quedan solo como respaldo histórico.
 */
class UsuarioModel {
    private $pdo;

    public function __construct() {
        $this->pdo = conectar();
    }

    private function estadoTexto($estado) {
        $mapa = [
            'EN_LINEA'     => 'En línea',
            'EN_PARTIDA'   => 'En partida',
            'DESCONECTADO' => 'Desconectado',
        ];
        return $mapa[$estado] ?? $estado;
    }

    private function plataformaEnum($plataforma) {
        $mapa = [
            'pc'          => 'PC',
            'playstation' => 'PLAYSTATION',
            'xbox'        => 'XBOX',
            'switch'      => 'SWITCH',
            'movil'       => 'MOVIL',
        ];
        $clave = strtolower(trim((string) $plataforma));
        if (!isset($mapa[$clave])) {
            throw new RuntimeException('Plataforma no válida.');
        }
        return $mapa[$clave];
    }

    private function obtenerGenerosDe($idUsuario) {
        $stmt = $this->pdo->prepare(
            'SELECT g.nombre
               FROM usuario_generos ug
               INNER JOIN generos g ON g.id_genero = ug.id_genero
              WHERE ug.id_usuario = :id
              ORDER BY g.nombre'
        );
        $stmt->execute([':id' => $idUsuario]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    private function mapear($fila) {
        return [
            'id'            => (int) $fila['id_usuario'],
            'nombre'        => $fila['nombre'],
            'apellido'      => $fila['apellido'],
            'edad'          => (int) $fila['edad'],
            'nacionalidad'  => $fila['nacionalidad'],
            'sexo'          => strtolower($fila['sexo']),
            'gamertag'      => $fila['gamertag'],
            'correo'        => $fila['correo'],
            'password_hash' => $fila['password_hash'],
            'plataforma'    => strtolower($fila['plataforma']),
            'generos'       => $this->obtenerGenerosDe($fila['id_usuario']),
            'rol'           => strtolower($fila['rol']),
            'estado'        => $this->estadoTexto($fila['estado']),
            'juego_actual'  => $fila['juego_actual'],
            'avatar_url'    => $fila['avatar_url'] ?? '',
            'fecha_registro'=> $fila['fecha_registro'],
        ];
    }

    // Nunca exponemos el password_hash hacia el frontend
    public function limpiarCamposSensibles($usuario) {
        unset($usuario['password_hash']);
        return $usuario;
    }

    public function obtenerTodos() {
        $stmt = $this->pdo->query(
            'SELECT * FROM usuarios WHERE activo = TRUE ORDER BY id_usuario'
        );
        return array_map([$this, 'mapear'], $stmt->fetchAll());
    }

    public function obtenerTodosPublicos() {
        return array_map([$this, 'limpiarCamposSensibles'], $this->obtenerTodos());
    }

    public function obtenerPorCorreo($correo) {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM usuarios WHERE correo = LOWER(:correo) AND activo = TRUE LIMIT 1'
        );
        $stmt->execute([':correo' => trim((string) $correo)]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila) : null;
    }

    public function obtenerPorGamertag($gamertag) {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM usuarios WHERE gamertag = :gamertag AND activo = TRUE LIMIT 1'
        );
        $stmt->execute([':gamertag' => trim((string) $gamertag)]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila) : null;
    }

    public function obtenerPorId($id) {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM usuarios WHERE id_usuario = :id AND activo = TRUE LIMIT 1'
        );
        $stmt->execute([':id' => (int) $id]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila) : null;
    }

    public function actualizarPerfil($id, $datos) {
        $campos = [];
        $parametros = [':id' => (int) $id];

        if (isset($datos['gamertag'])) {
            $campos[] = 'gamertag = :gamertag';
            $parametros[':gamertag'] = $datos['gamertag'];
        }
        if (isset($datos['plataforma'])) {
            $campos[] = 'plataforma = :plataforma';
            $parametros[':plataforma'] = $this->plataformaEnum($datos['plataforma']);
        }
        if (isset($datos['juego_actual'])) {
            $campos[] = 'juego_actual = :juego_actual';
            $parametros[':juego_actual'] = $datos['juego_actual'];
        }
        if (!empty($datos['avatar_url'])) {
            $campos[] = 'avatar_url = :avatar_url';
            $parametros[':avatar_url'] = $datos['avatar_url'];
        }
        if (!empty($datos['password_hash'])) {
            $campos[] = 'password_hash = :password_hash';
            $parametros[':password_hash'] = $datos['password_hash'];
        }

        if (empty($campos)) {
            return $this->limpiarCamposSensibles($this->obtenerPorId($id) ?? []);
        }

        $sql = 'UPDATE usuarios SET ' . implode(', ', $campos) . ' WHERE id_usuario = :id';

        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($parametros);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                return false; // gamertag duplicado u otra restricción
            }
            throw $e;
        }

        $actualizado = $this->obtenerPorId($id);
        return $actualizado ? $this->limpiarCamposSensibles($actualizado) : null;
    }

    public function crear($datos) {
        $hash = password_hash($datos['password'], PASSWORD_DEFAULT);

        try {
            $stmt = $this->pdo->prepare(
                'CALL sp_registrar_usuario(?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id, @p_mensaje)'
            );
            $stmt->execute([
                $datos['nombre'],
                $datos['apellido'],
                (int) $datos['edad'],
                $datos['nacionalidad'] ?? 'México',
                $datos['sexo'] ?? 'otro',
                $datos['gamertag'],
                $datos['correo'],
                $hash,
                $datos['plataforma'],
            ]);
            $stmt->closeCursor();

            $salida = $this->pdo->query('SELECT @p_id AS id, @p_mensaje AS mensaje')->fetch();
            $idUsuario = (int) ($salida['id'] ?? 0);

            if ($idUsuario <= 0) {
                return null;
            }

            $stmtGenero = $this->pdo->prepare(
                'INSERT IGNORE INTO usuario_generos (id_usuario, id_genero)
                 SELECT :id, id_genero FROM generos WHERE nombre = :nombre'
            );
            $aliasGeneros = [
                'battle-royale'  => 'battle royale',
                'deportes-motor' => 'deportes',
            ];
            foreach (($datos['generos'] ?? []) as $genero) {
                $clave = strtolower(trim((string) $genero));
                $nombreGenero = $aliasGeneros[$clave] ?? $clave;
                $stmtGenero->execute([
                    ':id'     => $idUsuario,
                    ':nombre' => $nombreGenero,
                ]);
            }
        } catch (PDOException $e) {
            // 45000 = SIGNAL del procedimiento (correo/gamertag duplicado, etc.)
            if ($e->getCode() === '45000' || $e->getCode() === '23000') {
                return null;
            }
            throw $e;
        }

        $nuevo = $this->obtenerPorId($idUsuario);
        return $nuevo ? $this->limpiarCamposSensibles($nuevo) : null;
    }

    public function actualizarRol($id, $rol) {
        $rolEnum = strtoupper(trim((string) $rol));
        if (!in_array($rolEnum, ['ADMIN', 'USUARIO'], true)) {
            return null;
        }

        $stmt = $this->pdo->prepare(
            'UPDATE usuarios SET rol = :rol WHERE id_usuario = :id'
        );
        $stmt->execute([':rol' => $rolEnum, ':id' => (int) $id]);

        $actualizado = $this->obtenerPorId($id);
        return $actualizado ? $this->limpiarCamposSensibles($actualizado) : null;
    }

    public function eliminar($id) {
        $idUsuario = (int) $id;

        $stmtUsuario = $this->pdo->prepare(
            'SELECT avatar_url FROM usuarios WHERE id_usuario = :id LIMIT 1'
        );
        $stmtUsuario->execute([':id' => $idUsuario]);
        $filaUsuario = $stmtUsuario->fetch();
        if (!$filaUsuario) {
            return false;
        }

        $stmtMedia = $this->pdo->prepare(
            'SELECT video_url, imagen_url FROM publicaciones WHERE id_usuario = :id'
        );
        $stmtMedia->execute([':id' => $idUsuario]);
        $publicacionesUsuario = $stmtMedia->fetchAll();

        $stmtLikes = $this->pdo->prepare(
            'SELECT DISTINCT l.id_publicacion
               FROM publicacion_likes l
              INNER JOIN publicaciones p ON p.id_publicacion = l.id_publicacion
              WHERE l.id_usuario = :id1
                AND (p.id_usuario IS NULL OR p.id_usuario <> :id2)'
        );
        $stmtLikes->execute([':id1' => $idUsuario, ':id2' => $idUsuario]);
        $postsConLike = array_map('intval', $stmtLikes->fetchAll(PDO::FETCH_COLUMN));

        $stmtTorneos = $this->pdo->prepare(
            "SELECT DISTINCT id_torneo
               FROM torneo_inscripciones
              WHERE id_usuario = :id
                AND estado = 'INSCRITO'"
        );
        $stmtTorneos->execute([':id' => $idUsuario]);
        $torneosInscritos = array_map('intval', $stmtTorneos->fetchAll(PDO::FETCH_COLUMN));

        $this->pdo->beginTransaction();
        try {
            $stmtDelPubs = $this->pdo->prepare(
                'DELETE FROM publicaciones WHERE id_usuario = :id'
            );
            $stmtDelPubs->execute([':id' => $idUsuario]);

            $stmtDelUser = $this->pdo->prepare(
                'DELETE FROM usuarios WHERE id_usuario = :id'
            );
            $stmtDelUser->execute([':id' => $idUsuario]);
            $eliminado = $stmtDelUser->rowCount() > 0;

            if (!empty($postsConLike)) {
                $stmtRecalc = $this->pdo->prepare(
                    'UPDATE publicaciones
                        SET likes_count = (
                            SELECT COUNT(*) FROM publicacion_likes WHERE id_publicacion = :id1
                        )
                      WHERE id_publicacion = :id2'
                );
                foreach ($postsConLike as $idPub) {
                    $stmtRecalc->execute([':id1' => $idPub, ':id2' => $idPub]);
                }
            }

            if (!empty($torneosInscritos)) {
                $stmtReabrir = $this->pdo->prepare(
                    "UPDATE torneos
                        SET estado = 'ABIERTO'
                      WHERE id_torneo = :id1
                        AND estado = 'LLENO'
                        AND (
                            SELECT COUNT(*)
                              FROM torneo_inscripciones
                             WHERE id_torneo = :id2 AND estado = 'INSCRITO'
                        ) < cupos"
                );
                foreach ($torneosInscritos as $idTorneo) {
                    $stmtReabrir->execute([':id1' => $idTorneo, ':id2' => $idTorneo]);
                }
            }

            $this->pdo->commit();
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }

        if ($eliminado) {
            $raiz = __DIR__ . '/../../';
            $avatar = $filaUsuario['avatar_url'] ?? '';
            if ($avatar !== '' && strpos($avatar, 'uploads/avatares/') === 0) {
                $rutaAvatar = $raiz . $avatar;
                if (is_file($rutaAvatar)) {
                    @unlink($rutaAvatar);
                }
            }

            foreach ($publicacionesUsuario as $pub) {
                $video = $pub['video_url'] ?? '';
                if ($video !== '' && strpos($video, 'uploads/videos/') === 0) {
                    $rutaVideo = $raiz . $video;
                    if (is_file($rutaVideo)) {
                        @unlink($rutaVideo);
                    }
                }
                $imagen = $pub['imagen_url'] ?? '';
                if ($imagen !== '' && strpos($imagen, 'uploads/imagenes/') === 0) {
                    $rutaImagen = $raiz . $imagen;
                    if (is_file($rutaImagen)) {
                        @unlink($rutaImagen);
                    }
                }
            }
        }

        return $eliminado;
    }
}
