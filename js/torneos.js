/*
 * Lógica de la página de Torneos (pages/torneos.html)
 * Consulta la API de torneos y permite filtrar por texto, plataforma y favoritos.
 */
import { obtenerTorneos } from './api.js';
import {
    inicializarUIComun,
    escaparHtml,
    formatearFecha,
    mostrarAlerta,
    obtenerFavoritos,
    guardarFavoritos
} from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
    inicializarUIComun();

    const contenedor = document.getElementById('contenedor-torneos');
    const estado = document.getElementById('estado-torneos');
    const inputBusqueda = document.getElementById('busqueda-torneos');
    const selectPlataforma = document.getElementById('filtro-plataforma');
    const btnFavoritos = document.getElementById('btn-solo-favoritos');
    const btnRecargar = document.getElementById('btn-recargar-torneos');

    let torneos = [];
    let soloFavoritos = false;

    const renderizar = () => {
        const favoritos = obtenerFavoritos();
        const texto = (inputBusqueda?.value || '').toLowerCase().trim();
        const plataforma = selectPlataforma?.value || '';

        btnFavoritos.textContent = `★ Favoritos (${favoritos.length})`;
        btnFavoritos.classList.toggle('activo', soloFavoritos);

        const filtrados = torneos.filter(t => {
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
            const esFav = favoritos.includes(torneo.id);
            const fechaLegible = formatearFecha(torneo.fecha);

            const card = document.createElement('article');
            card.className = 'tarjeta-torneo';
            card.innerHTML = `
                <div class="tarjeta-torneo__top">
                    <span class="tarjeta-torneo__juego">${escaparHtml(torneo.juego)}</span>
                    <span class="tarjeta-torneo__badge">#${escaparHtml(torneo.id)}</span>
                </div>
                <h3 class="tarjeta-torneo__titulo">${escaparHtml(torneo.titulo)}</h3>
                <ul class="tarjeta-torneo__detalles">
                    <li>📅 Fecha: ${escaparHtml(fechaLegible)}</li>
                    <li>👥 Cupos: ${escaparHtml(torneo.cupos)} participantes</li>
                    <li>🎮 Plataforma: ${escaparHtml(torneo.plataforma)}</li>
                    <li>🏅 Premio: ${escaparHtml(torneo.premio || 'Por definir')}</li>
                </ul>
                <div class="tarjeta-torneo__acciones">
                    <button type="button" class="tarjeta-torneo__btn-inscribir">Inscribirse</button>
                    <a href="detalle.html?tipo=torneo&id=${encodeURIComponent(torneo.id)}" class="tarjeta-torneo__btn-detalle">Detalle</a>
                    <button type="button" class="tarjeta-torneo__btn-fav ${esFav ? 'favorito' : ''}">
                        ${esFav ? '★' : '☆'}
                    </button>
                </div>
            `;

            card.querySelector('.tarjeta-torneo__btn-inscribir')?.addEventListener('click', () => {
                mostrarAlerta({
                    title: `¿Inscribirse a ${torneo.titulo}?`,
                    text: `Juego: ${torneo.juego} • Fecha: ${fechaLegible}`,
                    showCancelButton: true,
                    confirmButtonText: 'Inscribirme',
                    cancelButtonText: 'Cancelar'
                }).then(r => {
                    if (r.isConfirmed) {
                        mostrarAlerta({
                            title: '¡Inscripción lista!',
                            text: `Quedaste registrado en "${torneo.titulo}".`,
                            confirmButtonText: 'Aceptar'
                        });
                    }
                });
            });

            card.querySelector('.tarjeta-torneo__btn-fav')?.addEventListener('click', () => {
                let actuales = obtenerFavoritos();
                actuales = actuales.includes(torneo.id)
                    ? actuales.filter(id => id !== torneo.id)
                    : [...actuales, torneo.id];
                guardarFavoritos(actuales);
                renderizar();
            });

            contenedor.appendChild(card);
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
    btnFavoritos?.addEventListener('click', () => {
        soloFavoritos = !soloFavoritos;
        renderizar();
    });
    btnRecargar?.addEventListener('click', cargar);

    cargar();
});
