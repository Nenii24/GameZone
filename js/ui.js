/*
 * Módulo de Interfaz Compartida (UI)
 * Maneja menú hamburguesa, tema claro/oscuro, alertas SweetAlert2,
 * escape de HTML (seguridad XSS), favoritos y estado de sesión en el header.
 */
import { BASE_RUTA, obtenerSesion, cerrarSesion } from './api.js';

const CLAVE_TEMA = 'ultihub_tema';
const CLAVE_FAVORITOS = 'ultihub_favoritos';
const CLAVE_AMIGOS = 'ultihub_amigos';
const CLAVE_FLASH = 'ultihub_flash';

let usuarioActual = null;

export function obtenerUsuarioActual() {
    return usuarioActual;
}

// Traduce claves internas de plataforma a nombres legibles para el usuario
export function formatearNombrePlataforma(plataforma = '') {
    const limpia = String(plataforma || '').trim();
    const mapa = {
        pc: 'PC',
        switch: 'Nintendo Switch',
        nintendo: 'Nintendo Switch',
        playstation: 'PlayStation',
        ps: 'PlayStation',
        xbox: 'Xbox',
        movil: 'Móvil',
        consolas: 'Consolas',
        crossplay: 'Crossplay'
    };
    const clave = limpia.toLowerCase();
    return mapa[clave] || (limpia || 'PC');
}

// Notificación ligera tipo toast que no bloquea al usuario con un modal extra
export function mostrarToast(titulo, icono = 'success') {
    if (typeof Swal !== 'undefined') {
        return Swal.fire({
            toast: true,
            position: 'bottom-end',
            icon: icono,
            title: titulo,
            showConfirmButton: false,
            timer: 2400,
            timerProgressBar: true,
            customClass: {
                popup: 'ultihub-alerta'
            }
        });
    }
    return Promise.resolve();
}

export function guardarMensajeFlash(titulo, icono = 'success') {
    try {
        sessionStorage.setItem(CLAVE_FLASH, JSON.stringify({ titulo, icono }));
    } catch (_) {
        // Ignoramos si sessionStorage no está disponible
    }
}

function consumirMensajeFlash() {
    try {
        const raw = sessionStorage.getItem(CLAVE_FLASH);
        if (!raw) return;
        sessionStorage.removeItem(CLAVE_FLASH);
        const data = JSON.parse(raw);
        if (data?.titulo) {
            setTimeout(() => mostrarToast(data.titulo, data.icono || 'success'), 150);
        }
    } catch (_) {
        // Ignoramos errores de lectura
    }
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
            const rutaActual = `${window.location.pathname}${window.location.search}`;
            window.location.href = `${BASE_RUTA}pages/login.html?redirect=${encodeURIComponent(rutaActual)}`;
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
    const nombreLegible = formatearNombrePlataforma(plataforma);
    const plat = nombreLegible.toLowerCase();
    const iconos = [];
    const attrDecorativo = mostrarTexto ? 'alt="" aria-hidden="true"' : '';

    if (plat.includes('pc') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/pc.svg" ${mostrarTexto ? attrDecorativo : 'alt="PC"'} title="PC" width="16" height="16">`);
    }
    if (plat.includes('xbox') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/xbox.svg" ${mostrarTexto ? attrDecorativo : 'alt="Xbox"'} title="Xbox" width="16" height="16">`);
    }
    if (plat.includes('playstation') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/play.svg" ${mostrarTexto ? attrDecorativo : 'alt="PlayStation"'} title="PlayStation" width="16" height="16">`);
    }
    if (plat.includes('nintendo') || plat.includes('switch') || plat.includes('consola') || plat.includes('crossplay')) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/nintendo.svg" ${mostrarTexto ? attrDecorativo : 'alt="Nintendo Switch"'} title="Nintendo Switch" width="16" height="16">`);
    }

    if (iconos.length === 0) {
        iconos.push(`<img src="${BASE_RUTA}assets/icons/pc.svg" ${mostrarTexto ? attrDecorativo : 'alt="PC"'} title="PC" width="16" height="16">`);
    }

    const textoHtml = mostrarTexto ? `<span>${escaparHtml(nombreLegible)}</span>` : '';
    return `<span class="plataforma-con-iconos">${iconos.join('')}${textoHtml}</span>`;
}

