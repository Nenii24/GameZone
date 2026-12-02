<?php

require_once __DIR__ . '/../backend/helpers.php';
require_once __DIR__ . '/db.php';

/**
 * Normaliza los tipos de un registro de juego devuelto por MySQL.
 */
function formatearJuego(array $juego): array
{
    $juego['id'] = (int) $juego['id'];
    $juego['precio'] = (float) $juego['precio'];
    return $juego;
}

/**
 * Convierte el nombre del juego en un slug único para la columna slug.
 */
function generarSlugJuego(PDO $pdo, string $nombre): string
{
    $slug = strtolower($nombre);
    $slug = strtr($slug, [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u',
        'ü' => 'u', 'ñ' => 'n',
    ]);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
    $slug = trim((string) $slug, '-');
    if ($slug === '') {
        $slug = 'juego';
    }

    $base = $slug;
    $intento = 1;
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM juegos WHERE slug = :slug');
    while (true) {
        $stmt->execute([':slug' => $slug]);
        if ((int) $stmt->fetchColumn() === 0) {
            return $slug;
        }
        $intento++;
        $slug = $base . '-' . $intento;
    }
}

/**
 * Valida los datos de entrada para crear o actualizar un juego.
 * Devuelve [datosLimpios, errores].
 */
function validarJuego(?array $entrada): array
{
    if (!is_array($entrada)) {
        return [null, ['El cuerpo de la petición debe ser un JSON válido.']];
    }

    $errores = [];

    $nombre = trim((string) ($entrada['nombre'] ?? ''));
    $genero = trim((string) ($entrada['genero'] ?? ''));
    $plataforma = trim((string) ($entrada['plataforma'] ?? ''));
    $precioRaw = $entrada['precio'] ?? 0;

    if (longitudTexto($nombre) < 2 || longitudTexto($nombre) > 80) {
        $errores[] = 'El nombre debe tener entre 2 y 80 caracteres.';
    }

    if (longitudTexto($genero) < 2 || longitudTexto($genero) > 50) {
        $errores[] = 'El género debe tener entre 2 y 50 caracteres.';
    }

    if (longitudTexto($plataforma) < 2 || longitudTexto($plataforma) > 50) {
        $errores[] = 'La plataforma debe tener entre 2 y 50 caracteres.';
    }

    if (!is_numeric($precioRaw) || (float) $precioRaw < 0 || (float) $precioRaw > 10000) {
        $errores[] = 'El precio debe ser un número entre 0 y 10000.';
    }

    if (!empty($errores)) {
        return [null, $errores];
    }

    return [[
        'nombre'     => $nombre,
        'genero'     => $genero,
        'plataforma' => $plataforma,
        'precio'     => round((float) $precioRaw, 2),
    ], []];
}

