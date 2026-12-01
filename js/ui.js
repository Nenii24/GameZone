/*
 * Módulo de Interfaz Compartida (UI)
 * Maneja menú hamburguesa, tema claro/oscuro, alertas SweetAlert2,
 * escape de HTML (seguridad XSS), favoritos y estado de sesión en el header.
 */
import { BASE_RUTA, obtenerSesion, cerrarSesion } from './api.js';

const CLAVE_TEMA = 'ultihub_tema';
const CLAVE_FAVORITOS = 'ultihub_favoritos';
const CLAVE_AMIGOS = 'ultihub_amigos';

let usuarioActual = null;

export function obtenerUsuarioActual() {
    return usuarioActual;
}

// Verifica si hay sesión iniciada antes de permitir acciones (inscribirse, subir clips, likes, favoritos, amigos)
export function requerirSesionUI(accion = 'realizar esta acción') {
    if (usuarioActual) return true;

    mostrarAlerta({
        title: 'Inicia sesión para continuar',
        text: `Debes iniciar sesión o registrarte para poder ${accion}.`,
        showCancelButton: true,
        confirmButtonText: 'Iniciar sesión',
        cancelButtonText: 'Cancelar'
    }).then((res) => {
        if (res.isConfirmed) {
            window.location.href = `${BASE_RUTA}pages/login.html`;
        }
    });

    return false;
}

// Evita inyección de HTML (XSS) al pintar textos recibidos desde la API
export function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = String(texto ?? '');
    return div.innerHTML;
}

// Genera los iconos SVG reales de assets/icons/ según la plataforma (PC, Xbox, PlayStation, Nintendo, Consolas, Crossplay)
export function renderizarIconosPlataforma(plataforma = '', mostrarTexto = true) {
    const plat = String(plataforma || '').toLowerCase();
    const iconos = [];

    if (plat.includes('pc') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/pc.svg" alt="PC" title="PC" width="16" height="16">`);
    }
    if (plat.includes('xbox') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/xbox.svg" alt="Xbox" title="Xbox" width="16" height="16">`);
    }
    if (plat.includes('playstation') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/play.svg" alt="PlayStation" title="PlayStation" width="16" height="16">`);
    }
    if (plat.includes('nintendo') || plat.includes('switch') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/nintendo.svg" alt="Nintendo Switch" title="Nintendo Switch" width="16" height="16">`);
    }

    if (iconos.length === 0) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/pc.svg" alt="PC" title="PC" width="16" height="16">`);
    }

    const textoHtml = mostrarTexto ? `<span>${escaparHtml(plataforma)}</span>` : '';
    return `<span class="plataforma-con-iconos">${iconos.join('')}${textoHtml}</span>`;
}

// Renderiza el avatar circular del usuario o su inicial si no tiene foto de perfil
export function renderizarAvatarUsuario(avatarUrl = '', nombre = 'U', clase = 'amigo-avatar') {
    if (avatarUrl) {
        return `<img class="${escaparHtml(clase)}" src="${escaparHtml(`${BASE_RUTA}${avatarUrl}`)}" alt="${escaparHtml(nombre)}" loading="lazy">`;
    }
    const inicial = String(nombre || 'U').trim().charAt(0).toUpperCase();
    return `<span class="${escaparHtml(clase)} amigo-avatar--inicial">${escaparHtml(inicial)}</span>`;
}

// Convierte fechas YYYY-MM-DD a formato legible en español
export function formatearFecha(fecha) {
    if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        const [anio, mes, dia] = fecha.split('-').map(Number);
        const fechaObj = new Date(anio, mes - 1, dia);
        return fechaObj.toLocaleDateString('es-MX', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    }
    return String(fecha ?? '');
}

// Wrapper de SweetAlert2 que mantiene el diseño visual de UltiHub
export function mostrarAlerta(opciones) {
    if (typeof Swal !== 'undefined') {
        return Swal.fire({
            buttonsStyling: false,
            customClass: {
                popup: 'ultihub-alerta',
                title: 'ultihub-alerta__titulo',
                htmlContainer: 'ultihub-alerta__texto',
                actions: 'ultihub-alerta__acciones',
                confirmButton: 'ultihub-alerta__btn-confirmar',
                cancelButton: 'ultihub-alerta__btn-cancelar'
            },
            ...opciones
        });
    }
    alert(opciones.text || opciones.title || 'Aviso');
    return Promise.resolve({ isConfirmed: true });
}

/* ==================== MENÚ HAMBURGUESA ==================== */

export function inicializarMenuHamburguesa() {
    const btnHamburguesa = document.getElementById('btn-hamburguesa');
    const barraLateral = document.querySelector('.barra-lateral');

    if (!btnHamburguesa || !barraLateral) return;

    const alternarMenu = () => {
        barraLateral.classList.toggle('menu-abierto');
        btnHamburguesa.classList.toggle('activo');
        document.body.classList.toggle('menu-expandido');
    };

    btnHamburguesa.addEventListener('click', alternarMenu);

    const enlacesMenu = barraLateral.querySelectorAll('a');
    enlacesMenu.forEach(enlace => {
        enlace.addEventListener('click', () => {
            if (window.innerWidth < 768 && barraLateral.classList.contains('menu-abierto')) {
                alternarMenu();
            }
        });
    });
}

/* ==================== MODO CLARO / OSCURO ==================== */