// Renderiza el avatar circular del usuario o su inicial si no tiene foto de perfil
export function renderizarAvatarUsuario(avatarUrl = '', nombre = 'U', clase = 'amigo-avatar', decorativo = true) {
    if (avatarUrl) {
        const altAttr = decorativo ? 'alt="" aria-hidden="true"' : `alt="${escaparHtml(nombre)}"`;
        return `<img class="${escaparHtml(clase)}" src="${escaparHtml(`${BASE_RUTA}${avatarUrl}`)}" ${altAttr} loading="lazy">`;
    }
    const inicial = String(nombre || 'U').trim().charAt(0).toUpperCase();
    const ariaAttr = decorativo ? 'aria-hidden="true"' : `aria-label="${escaparHtml(nombre)}"`;
    return `<span class="${escaparHtml(clase)} amigo-avatar--inicial" ${ariaAttr}>${escaparHtml(inicial)}</span>`;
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

    const cerrarMenu = () => {
        barraLateral.classList.remove('menu-abierto');
        btnHamburguesa.classList.remove('activo');
        btnHamburguesa.setAttribute('aria-expanded', 'false');
    };

    const alternarMenu = () => {
        if (window.innerWidth >= 768) return;
        const abierto = barraLateral.classList.toggle('menu-abierto');
        btnHamburguesa.classList.toggle('activo', abierto);
        btnHamburguesa.setAttribute('aria-expanded', String(abierto));
        if (abierto) {
            const header = document.querySelector('header.inicio');
            header?.classList.remove('header--oculto');
            const alto = header ? Math.ceil(header.getBoundingClientRect().height) : 0;
            if (alto > 0) {
                document.documentElement.style.setProperty('--altura-header-real', `${alto}px`);
            }
        }
    };

    btnHamburguesa.addEventListener('click', alternarMenu);

    document.addEventListener('click', (e) => {
        if (
            window.innerWidth < 768 &&
            barraLateral.classList.contains('menu-abierto') &&
            !barraLateral.contains(e.target) &&
            !btnHamburguesa.contains(e.target)
        ) {
            cerrarMenu();
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 768 && barraLateral.classList.contains('menu-abierto')) {
            cerrarMenu();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && barraLateral.classList.contains('menu-abierto')) {
            cerrarMenu();
            btnHamburguesa.focus();
        }
    });

    const enlacesMenu = barraLateral.querySelectorAll('a');
    enlacesMenu.forEach(enlace => {
        enlace.addEventListener('click', () => {
            if (window.innerWidth < 768 && barraLateral.classList.contains('menu-abierto')) {
                cerrarMenu();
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
            const enPanelAdmin = /(?:^|\/)admin\.html$/i.test(window.location.pathname);
            const destinoAdmin = enPanelAdmin ? `${BASE_RUTA}index.html` : `${BASE_RUTA}pages/admin.html`;
            const claseEstadoAdmin = enPanelAdmin ? 'btn-admin-link btn-admin-link--activo' : 'btn-admin-link';
            const tituloAdmin = enPanelAdmin ? 'Salir del Panel de Administrador' : 'Entrar al Panel de Administrador';
            const ariaEstadoAdmin = enPanelAdmin ? 'aria-current="page"' : '';

            const enlaceAdmin = usuario.rol === 'admin'
                ? `<a href="${destinoAdmin}" class="inicio__btn ${claseEstadoAdmin}" title="${tituloAdmin}" ${ariaEstadoAdmin}>Panel Admin</a>`
                : '';

            if (contenedorEscritorio) {
                const inicialUsuario = (usuario.gamertag || 'U').trim().charAt(0).toUpperCase();
                const avatarHtml = usuario.avatar_url
                    ? `<img class="header-usuario__avatar" src="${escaparHtml(`${BASE_RUTA}${usuario.avatar_url}`)}" alt="" aria-hidden="true">`
                    : `<span class="header-usuario__avatar amigo-avatar--inicial" aria-hidden="true">${escaparHtml(inicialUsuario)}</span>`;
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
                const inicialMovil = (usuario.gamertag || 'U').trim().charAt(0).toUpperCase();
                const avatarMovilHtml = usuario.avatar_url
                    ? `<img class="header-usuario__avatar" src="${escaparHtml(`${BASE_RUTA}${usuario.avatar_url}`)}" alt="" aria-hidden="true">`
                    : `<span class="header-usuario__avatar amigo-avatar--inicial" aria-hidden="true">${escaparHtml(inicialMovil)}</span>`;
                const adminMovil = usuario.rol === 'admin'
                    ? `<a href="${destinoAdmin}" class="header__login ${claseEstadoAdmin}" title="${tituloAdmin}" ${ariaEstadoAdmin}>Admin</a>`
                    : '';
                contenedorMovil.innerHTML = `
                    <a href="${BASE_RUTA}pages/ajustes.html" class="header-usuario header-usuario--movil" title="Editar perfil (${escaparHtml(usuario.gamertag)})" aria-label="Editar perfil de ${escaparHtml(usuario.gamertag)}">
                        ${avatarMovilHtml}
                        <span class="header-usuario__nombre-movil">${escaparHtml(usuario.gamertag)}</span>
                    </a>
                    ${adminMovil}
                    <button type="button" class="header__login btn-cerrar-sesion" id="btn-logout-movil">Salir</button>
                `;
            }

            const manejarLogout = async () => {
                try {
                    await cerrarSesion();
                    guardarMensajeFlash('Sesión cerrada correctamente.', 'info');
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
        return datos ? JSON.parse(datos) : [];
    } catch (_) {
        return [];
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

// Ajusta --altura-header-real al alto real de header.inicio para que la barra lateral fija nunca quede tapada
export function inicializarAlturaHeaderDinamica() {
    const header = document.querySelector('header.inicio');
    if (!header) return;

    const actualizar = () => {
        const alto = Math.ceil(header.getBoundingClientRect().height);
        if (alto > 0) {
            document.documentElement.style.setProperty('--altura-header-real', `${alto}px`);
        }
    };

    actualizar();

    if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(actualizar);
        observer.observe(header);
    }
    window.addEventListener('resize', actualizar);
}

// En móvil (< 768px): oculta el header sticky al bajar y lo muestra de nuevo al subir un poco
export function inicializarHeaderInteligenteMovil() {
    const header = document.querySelector('header.inicio');
    if (!header) return;

    let ultimoScrollY = Math.max(window.scrollY || 0, 0);
    let pendiente = false;

    const actualizar = () => {
        pendiente = false;
        const actualY = Math.max(window.scrollY || 0, 0);

        if (window.innerWidth >= 768) {
            header.classList.remove('header--oculto');
            ultimoScrollY = actualY;
            return;
        }

        const delta = actualY - ultimoScrollY;
        const alturaUmbral = Math.max(header.offsetHeight, 64);
        const menuAbierto = Boolean(document.querySelector('.barra-lateral.menu-abierto'));

        if (actualY <= 16 || menuAbierto || header.contains(document.activeElement)) {
            header.classList.remove('header--oculto');
        } else if (delta > 6 && actualY > alturaUmbral) {
            header.classList.add('header--oculto');
        } else if (delta < -4) {
            header.classList.remove('header--oculto');
        }

        ultimoScrollY = actualY;
    };

    window.addEventListener('scroll', () => {
        if (!pendiente) {
            pendiente = true;
            window.requestAnimationFrame(actualizar);
        }
    }, { passive: true });

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 768) {
            header.classList.remove('header--oculto');
        }
    });
}

// Inicializa todos los componentes comunes en cualquier página del sitio
export function inicializarUIComun() {
    inicializarAlturaHeaderDinamica();
    inicializarHeaderInteligenteMovil();
    inicializarMenuHamburguesa();
    inicializarTema();
    inicializarReproduccionUnica();
    consumirMensajeFlash();
    return actualizarBarraSesion();
}
