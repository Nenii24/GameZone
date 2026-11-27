/*
 * Lógica de la página de Amigos (pages/amigos.html)
 * Carga los perfiles públicos desde api/usuarios.php y permite agregar/quitar amigos
 * guardando la lista en localStorage.
 */
import { obtenerUsuarios } from './api.js';
import {
    inicializarUIComun,
    escaparHtml,
    mostrarAlerta,
    obtenerAmigosGuardados,
    guardarAmigosGuardados
} from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
    inicializarUIComun();

    const contenedor = document.getElementById('contenedor-amigos');
    const estado = document.getElementById('estado-amigos');
    const inputBusqueda = document.getElementById('busqueda-amigos');
    const btnSoloAmigos = document.getElementById('btn-solo-amigos');

    let jugadores = [];
    let soloAmigos = false;

    const renderizar = () => {
        const misAmigos = obtenerAmigosGuardados();
        const filtro = (inputBusqueda?.value || '').toLowerCase().trim();

        btnSoloAmigos.textContent = `👥 Mis amigos (${misAmigos.length})`;
        btnSoloAmigos.classList.toggle('activo', soloAmigos);

        const visibles = jugadores.filter(j => {
            if (soloAmigos && !misAmigos.includes(j.id)) return false;
            if (filtro && !`${j.gamertag} ${j.plataforma} ${j.juego_actual}`.toLowerCase().includes(filtro)) return false;
            return true;
        });

        contenedor.innerHTML = '';

        if (visibles.length === 0) {
            estado.innerHTML = '<div class="torneos-api__cargando">No se encontraron jugadores.</div>';
            return;
        }

        estado.innerHTML = '';

        visibles.forEach(jugador => {
            const esAmigo = misAmigos.includes(jugador.id);
            const offline = (jugador.estado || '').toLowerCase() === 'desconectado';

            const card = document.createElement('article');
            card.className = 'tarjeta-amigo';
            card.innerHTML = `
                <div class="tarjeta-amigo__cabecera">
                    <h3>🎮 ${escaparHtml(jugador.gamertag)}</h3>
                    <span class="estado-badge ${offline ? 'estado-badge--offline' : ''}">${escaparHtml(jugador.estado || 'En línea')}</span>
                </div>
                <ul class="tarjeta-torneo__detalles">
                    <li>🕹️ Plataforma: ${escaparHtml((jugador.plataforma || 'PC').toUpperCase())}</li>
                    <li>🎯 Actividad: ${escaparHtml(jugador.juego_actual || 'UltiHub')}</li>
                </ul>
                <button type="button" class="${esAmigo ? 'tarjeta-torneo__btn-detalle' : 'tarjeta-torneo__btn-inscribir'} btn-toggle-amigo">
                    ${esAmigo ? '✓ En tu lista de amigos (Quitar)' : '+ Agregar amigo'}
                </button>
            `;

            card.querySelector('.btn-toggle-amigo')?.addEventListener('click', () => {
                let lista = obtenerAmigosGuardados();
                const yaEra = lista.includes(jugador.id);
                lista = yaEra ? lista.filter(id => id !== jugador.id) : [...lista, jugador.id];
                guardarAmigosGuardados(lista);
                renderizar();

                mostrarAlerta({
                    toast: true,
                    position: 'bottom-end',
                    title: yaEra ? `Eliminaste a ${jugador.gamertag}` : `Agregaste a ${jugador.gamertag}`,
                    showConfirmButton: false,
                    timer: 1800
                });
            });

            contenedor.appendChild(card);
        });
    };

    const cargar = async () => {
        estado.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando jugadores...</div>';
        try {
            jugadores = await obtenerUsuarios(false);
            renderizar();
        } catch (err) {
            estado.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(err.message)}</p></div>`;
        }
    };

    inputBusqueda?.addEventListener('input', renderizar);
    btnSoloAmigos?.addEventListener('click', () => {
        soloAmigos = !soloAmigos;
        renderizar();
    });

    cargar();
});
