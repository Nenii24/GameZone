/*
 * Lógica de la página de Torneos (pages/torneos.html)
 * Consulta la API de torneos, muestra los torneos en los que el usuario logueado
 * está inscrito ("Mis Torneos Registrados"), permite inscribirse/cancelar
 * y filtrar el catálogo por texto, plataforma compatible, inscritos y favoritos.
 */
import { BASE_RUTA, obtenerTorneos, alternarInscripcionTorneo } from './api.js';
import {
    inicializarUIComun,
    requerirSesionUI,
    escaparHtml,
    renderizarIconosPlataforma,
    formatearFecha,
    mostrarAlerta,
    mostrarToast,
    obtenerFavoritos,
    guardarFavoritos
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    const seccionMisTorneos = document.getElementById('seccion-mis-torneos');
    const estadoMisTorneos = document.getElementById('estado-mis-torneos');
    const contenedorMisTorneos = document.getElementById('contenedor-mis-torneos');

    const contenedor = document.getElementById('contenedor-torneos');
    const estado = document.getElementById('estado-torneos');
    const inputBusqueda = document.getElementById('busqueda-torneos');
    const selectPlataforma = document.getElementById('filtro-plataforma');
    const btnInscritos = document.getElementById('btn-solo-inscritos');
    const btnFavoritos = document.getElementById('btn-solo-favoritos');
    const btnRecargar = document.getElementById('btn-recargar-torneos');

    let torneos = [];
    let soloFavoritos = false;
    let soloInscritos = false;

    const coincidePlataformaTorneo = (platTorneo, filtro) => {
        if (!filtro) return true;
        const p = String(platTorneo || '').toLowerCase();
        const f = filtro.toLowerCase();

        if (p === f) return true;
        if (f === 'pc') return p.includes('pc') || p.includes('crossplay');
        if (f === 'consolas') return p.includes('consola') || p.includes('xbox') || p.includes('playstation') || p.includes('switch') || p.includes('crossplay');
        if (f === 'xbox' || f === 'playstation' || f === 'nintendo switch') {
            return p.includes(f) || p.includes('consola') || p.includes('crossplay');
        }
        return p.includes(f);
    };

    const crearTarjetaTorneo = (torneo, favoritos) => {
        const esFav = favoritos.includes(torneo.id);
        const fechaLegible = formatearFecha(torneo.fecha);
        const rutaBanner = `${BASE_RUTA}${torneo.imagen || 'assets/img/over.jpg'}`;
        const inscritosCount = Number(torneo.inscritos_count || 0);
        const estaInscrito = Boolean(torneo.usuario_inscrito);
        const estaLleno = !estaInscrito && inscritosCount >= Number(torneo.cupos);
        const urlDetalle = `detalle.html?tipo=torneo&id=${encodeURIComponent(torneo.id)}`;

        let textoBoton = 'Inscribirse';
        let claseBoton = 'tarjeta-torneo__btn-inscribir';
        if (estaInscrito) {
            textoBoton = '✓ Inscrito';
            claseBoton += ' tarjeta-torneo__btn-inscribir--inscrito';
        } else if (estaLleno) {
            textoBoton = 'Cupos llenos';
        }

        const badgeHtml = estaInscrito
            ? `<span class="tarjeta-torneo__badge tarjeta-torneo__badge--inscrito">✓ Registrado</span>`
            : (estaLleno
                ? `<span class="tarjeta-torneo__badge tarjeta-torneo__badge--lleno">Lleno</span>`
                : '');

        const card = document.createElement('article');
        card.className = 'tarjeta-torneo';
        card.innerHTML = `
            <img class="tarjeta-torneo__banner" src="${escaparHtml(rutaBanner)}" alt="${escaparHtml(torneo.titulo)}" loading="lazy">
            <div class="tarjeta-torneo__cuerpo">
                <div class="tarjeta-torneo__top">
                    <span class="tarjeta-torneo__juego">${escaparHtml(torneo.juego)}</span>
                    ${badgeHtml}
                </div>
                <h3 class="tarjeta-torneo__titulo">
                    <a href="${urlDetalle}" class="tarjeta-enlace-titulo">${escaparHtml(torneo.titulo)}</a>
                </h3>
                <ul class="tarjeta-torneo__detalles">
                    <li>Fecha: ${escaparHtml(fechaLegible)}</li>
                    <li>Cupos: ${escaparHtml(inscritosCount)}/${escaparHtml(torneo.cupos)} inscritos</li>
                    <li>${renderizarIconosPlataforma(torneo.plataforma)}</li>
                </ul>
                <span class="tarjeta-ver-detalle" aria-hidden="true">Ver detalles →</span>
                <div class="tarjeta-torneo__acciones">
                    <button type="button" class="${claseBoton}" ${estaLleno ? 'disabled' : ''}>${textoBoton}</button>
                    <button type="button" class="tarjeta-torneo__btn-fav ${esFav ? 'favorito' : ''}" aria-pressed="${esFav}" aria-label="${esFav ? `Quitar ${escaparHtml(torneo.titulo)} de favoritos` : `Guardar ${escaparHtml(torneo.titulo)} en favoritos`}" title="${esFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}">
                        ${esFav ? '★' : '☆'}
                    </button>
                </div>
            </div>
        `;

        card.addEventListener('click', (e) => {
            if (e.target.closest('button, a')) return;
            window.location.href = urlDetalle;
        });

        card.querySelector('.tarjeta-torneo__btn-inscribir')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (!requerirSesionUI('inscribirte a un torneo')) return;

            const btn = e.currentTarget;
            const confirmacion = await mostrarAlerta({
                title: estaInscrito
                    ? `¿Cancelar registro en ${torneo.titulo}?`
                    : `¿Inscribirse a ${torneo.titulo}?`,
                text: estaInscrito
                    ? 'Se liberará tu lugar en este torneo.'
                    : `Juego: ${torneo.juego} • Fecha: ${fechaLegible}`,
                showCancelButton: true,
                confirmButtonText: estaInscrito ? 'Sí, cancelar registro' : 'Inscribirme',
                cancelButtonText: 'Volver'
            });

            if (!confirmacion.isConfirmed) return;

            btn.disabled = true;
            btn.textContent = 'Procesando...';

            try {
                const res = await alternarInscripcionTorneo(torneo.id);
                await cargar();
                mostrarToast(
                    res.accion === 'inscrito'
                        ? `Quedaste registrado en "${torneo.titulo}".`
                        : `Cancelaste tu lugar en "${torneo.titulo}".`,
                    res.accion === 'inscrito' ? 'success' : 'info'
                );
            } catch (err) {
                mostrarAlerta({ title: 'No se pudo completar', text: err.message, confirmButtonText: 'Entendido' });
                renderizar();
            }
        });

        card.querySelector('.tarjeta-torneo__btn-fav')?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!requerirSesionUI('guardar torneos en favoritos')) return;
            let actuales = obtenerFavoritos();
            const yaEra = actuales.includes(torneo.id);
            actuales = yaEra
                ? actuales.filter(id => id !== torneo.id)
                : [...actuales, torneo.id];
            guardarFavoritos(actuales);
            renderizar();
            mostrarToast(
                yaEra ? `Quitaste "${torneo.titulo}" de favoritos.` : `"${torneo.titulo}" guardado en favoritos.`,
                yaEra ? 'info' : 'success'
            );
        });

        return card;
    };

    const renderizar = () => {
        const favoritos = obtenerFavoritos();
        const texto = (inputBusqueda?.value || '').toLowerCase().trim();
        const plataforma = selectPlataforma?.value || '';

        const misInscritos = torneos.filter(t => Boolean(t.usuario_inscrito));

        // Si el usuario tiene sesión iniciada y no está filtrando solo inscritos abajo, mostramos arriba "Mis Torneos Registrados"
        if (usuario && seccionMisTorneos && contenedorMisTorneos && estadoMisTorneos) {
            if (btnInscritos) {
                btnInscritos.style.display = 'inline-flex';
                btnInscritos.textContent = `✓ Inscritos (${misInscritos.length})`;
                btnInscritos.classList.toggle('activo', soloInscritos);
                btnInscritos.setAttribute('aria-pressed', String(soloInscritos));
            }

            if (soloInscritos) {
                seccionMisTorneos.style.display = 'none';
            } else {
                seccionMisTorneos.style.display = 'block';
                contenedorMisTorneos.innerHTML = '';
                if (misInscritos.length === 0) {
                    estadoMisTorneos.innerHTML = '<div class="torneos-api__cargando">Aún no estás registrado en ningún torneo. ¡Inscríbete en alguno del catálogo de abajo!</div>';
                } else {
                    estadoMisTorneos.innerHTML = '';
                    misInscritos.forEach(torneo => {
                        contenedorMisTorneos.appendChild(crearTarjetaTorneo(torneo, favoritos));
                    });
                }
            }
        }

        btnFavoritos.textContent = `★ Favoritos (${favoritos.length})`;
        btnFavoritos.classList.toggle('activo', soloFavoritos);
        btnFavoritos.setAttribute('aria-pressed', String(soloFavoritos));

        const filtrados = torneos.filter(t => {
            if (soloInscritos && !t.usuario_inscrito) return false;
            if (soloFavoritos && !favoritos.includes(t.id)) return false;
            if (!coincidePlataformaTorneo(t.plataforma, plataforma)) return false;
            if (texto && !`${t.titulo} ${t.juego} ${t.plataforma}`.toLowerCase().includes(texto)) return false;
            return true;
        });

        contenedor.innerHTML = '';

        if (filtrados.length === 0) {
            estado.innerHTML = '<div class="torneos-api__cargando">No se encontraron torneos con esos filtros.</div>';
            return;
        }

        estado.innerHTML = '';

        filtrados.forEach(torneo => {
            contenedor.appendChild(crearTarjetaTorneo(torneo, favoritos));
        });
    };

    const cargar = async () => {
        estado.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando torneos...</div>';
        try {
            torneos = await obtenerTorneos();
            renderizar();
        } catch (err) {
            estado.innerHTML = `<div class="torneos-api__error">
                <p>⚠️ ${escaparHtml(err.message)}</p>
                <button type="button" class="torneos-api__btn-reintentar" id="btn-reintentar-torneos">↻ Reintentar</button>
            </div>`;
            document.getElementById('btn-reintentar-torneos')?.addEventListener('click', cargar);
        }
    };

    inputBusqueda?.addEventListener('input', renderizar);
    inputBusqueda?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            inputBusqueda.value = '';
            renderizar();
        }
    });
    selectPlataforma?.addEventListener('change', renderizar);
    btnInscritos?.addEventListener('click', () => {
        soloInscritos = !soloInscritos;
        renderizar();
    });
    btnFavoritos?.addEventListener('click', () => {
        soloFavoritos = !soloFavoritos;
        renderizar();
    });
    btnRecargar?.addEventListener('click', cargar);

    cargar();
});
