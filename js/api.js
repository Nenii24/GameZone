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

    const respuesta = await fetch(`${API_BASE}/${endpoint}`, config);

    let datos = null;
    try {
        datos = await respuesta.json();
    } catch (_) {
        datos = null;
    }

    if (!respuesta.ok) {
        const mensaje = datos?.error || `Error HTTP ${respuesta.status} al comunicarse con el servidor.`;
        throw new Error(mensaje);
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
    return peticion('torneos.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
}

export function actualizarTorneo(id, datos) {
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

/* ==================== CLIPS (VIDEOS) ==================== */

export function obtenerClips(categoria = '') {
    const query = categoria && categoria !== 'Todos'
        ? `?categoria=${encodeURIComponent(categoria)}`
        : '';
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
