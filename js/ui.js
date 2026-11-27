/*
 * Módulo de Interfaz Compartida (UI)
 * Maneja menú hamburguesa, tema claro/oscuro, alertas SweetAlert2,
 * escape de HTML (seguridad XSS), favoritos y estado de sesión en el header.
 */
import { BASE_RUTA, obtenerSesion, cerrarSesion } from './api.js';

const CLAVE_TEMA = 'ultihub_tema';
const CLAVE_FAVORITOS = 'ultihub_favoritos';
const CLAVE_AMIGOS = 'ultihub_amigos';

// Evita inyección de HTML (XSS) al pintar textos recibidos desde la API
export function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = String(texto ?? '');
    return div.innerHTML;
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

    if (!contenedorEscritorio && !contenedorMovil) return null;

    try {
        const res = await obtenerSesion();
        const usuario = res?.autenticado ? res.usuario : null;

        if (usuario) {
            const enlaceAdmin = usuario.rol === 'admin'
                ? `<a href="${BASE_RUTA}pages/admin.html" class="inicio__btn btn-admin-link">Panel Admin</a>`
                : '';

            if (contenedorEscritorio) {
                contenedorEscritorio.innerHTML = `
                    <span class="header-usuario" title="Sesión activa">🎮 ${escaparHtml(usuario.gamertag)}</span>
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

// Inicializa todos los componentes comunes en cualquier página del sitio
export function inicializarUIComun() {
    inicializarMenuHamburguesa();
    inicializarTema();
    return actualizarBarraSesion();
}
