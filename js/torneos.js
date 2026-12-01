/*
 * Lógica de la página de Torneos (pages/torneos.html)
 * Consulta la API de torneos, muestra los torneos en los que el usuario logueado
 * está inscrito ("Mis Torneos Registrados"), permite inscribirse/cancelar
 * y filtrar el catálogo por texto, plataforma, inscritos y favoritos.
 */
import { BASE_RUTA, obtenerTorneos, alternarInscripcionTorneo } from './api.js';
import {
    inicializarUIComun,
    requerirSesionUI,
    escaparHtml,
    renderizarIconosPlataforma,
    formatearFecha,
    mostrarAlerta,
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

    const crearTarjetaTorneo = (torneo, favoritos) => {
        const esFav = favoritos.includes(torneo.id);
        const fechaLegible = formatearFecha(torneo.fecha);
        const rutaBanner = `${BASE_RUTA}${torneo.imagen || 'assets/img/over.jpg'}`;
        const inscritosCount = Number(torneo.inscritos_count || 0);
        const estaInscrito = Boolean(torneo.usuario_inscrito);
        const estaLleno = !estaInscrito && inscritosCount >= Number(torneo.cupos);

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
        card.title = `Ver detalles de ${torneo.titulo}`;
        card.innerHTML = `
            <img class="tarjeta-torneo__banner" src="${escaparHtml(rutaBanner)}" alt="${escaparHtml(torneo.titulo)}" loading="lazy">
            <div class="tarjeta-torneo__cuerpo">
                <div class="tarjeta-torneo__top">
                    <span class="tarjeta-torneo__juego">${escaparHtml(torneo.juego)}</span>
                    ${badgeHtml}
                </div>
                <h3 class="tarjeta-torneo__titulo">${escaparHtml(torneo.titulo)}</h3>
                <ul class="tarjeta-torneo__detalles">
                    <li>Fecha: ${escaparHtml(fechaLegible)}</li>
                    <li>Cupos: ${escaparHtml(inscritosCount)}/${escaparHtml(torneo.cupos)} inscritos</li>
                    <li>${renderizarIconosPlataforma(torneo.plataforma)}</li>
                </ul>
                <div class="tarjeta-torneo__acciones">
                    <button type="button" class="${claseBoton}" ${estaLleno ? 'disabled' : ''}>${textoBoton}</button>
                    <button type="button" class="tarjeta-torneo__btn-fav ${esFav ? 'favorito' : ''}">
                        ${esFav ? '★' : '☆'}
                    </button>
                </div>
            </div>
        `;

        card.addEventListener('click', () => {
            window.location.href = `detalle.html?tipo=torneo&id=${encodeURIComponent(torneo.id)}`;
        });

        card.querySelector('.tarjeta-torneo__btn-inscribir')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (!requerirSesionUI('inscribirte a un torneo')) return;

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

            try {
                const res = await alternarInscripcionTorneo(torneo.id);
                await cargar();
                mostrarAlerta({
                    title: res.accion === 'inscrito' ? '¡Inscripción lista!' : 'Registro cancelado',
                    text: res.accion === 'inscrito'
                        ? `Quedaste registrado en "${torneo.titulo}".`
                        : `Cancelaste tu lugar en "${torneo.titulo}".`,
                    confirmButtonText: 'Aceptar'
                });
            } catch (err) {
                mostrarAlerta({ title: 'No se pudo completar', text: err.message, confirmButtonText: 'Entendido' });
            }
        });

        card.querySelector('.tarjeta-torneo__btn-fav')?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!requerirSesionUI('guardar torneos en favoritos')) return;
            let actuales = obtenerFavoritos();
            actuales = actuales.includes(torneo.id)
                ? actuales.filter(id => id !== torneo.id)
                : [...actuales, torneo.id];
            guardarFavoritos(actuales);
            renderizar();
        });

        return card;
    };

    const renderizar = () => {
        const favoritos = obtenerFavoritos();
        const texto = (inputBusqueda?.value || '').toLowerCase().trim();
        const plataforma = selectPlataforma?.value || '';

        const misInscritos = torneos.filter(t => Boolean(t.usuario_inscrito));

        // Si el usuario tiene sesión iniciada, mostramos arriba "Mis Torneos Registrados"
        if (usuario && seccionMisTorneos && contenedorMisTorneos && estadoMisTorneos) {
            seccionMisTorneos.style.display = 'block';
            if (btnInscritos) {
                btnInscritos.style.display = 'inline-flex';
                btnInscritos.textContent = `✓ Inscritos (${misInscritos.length})`;
                btnInscritos.classList.toggle('activo', soloInscritos);
            }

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

        btnFavoritos.textContent = `★ Favoritos (${favoritos.length})`;
        btnFavoritos.classList.toggle('activo', soloFavoritos);

        const filtrados = torneos.filter(t => {
            if (soloInscritos && !t.usuario_inscrito) return false;
            if (soloFavoritos && !favoritos.includes(t.id)) return false;
            if (plataforma && t.plataforma !== plataforma) return false;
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
            estado.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(err.message)}</p></div>`;
        }
    };

    inputBusqueda?.addEventListener('input', renderizar);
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
