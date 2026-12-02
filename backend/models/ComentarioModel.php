<?php

require_once __DIR__ . '/../../api/db.php';

/*
 * Modelo de Comentarios (MVC - Capa de Datos)
 * Fuente de verdad: MySQL (tabla comentarios + JOIN con usuarios).
 * Cada comentario pertenece a una publicación y a un usuario registrado.
 */
class ComentarioModel {
    private $pdo;

    public function __construct() {
        $this->pdo = conectar();
    }

    private function sqlBase() {
        return "SELECT
                    c.id_comentario,
                    c.id_publicacion,
                    c.id_usuario,
                    c.contenido,
                    c.fecha_creacion,
                    u.gamertag   AS autor,
                    u.avatar_url AS autor_avatar
                FROM comentarios c
                INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
                WHERE c.activo = TRUE";
    }

    private function mapear($fila, $idUsuarioActual = null) {
        $autorId = (int) $fila['id_usuario'];

        return [
            'id'             => (int) $fila['id_comentario'],
            'id_publicacion' => (int) $fila['id_publicacion'],
            'contenido'      => $fila['contenido'],
            'autor'          => $fila['autor'] ?? '',
            'autor_id'       => $autorId,
            'autor_avatar'   => $fila['autor_avatar'] ?? '',
            'es_propio'      => $idUsuarioActual !== null && (int) $idUsuarioActual === $autorId,
            'fecha_creacion' => $fila['fecha_creacion'],
        ];
    }

    public function publicacionExiste($idPublicacion) {
        $stmt = $this->pdo->prepare(
            'SELECT 1 FROM publicaciones WHERE id_publicacion = :id AND activo = TRUE LIMIT 1'
        );
        $stmt->execute([':id' => (int) $idPublicacion]);
        return $stmt->fetchColumn() !== false;
    }

    public function obtenerPorPublicacion($idPublicacion, $idUsuarioActual = null) {
        $stmt = $this->pdo->prepare(
            $this->sqlBase() . '
             AND c.id_publicacion = :id
             ORDER BY c.fecha_creacion ASC, c.id_comentario ASC'
        );
        $stmt->execute([':id' => (int) $idPublicacion]);

        return array_map(function ($fila) use ($idUsuarioActual) {
            return $this->mapear($fila, $idUsuarioActual);
        }, $stmt->fetchAll());
    }

    public function obtenerPorId($id, $idUsuarioActual = null) {
        $stmt = $this->pdo->prepare($this->sqlBase() . ' AND c.id_comentario = :id LIMIT 1');
        $stmt->execute([':id' => (int) $id]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila, $idUsuarioActual) : null;
    }

    public function crear($idPublicacion, $idUsuario, $contenido) {
        if (!$this->publicacionExiste($idPublicacion)) {
            return null;
        }

        try {
            $stmt = $this->pdo->prepare(
                'INSERT INTO comentarios (id_publicacion, id_usuario, contenido)
                 VALUES (:id_publicacion, :id_usuario, :contenido)'
            );
            $stmt->execute([
                ':id_publicacion' => (int) $idPublicacion,
                ':id_usuario'     => (int) $idUsuario,
                ':contenido'      => $contenido,
            ]);
        } catch (PDOException $e) {
            if ($e->getCode() === '45000') {
                throw new RuntimeException('El comentario no cumple las reglas de la base de datos.');
            }
            throw $e;
        }

        return $this->obtenerPorId((int) $this->pdo->lastInsertId(), $idUsuario);
    }

    public function eliminar($id, $idUsuario, $esAdmin = false) {
        $comentario = $this->obtenerPorId($id, $idUsuario);
        if (!$comentario) {
            return null;
        }

        if (!$esAdmin && (int) $comentario['autor_id'] !== (int) $idUsuario) {
            throw new RuntimeException('Solo puedes eliminar tus propios comentarios.');
        }

        $stmt = $this->pdo->prepare('DELETE FROM comentarios WHERE id_comentario = :id');
        $stmt->execute([':id' => (int) $id]);

        return $stmt->rowCount() > 0 ? $comentario : null;
    }
}
