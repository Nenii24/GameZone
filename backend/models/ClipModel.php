<?php

require_once __DIR__ . '/../../api/db.php';

/*
 * Modelo de Clips y Publicaciones (MVC - Capa de Datos)
 * Fuente de verdad: MySQL (tablas publicaciones, juegos, categorias, publicacion_likes).
 * Los archivos backend/data/*.json quedan solo como respaldo histórico.
 */
class ClipModel {
    private $pdo;

    public function __construct() {
        $this->pdo = conectar();
    }

    private function sqlBase() {
        return "SELECT
                    p.id_publicacion,
                    p.id_usuario,
                    p.titulo,
                    p.descripcion,
                    p.tipo,
                    p.video_url,
                    p.imagen_url,
                    p.vistas,
                    p.likes_count,
                    p.fecha_creacion,
                    j.nombre AS juego,
                    c.nombre AS categoria,
                    u.gamertag AS autor,
                    (SELECT GROUP_CONCAT(l.id_usuario)
                       FROM publicacion_likes l
                      WHERE l.id_publicacion = p.id_publicacion) AS likes_usuarios,
                    (SELECT COUNT(*)
                       FROM comentarios c
                      WHERE c.id_publicacion = p.id_publicacion
                        AND c.activo = TRUE) AS comentarios_count
                FROM publicaciones p
                INNER JOIN juegos j     ON j.id_juego = p.id_juego
                INNER JOIN categorias c ON c.id_categoria = p.id_categoria
                LEFT JOIN usuarios u    ON u.id_usuario = p.id_usuario
                WHERE p.activo = TRUE";
    }

