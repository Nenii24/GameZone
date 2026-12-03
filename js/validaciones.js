/*
 * Módulo de Validaciones Frontend (JavaScript)
 * Verifica los datos antes de enviarlos con fetch() a la API en PHP.
 * Nota: El backend PHP también vuelve a validar todo por seguridad.
 */

export const JUEGOS_PERMITIDOS = ['Fortnite', 'Valorant', 'Rocket League', 'Overwatch', 'League of Legends', 'Elden Ring'];

export function validarJuegoPermitido(juego) {
    if (!juego) return false;
    const limpio = juego.trim().toLowerCase();
    return JUEGOS_PERMITIDOS.some(j => j.toLowerCase() === limpio);
}

export function validarTorneo({ titulo, juego, fecha, cupos, plataforma }) {
    if (!titulo || titulo.trim().length < 3) {
        return 'El título del torneo debe tener al menos 3 caracteres.';
    }
    if (!validarJuegoPermitido(juego)) {
        return `Juego no permitido. Elige: ${JUEGOS_PERMITIDOS.join(', ')}.`;
    }
    if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha.trim())) {
        return 'Selecciona una fecha válida para el torneo.';
    }
    const numCupos = Number(cupos);
    if (!Number.isInteger(numCupos) || numCupos <= 0) {
        return 'Los cupos deben ser un número entero positivo.';
    }
    if (!plataforma || plataforma.trim() === '') {
        return 'Selecciona una plataforma para el torneo.';
    }
    return '';
}

export function validarClip({ titulo, descripcion, juego }, archivoVideo = null, requiereVideo = true) {
    if (!titulo || titulo.trim().length < 3) {
        return 'El título del clip debe tener al menos 3 caracteres.';
    }
    if (!descripcion || descripcion.trim().length < 5) {
        return 'La descripción debe tener al menos 5 caracteres.';
    }
    if (!validarJuegoPermitido(juego)) {
        return `Juego no permitido. Elige: ${JUEGOS_PERMITIDOS.join(', ')}.`;
    }

    if (requiereVideo && !archivoVideo) {
        return 'Selecciona un archivo de video (.mp4 o .webm) para subir.';
    }

    if (archivoVideo) {
        const tiposValidos = ['video/mp4', 'video/webm'];
        const nombreLower = archivoVideo.name.toLowerCase();
        const extValida = nombreLower.endsWith('.mp4') || nombreLower.endsWith('.webm');

        if (!tiposValidos.includes(archivoVideo.type) && !extValida) {
            return 'Solo se permiten archivos de video en formato .mp4 o .webm.';
        }

        const maxBytes = 15 * 1024 * 1024; // 15 MB
        if (archivoVideo.size > maxBytes) {
            return 'El video no puede pesar más de 15 MB.';
        }
    }

    return '';
}

// Determina automáticamente el tipo de publicación según el archivo seleccionado
export function clasificarArchivoLocal(archivo) {
    if (!archivo) {
        return { tipo: 'post', tieneImagen: false, etiqueta: 'Post (Solo texto)' };
    }
    const nombre = archivo.name.toLowerCase();
    if (archivo.type.startsWith('video/') || nombre.endsWith('.mp4') || nombre.endsWith('.webm')) {
        return { tipo: 'clip', tieneImagen: false, etiqueta: 'Clip (Video)' };
    }
    if (archivo.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/.test(nombre)) {
        return { tipo: 'post', tieneImagen: true, etiqueta: 'Post con imagen' };
    }
    return { tipo: 'invalido', tieneImagen: false, etiqueta: 'Archivo no soportado' };
}

export function validarPublicacion({ titulo, descripcion, juego }, archivo = null) {
    if (!titulo || titulo.trim().length < 3) {
        return 'El título debe tener al menos 3 caracteres.';
    }
    if (!descripcion || descripcion.trim().length < 5) {
        return 'El texto o descripción debe tener al menos 5 caracteres.';
    }
    if (!validarJuegoPermitido(juego)) {
        return `Juego no permitido. Elige: ${JUEGOS_PERMITIDOS.join(', ')}.`;
    }

    if (archivo) {
        const clasificacion = clasificarArchivoLocal(archivo);
        if (clasificacion.tipo === 'invalido') {
            return 'Formato no permitido. Sube una imagen (.jpg, .png, .webp) o un video (.mp4, .webm).';
        }
        if (clasificacion.tipo === 'clip' && archivo.size > 15 * 1024 * 1024) {
            return 'El video no puede pesar más de 15 MB.';
        }
        if (clasificacion.tipo === 'post' && clasificacion.tieneImagen && archivo.size > 5 * 1024 * 1024) {
            return 'La imagen no puede pesar más de 5 MB.';
        }
    }

    return '';
}

export function validarLogin(correo, password) {
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!correo || !regexCorreo.test(correo.trim())) {
        return 'Ingresa un correo electrónico válido.';
    }
    if (!password || password.length < 6) {
        return 'Ingresa tu contraseña (mínimo 6 caracteres).';
    }
    return '';
}

export function obtenerCampoErrorLogin(correo, password) {
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!correo || !regexCorreo.test(correo.trim())) return 'login-correo';
    if (!password || password.length < 6) return 'login-password';
    return '';
}

export function validarRegistro({ nombre, apellido, edad, gamertag, correo, password, plataforma }) {
    if (!nombre || nombre.trim().length < 2) {
        return 'El nombre debe tener al menos 2 caracteres.';
    }
    if (!apellido || apellido.trim().length < 2) {
        return 'El apellido debe tener al menos 2 caracteres.';
    }
    const numEdad = Number(edad);
    if (!Number.isInteger(numEdad) || numEdad < 13 || numEdad > 100) {
        return 'La edad debe estar entre 13 y 100 años.';
    }
    if (!gamertag || gamertag.trim().length < 3) {
        return 'El Gamertag debe tener al menos 3 caracteres.';
    }
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!correo || !regexCorreo.test(correo.trim())) {
        return 'Ingresa un correo electrónico válido.';
    }
    const regexPassword = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!password || !regexPassword.test(password)) {
        return 'La contraseña debe tener mínimo 8 caracteres, al menos un número y un carácter especial.';
    }
    if (!plataforma || plataforma.trim() === '') {
        return 'Selecciona tu plataforma principal.';
    }
    return '';
}

export function obtenerCampoErrorRegistro({ nombre, apellido, edad, gamertag, correo, password, plataforma }) {
    if (!nombre || nombre.trim().length < 2) return 'nombre';
    if (!apellido || apellido.trim().length < 2) return 'apellido';
    const numEdad = Number(edad);
    if (!Number.isInteger(numEdad) || numEdad < 13 || numEdad > 100) return 'edad';
    if (!gamertag || gamertag.trim().length < 3) return 'gamertag';
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!correo || !regexCorreo.test(correo.trim())) return 'correo';
    const regexPassword = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!password || !regexPassword.test(password)) return 'password';
    if (!plataforma || plataforma.trim() === '') return 'plataforma';
    return '';
}