export function inicializarTema() {
    const botonesTema = document.querySelectorAll('.btn-tema');

    const actualizarBotonesTema = (esOscuro) => {
        botonesTema.forEach(btn => {
            const icono = btn.querySelector('.btn-tema__icono');
            const texto = btn.querySelector('.btn-tema__texto');

            if (esOscuro) {
                if (icono) icono.textContent = '☀️';
                if (texto) texto.textContent = 'Modo Claro';
                btn.setAttribute('title', 'Cambiar a modo claro');
                btn.setAttribute('aria-label', 'Cambiar a modo claro');
            } else {
                if (icono) icono.textContent = '🌙';
                if (texto) texto.textContent = 'Modo Oscuro';
                btn.setAttribute('title', 'Cambiar a modo oscuro');
                btn.setAttribute('aria-label', 'Cambiar a modo oscuro');
            }
        });
    };

    const temaGuardado = localStorage.getItem(CLAVE_TEMA);
    if (temaGuardado) {
        try {
            const configTema = JSON.parse(temaGuardado);
            document.body.classList.toggle('modo-oscuro', Boolean(configTema.modoOscuro));
        } catch (error) {
            console.warn('No se pudo leer el tema guardado:', error);
        }
    }

    actualizarBotonesTema(document.body.classList.contains('modo-oscuro'));

    botonesTema.forEach(btn => {
        btn.addEventListener('click', () => {
            document.body.classList.toggle('modo-oscuro');
            const esOscuro = document.body.classList.contains('modo-oscuro');
            localStorage.setItem(CLAVE_TEMA, JSON.stringify({ modoOscuro: esOscuro }));
            actualizarBotonesTema(esOscuro);
        });
    });
}

/* ==================== SESIÓN EN HEADER ==================== */

export async function actualizarBarraSesion() {
    const contenedorEscritorio = document.getElementById('acciones-sesion');
    const contenedorMovil = document.getElementById('acciones-sesion-movil');

    try {
        const res = await obtenerSesion();
        const usuario = res?.autenticado ? res.usuario : null;
        usuarioActual = usuario;

        if (usuario && (contenedorEscritorio || contenedorMovil)) {
            const enlaceAdmin = usuario.rol === 'admin'
                ? `<a href="${BASE_RUTA}pages/admin.html" class="inicio__btn btn-admin-link">Panel Admin</a>`
                : '';

            if (contenedorEscritorio) {
                const inicialUsuario = (usuario.gamertag || 'U').trim().charAt(0).toUpperCase();
                const avatarHtml = usuario.avatar_url
                    ? `<img class="header-usuario__avatar" src="${escaparHtml(`${BASE_RUTA}${usuario.avatar_url}`)}" alt="Avatar">`
                    : `<span class="header-usuario__avatar amigo-avatar--inicial">${escaparHtml(inicialUsuario)}</span>`;
                contenedorEscritorio.innerHTML = `
                    <a href="${BASE_RUTA}pages/ajustes.html" class="header-usuario" title="Ir a Ajustes / Editar perfil">
                        ${avatarHtml}
                        <span>${escaparHtml(usuario.gamertag)}</span>
                    </a>
                    ${enlaceAdmin}
                    <button type="button" class="inicio__btn btn-cerrar-sesion" id="btn-logout-desktop">Salir</button>
                `;
            }

            if (contenedorMovil) {
                contenedorMovil.innerHTML = usuario.rol === 'admin'
                    ? `<a href="${BASE_RUTA}pages/admin.html" class="header__login">Admin</a>`
                    : `<button type="button" class="header__login" id="btn-logout-movil">Salir</button>`;
            }

            const manejarLogout = async () => {
                try {
                    await cerrarSesion();
                    window.location.href = `${BASE_RUTA}index.html`;
                } catch (err) {
                    mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Aceptar' });
                }
            };

            document.getElementById('btn-logout-desktop')?.addEventListener('click', manejarLogout);
            document.getElementById('btn-logout-movil')?.addEventListener('click', manejarLogout);
        }

        return usuario;
    } catch (_) {
        return null;
    }
}

/* ==================== FAVORITOS Y AMIGOS EN LOCALSTORAGE ==================== */

export function obtenerFavoritos() {
    try {
        const datos = localStorage.getItem(CLAVE_FAVORITOS);
        return datos ? JSON.parse(datos) : [];
    } catch (_) {
        return [];
    }
}

export function guardarFavoritos(favoritos) {
    localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
}

export function obtenerAmigosGuardados() {
    try {
        const datos = localStorage.getItem(CLAVE_AMIGOS);
        return datos ? JSON.parse(datos) : [2, 3];
    } catch (_) {
        return [2, 3];
    }
}

export function guardarAmigosGuardados(amigos) {
    localStorage.setItem(CLAVE_AMIGOS, JSON.stringify(amigos));
}

/* ==================== REPRODUCCIÓN ÚNICA DE VIDEO ==================== */

// Evita que se reproduzcan dos videos al mismo tiempo usando fase de captura en document
export function inicializarReproduccionUnica() {
    document.addEventListener('play', (e) => {
        if (e.target && e.target.tagName === 'VIDEO') {
            document.querySelectorAll('video').forEach(video => {
                if (video !== e.target && !video.paused) {
                    video.pause();
                }
            });
        }
    }, true);
}

// Inicializa todos los componentes comunes en cualquier página del sitio
export function inicializarUIComun() {
    inicializarMenuHamburguesa();
    inicializarTema();
    inicializarReproduccionUnica();
    return actualizarBarraSesion();
}