try {
    $pdo = conectar();
    $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    switch ($metodo) {
        case 'GET':
            // GET /api/juegos.php?id=1 -> obtener un juego por ID
            if (isset($_GET['id'])) {
                $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
                if ($id === false || $id <= 0) {
                    responder(['error' => 'El parámetro id debe ser un entero positivo.'], 400);
                }

                $stmt = $pdo->prepare(
                    'SELECT id_juego AS id, nombre, genero, plataforma, precio, creado_en FROM juegos WHERE id_juego = :id'
                );
                $stmt->execute([':id' => $id]);
                $juego = $stmt->fetch();

                if (!$juego) {
                    responder(['error' => 'Juego no encontrado.'], 404);
                }

                responder(formatearJuego($juego), 200);
            }

            // GET /api/juegos.php?buscar=texto -> filtrar por nombre o género
            $buscar = trim((string) ($_GET['buscar'] ?? ''));
            if ($buscar !== '') {
                $stmt = $pdo->prepare(
                    'SELECT id_juego AS id, nombre, genero, plataforma, precio, creado_en
                     FROM juegos
                     WHERE nombre LIKE :buscar_nombre OR genero LIKE :buscar_genero
                     ORDER BY id_juego'
                );
                $termino = '%' . $buscar . '%';
                $stmt->execute([
                    ':buscar_nombre' => $termino,
                    ':buscar_genero' => $termino,
                ]);
            } else {
                // GET /api/juegos.php -> listar todos los juegos
                $stmt = $pdo->query(
                    'SELECT id_juego AS id, nombre, genero, plataforma, precio, creado_en FROM juegos ORDER BY id_juego'
                );
            }

            $juegos = array_map('formatearJuego', $stmt->fetchAll());
            responder($juegos, 200);

        case 'POST':
            // POST /api/juegos.php -> crear un nuevo juego
            [$datos, $errores] = validarJuego(leerJsonEntrada());
            if (!empty($errores)) {
                responder(['error' => 'Datos inválidos.', 'detalles' => $errores], 422);
            }

            $slug = generarSlugJuego($pdo, $datos['nombre']);

            try {
                $stmt = $pdo->prepare(
                    'INSERT INTO juegos (nombre, slug, genero, plataforma, precio)
                     VALUES (:nombre, :slug, :genero, :plataforma, :precio)'
                );
                $stmt->execute([
                    ':nombre'     => $datos['nombre'],
                    ':slug'       => $slug,
                    ':genero'     => $datos['genero'],
                    ':plataforma' => $datos['plataforma'],
                    ':precio'     => $datos['precio'],
                ]);
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') {
                    responder(['error' => 'Ya existe un juego con ese nombre.'], 409);
                }
                throw $e;
            }

            $nuevoId = (int) $pdo->lastInsertId();
            $stmt = $pdo->prepare(
                'SELECT id_juego AS id, nombre, genero, plataforma, precio, creado_en FROM juegos WHERE id_juego = :id'
            );
            $stmt->execute([':id' => $nuevoId]);
            $creado = $stmt->fetch();

            responder(formatearJuego($creado), 201);

        case 'PUT':
            // PUT /api/juegos.php?id=1 -> actualizar un juego existente
            $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id <= 0) {
                responder(['error' => 'Debes indicar un id válido en la URL (?id=).'], 400);
            }

            // Verificamos existencia explícitamente porque rowCount() puede devolver 0 si no hubo cambios
            $stmtExiste = $pdo->prepare('SELECT id_juego FROM juegos WHERE id_juego = :id');
            $stmtExiste->execute([':id' => $id]);
            if (!$stmtExiste->fetch()) {
                responder(['error' => 'Juego no encontrado.'], 404);
            }

            [$datos, $errores] = validarJuego(leerJsonEntrada());
            if (!empty($errores)) {
                responder(['error' => 'Datos inválidos.', 'detalles' => $errores], 422);
            }

            $stmt = $pdo->prepare(
                'UPDATE juegos
                 SET nombre = :nombre, genero = :genero, plataforma = :plataforma, precio = :precio
                 WHERE id_juego = :id'
            );
            try {
                $stmt->execute([
                    ':nombre'     => $datos['nombre'],
                    ':genero'     => $datos['genero'],
                    ':plataforma' => $datos['plataforma'],
                    ':precio'     => $datos['precio'],
                    ':id'         => $id,
                ]);
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') {
                    responder(['error' => 'Ya existe un juego con ese nombre.'], 409);
                }
                throw $e;
            }

            $stmtActualizado = $pdo->prepare(
                'SELECT id_juego AS id, nombre, genero, plataforma, precio, creado_en FROM juegos WHERE id_juego = :id'
            );
            $stmtActualizado->execute([':id' => $id]);
            $actualizado = $stmtActualizado->fetch();

            responder(formatearJuego($actualizado), 200);

        case 'DELETE':
            // DELETE /api/juegos.php?id=1 -> eliminar un juego
            $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id <= 0) {
                responder(['error' => 'Debes indicar un id válido en la URL (?id=).'], 400);
            }

            try {
                $stmt = $pdo->prepare('DELETE FROM juegos WHERE id_juego = :id');
                $stmt->execute([':id' => $id]);
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') {
                    responder(['error' => 'No se puede eliminar el juego porque está referenciado por otros registros.'], 409);
                }
                throw $e;
            }

            if ($stmt->rowCount() === 0) {
                responder(['error' => 'Juego no encontrado.'], 404);
            }

            http_response_code(204);
            exit;

        default:
            responder(['error' => 'Método no permitido.'], 405);
    }
} catch (Throwable $e) {
    error_log($e->getMessage());
    responder(['error' => 'Error interno del servidor.'], 500);
}
