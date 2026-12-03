/*
 * Módulo de comunicación con la API PHP (Frontend -> Backend)
 * Centraliza todas las llamadas fetch() para no repetir URLs ni manejo de errores.
 */

// Detectamos automáticamente si estamos en index.html o dentro de /pages/
export const esSubpagina = window.location.pathname.includes('/pages/');
export const BASE_RUTA = esSubpagina ? '../' : '';
const API_BASE = `${BASE_RUTA}api`;

// Función genérica para realizar peticiones HTTP y devolver el JSON o lanzar un error claro
async function peticion(endpoint, opciones = {}) {
    const config = {
        credentials: 'same-origin', // Envía la cookie de sesión PHP automáticamente
        ...opciones
    };

    let respuesta;
    try {
        respuesta = await fetch(`${API_BASE}/${endpoint}`, config);
    } catch (_) {
        throw new Error('No se pudo conectar con el servidor. Verifica tu conexión a internet o que el servidor esté activo.');
    }

    let datos = null;
    try {
        datos = await respuesta.json();
    } catch (_) {
        datos = null;
    }

    if (!respuesta.ok) {
        const mensaje = datos?.error || 'Ocurrió un problema al procesar la solicitud en el servidor. Intenta nuevamente.';
        throw new Error(mensaje);
    }

    if (datos === null) {
        throw new Error('La respuesta del servidor no tuvo un formato JSON válido.');
    }

    return datos;
}

/* ==================== TORNEOS ==================== */

export function obtenerTorneos() {
    return peticion('torneos.php');
}

export function obtenerTorneoPorId(id) {
    return peticion(`torneos.php?id=${encodeURIComponent(id)}`);
}

export function crearTorneo(datos) {
    if (datos instanceof FormData) {
        return peticion('torneos.php', {
            method: 'POST',
            body: datos
        });
    }
    return peticion('torneos.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
}

export function actualizarTorneo(id, datos) {
    if (datos instanceof FormData) {
        datos.append('_method', 'PUT');
        return peticion(`torneos.php?id=${encodeURIComponent(id)}`, {
            method: 'POST',
            body: datos
        });
    }
    return peticion(`torneos.php?id=${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
}

export function eliminarTorneo(id) {
    return peticion(`torneos.php?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
    });
}

export function alternarInscripcionTorneo(id) {
    return peticion(`torneos.php?id=${encodeURIComponent(id)}`, {
        method: 'PATCH'
    });
}

/* ==================== CLIPS Y PUBLICACIONES ==================== */

export function obtenerClips(filtros = '') {
    const params = new URLSearchParams();
    if (typeof filtros === 'string') {
        if (filtros && filtros !== 'Todos') params.set('categoria', filtros);
    } else if (filtros && typeof filtros === 'object') {
        if (filtros.categoria && filtros.categoria !== 'Todos') params.set('categoria', filtros.categoria);
        if (filtros.tipo) params.set('tipo', filtros.tipo);
        if (filtros.con_imagen !== undefined && filtros.con_imagen !== '') {
            params.set('con_imagen', String(filtros.con_imagen));
        }
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return peticion(`clips.php${query}`);
}

export function obtenerClipPorId(id) {
    return peticion(`clips.php?id=${encodeURIComponent(id)}`);
}

// Para subir un archivo de video real enviamos FormData (sin Content-Type manual)
export function subirClip(formData) {
    return peticion('clips.php', {
        method: 'POST',
        body: formData
    });
}

export function actualizarClip(id, datos) {
    return peticion(`clips.php?id=${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
}

export function darLikeClip(id) {
    return peticion(`clips.php?id=${encodeURIComponent(id)}`, {
        method: 'PATCH'
    });
}

export function eliminarClip(id) {
    return peticion(`clips.php?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
    });
}

/* ==================== COMENTARIOS ==================== */

export function obtenerComentarios(idPublicacion) {
    return peticion(`comentarios.php?id_publicacion=${encodeURIComponent(idPublicacion)}`);
}

export function crearComentario(idPublicacion, contenido) {
    return peticion('comentarios.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_publicacion: idPublicacion, contenido })
    });
}

export function eliminarComentario(id) {
    return peticion(`comentarios.php?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
    });
}

/* ==================== AUTENTICACIÓN ==================== */

export function obtenerSesion() {
    return peticion('auth.php');
}

export function iniciarSesion(correo, password) {
    return peticion('auth.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'login', correo, password })
    });
}

export function registrarUsuario(datos) {
    return peticion('auth.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'registro', ...datos })
    });
}

export function cerrarSesion() {
    return peticion('auth.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'logout' })
    });
}

export function actualizarPerfil(formData) {
    formData.append('accion', 'actualizar_perfil');
    return peticion('auth.php', {
        method: 'POST',
        body: formData
    });
}

export function eliminarMiCuenta(password) {
    return peticion('auth.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'eliminar_cuenta', password })
    });
}

/* ==================== USUARIOS / AMIGOS ==================== */

export function obtenerUsuarios(modoAdmin = false) {
    const query = modoAdmin ? '?modo=admin' : '';
    return peticion(`usuarios.php${query}`);
}

export function cambiarRolUsuario(id, rol) {
    return peticion(`usuarios.php?id=${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol })
    });
}

export function eliminarUsuario(id) {
    return peticion(`usuarios.php?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
    });
}