    private function mapear($fila, $idUsuarioActual = null) {
        $likesUsuarios = [];
        if (!empty($fila['likes_usuarios'])) {
            $likesUsuarios = array_values(array_map('intval', explode(',', $fila['likes_usuarios'])));
        }

        $autorId = $fila['id_usuario'] !== null ? (int) $fila['id_usuario'] : null;

        return [
            'id'              => (int) $fila['id_publicacion'],
            'titulo'          => $fila['titulo'],
            'descripcion'     => $fila['descripcion'],
            'juego'           => $fila['juego'],
            'categoria'       => $fila['categoria'],
            'tipo'            => strtolower($fila['tipo']),
            'tiene_imagen'    => !empty($fila['imagen_url']),
            'autor'           => $fila['autor'] ?? '',
            'autor_id'        => $autorId,
            'video_url'       => $fila['video_url'] ?? '',
            'imagen_url'      => $fila['imagen_url'] ?? '',
            'vistas'          => (int) $fila['vistas'],
            'likes'           => (int) $fila['likes_count'],
            'likes_usuarios'  => $likesUsuarios,
            'comentarios_count' => (int) $fila['comentarios_count'],
            'usuario_dio_like'=> $idUsuarioActual !== null
                && in_array((int) $idUsuarioActual, $likesUsuarios, true),
            'fecha_creacion'  => substr($fila['fecha_creacion'], 0, 10),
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

    private function idCategoriaPorNombre($nombre) {
        $stmt = $this->pdo->prepare(
            'SELECT id_categoria FROM categorias WHERE LOWER(nombre) = LOWER(:nombre) LIMIT 1'
        );
        $stmt->execute([':nombre' => trim((string) $nombre)]);
        $id = $stmt->fetchColumn();
        if ($id !== false) {
            return (int) $id;
        }

        $respaldo = $this->pdo->query(
            "SELECT id_categoria FROM categorias WHERE nombre = 'Comunidad' LIMIT 1"
        )->fetchColumn();

        return $respaldo !== false ? (int) $respaldo : 4;
    }

    public function obtenerTodos($categoria = '', $tipo = '', $conImagen = '', $idUsuarioActual = null) {
        $sql = $this->sqlBase();
        $parametros = [];

        if ($categoria !== '' && strtolower($categoria) !== 'todos') {
            $sql .= ' AND LOWER(c.nombre) = LOWER(:categoria)';
            $parametros[':categoria'] = $categoria;
        }

        if ($tipo !== '' && in_array(strtolower($tipo), ['clip', 'post'], true)) {
            $sql .= ' AND p.tipo = :tipo';
            $parametros[':tipo'] = strtoupper($tipo);
        }

        if ($conImagen === '1' || $conImagen === 'true') {
            $sql .= " AND p.imagen_url IS NOT NULL AND p.imagen_url <> ''";
        } elseif ($conImagen === '0' || $conImagen === 'false') {
            $sql .= " AND (p.imagen_url IS NULL OR p.imagen_url = '')";
        }

        $sql .= ' ORDER BY p.id_publicacion DESC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($parametros);

        return array_map(function ($fila) use ($idUsuarioActual) {
            return $this->mapear($fila, $idUsuarioActual);
        }, $stmt->fetchAll());
    }

    public function obtenerPorId($id, $idUsuarioActual = null) {
        $stmt = $this->pdo->prepare($this->sqlBase() . ' AND p.id_publicacion = :id LIMIT 1');
        $stmt->execute([':id' => (int) $id]);
        $fila = $stmt->fetch();
        return $fila ? $this->mapear($fila, $idUsuarioActual) : null;
    }

    public function crear($datos) {
        $idJuego = $this->idJuegoPorNombre($datos['juego'] ?? '');
        if ($idJuego === null) {
            throw new RuntimeException('Juego no permitido.');
        }

        $idCategoria = $this->idCategoriaPorNombre(
            $datos['categoria'] ?? (($datos['tipo'] ?? 'post') === 'clip' ? 'Clips' : 'Comunidad')
        );

        $videoUrl = trim((string) ($datos['video_url'] ?? ''));
        $imagenUrl = trim((string) ($datos['imagen_url'] ?? ''));
        $tipo = $videoUrl !== '' ? 'CLIP' : 'POST';

        $stmt = $this->pdo->prepare(
            'INSERT INTO publicaciones
                (id_usuario, id_juego, id_categoria, titulo, descripcion, tipo,
                 video_url, imagen_url, vistas, likes_count)
             VALUES
                (:id_usuario, :id_juego, :id_categoria, :titulo, :descripcion, :tipo,
                 :video_url, :imagen_url, 1, 0)'
        );

        $stmt->execute([
            ':id_usuario'   => $datos['autor_id'] ?? null,
            ':id_juego'     => $idJuego,
            ':id_categoria' => $idCategoria,
            ':titulo'       => $datos['titulo'],
            ':descripcion'  => $datos['descripcion'],
            ':tipo'         => $tipo,
            ':video_url'    => $videoUrl !== '' ? $videoUrl : null,
            ':imagen_url'   => $imagenUrl !== '' ? $imagenUrl : null,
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

        $idCategoria = $this->idCategoriaPorNombre($datos['categoria'] ?? $actual['categoria']);

        $videoUrl = trim((string) ($datos['video_url'] ?? ''));
        $imagenUrl = trim((string) ($datos['imagen_url'] ?? ''));

        $tipo = $actual['tipo'] === 'clip' ? 'CLIP' : 'POST';
        $videoFinal = $actual['video_url'] !== '' ? $actual['video_url'] : null;
        $imagenFinal = $actual['imagen_url'] !== '' ? $actual['imagen_url'] : null;

        if ($videoUrl !== '') {
            $tipo = 'CLIP';
            $videoFinal = $videoUrl;
            $imagenFinal = null;
        } elseif ($imagenUrl !== '') {
            $tipo = 'POST';
            $imagenFinal = $imagenUrl;
            $videoFinal = null;
        }

        $stmt = $this->pdo->prepare(
            'UPDATE publicaciones
                SET titulo = :titulo,
                    descripcion = :descripcion,
                    id_juego = :id_juego,
                    id_categoria = :id_categoria,
                    tipo = :tipo,
                    video_url = :video_url,
                    imagen_url = :imagen_url
              WHERE id_publicacion = :id'
        );

        $stmt->execute([
            ':titulo'       => $datos['titulo'],
            ':descripcion'  => $datos['descripcion'],
            ':id_juego'     => $idJuego,
            ':id_categoria' => $idCategoria,
            ':tipo'         => $tipo,
            ':video_url'    => $videoFinal,
            ':imagen_url'   => $imagenFinal,
            ':id'           => (int) $id,
        ]);

        return $this->obtenerPorId($id);
    }

    // Alterna 1 like por usuario usando el procedimiento transaccional sp_dar_like
    public function darLike($id, $idUsuario) {
        if (!$this->obtenerPorId($id)) {
            return null;
        }

        try {
            $stmt = $this->pdo->prepare('CALL sp_dar_like(?, ?, @p_accion)');
            $stmt->execute([(int) $id, (int) $idUsuario]);
            $stmt->closeCursor();
        } catch (PDOException $e) {
            if ($e->getCode() === '45000') {
                return null;
            }
            throw $e;
        }

        return $this->obtenerPorId($id, $idUsuario);
    }

    public function eliminar($id) {
        $eliminado = $this->obtenerPorId($id);
        if (!$eliminado) {
            return null;
        }

        $stmt = $this->pdo->prepare('DELETE FROM publicaciones WHERE id_publicacion = :id');
        $stmt->execute([':id' => (int) $id]);

        return $stmt->rowCount() > 0 ? $eliminado : null;
    }
}
