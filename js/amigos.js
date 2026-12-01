/*
 * Lógica de la página de Amigos (pages/amigos.html)
 * - Si NO hay sesión iniciada: muestra un aviso centrado invitando a iniciar sesión
 *   para unirse a la comunidad de UltiHub.
 * - Si SÍ hay sesión iniciada: muestra por defecto los amigos agregados del usuario
 *   y permite alternar a "Buscar jugadores" para agregar o quitar amigos.
 */
import { BASE_RUTA, obtenerUsuarios } from './api.js';
import {
    inicializarUIComun,
    escaparHtml,
    renderizarIconosPlataforma,
    mostrarAlerta
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    const vistaSinSesion = document.getElementById('amigos-sin-sesion');
    const vistaAmigos = document.getElementById('amigos-contenido');

    if (!usuario) {
        if (vistaSinSesion) vistaSinSesion.style.display = 'flex';
        return;
    }

    if (vistaAmigos) vistaAmigos.style.display = 'block';

    const contenedor = document.getElementById('contenedor-amigos');
    const estado = document.getElementById('estado-amigos');
    const tituloSeccion = document.getElementById('titulo-seccion-amigos');
    const inputBusqueda = document.getElementById('busqueda-amigos');
    const btnMisAmigos = document.getElementById('btn-ver-mis-amigos');
    const btnExplorar = document.getElementById('btn-explorar-gamers');

    const claveStorage = `ultihub_amigos_u${usuario.id}`;
    let jugadores = [];
    let modoVista = 'amigos'; // Por defecto muestra solo tus amigos agregados

    const leerMisAmigos = (listaJugadores) => {
        try {
            const guardado = localStorage.getItem(claveStorage);
            if (guardado !== null) {
                return JSON.parse(guardado);
            }
            // Amigos iniciales de ejemplo (distintos al usuario actual)
            const sugeridos = listaJugadores.slice(0, 2).map(j => j.id);
            localStorage.setItem(claveStorage, JSON.stringify(sugeridos));
            return sugeridos;
        } catch (_) {
            return [];
        }
    };

    const guardarMisAmigos = (ids) => {
        localStorage.setItem(claveStorage, JSON.stringify(ids));
    };

    const renderizar = () => {
        const misAmigos = leerMisAmigos(jugadores);
        const filtro = (inputBusqueda?.value || '').toLowerCase().trim();

        btnMisAmigos.textContent = `Mis amigos (${misAmigos.length})`;
        btnMisAmigos.classList.toggle('activo', modoVista === 'amigos');
        btnExplorar.classList.toggle('activo', modoVista === 'explorar');
        tituloSeccion.textContent = modoVista === 'amigos' ? 'Mis Amigos' : 'Buscar jugadores en UltiHub';

        const visibles = jugadores.filter(j => {
            if (modoVista === 'amigos' && !misAmigos.includes(j.id)) return false;
            if (filtro && !`${j.gamertag} ${j.plataforma} ${j.juego_actual}`.toLowerCase().includes(filtro)) return false;
            return true;
        });

        contenedor.innerHTML = '';

        if (visibles.length === 0) {
            estado.innerHTML = `<div class="torneos-api__cargando">${
                modoVista === 'amigos'
                    ? 'Aún no tienes amigos agregados. Pulsa "Buscar jugadores" para añadir compañeros.'
                    : 'No se encontraron jugadores con esa búsqueda.'
            }</div>`;
            return;
        }

        estado.innerHTML = '';

        visibles.forEach(jugador => {
            const esAmigo = misAmigos.includes(jugador.id);
            const offline = (jugador.estado || '').toLowerCase() === 'desconectado';
            const inicial = (jugador.gamertag || 'G').trim().charAt(0).toUpperCase();
            const avatarHtml = jugador.avatar_url
                ? `<img class="amigo-avatar" src="${escaparHtml(`${BASE_RUTA}${jugador.avatar_url}`)}" alt="${escaparHtml(jugador.gamertag)}">`
                : `<span class="amigo-avatar amigo-avatar--inicial">${escaparHtml(inicial)}</span>`;

            const card = document.createElement('article');
            card.className = 'tarjeta-amigo';
            card.innerHTML = `
                <div class="tarjeta-amigo__cabecera">
                    <div class="amigo-identidad">
                        ${avatarHtml}
                        <h3>${escaparHtml(jugador.gamertag)}</h3>
                    </div>
                    <span class="estado-badge ${offline ? 'estado-badge--offline' : ''}">${escaparHtml(jugador.estado || 'En línea')}</span>
                </div>
                <ul class="tarjeta-torneo__detalles">
                    <li>${renderizarIconosPlataforma((jugador.plataforma || 'PC').toUpperCase())}</li>
                    <li>Actividad: ${escaparHtml(jugador.juego_actual || 'UltiHub')}</li>
                </ul>
                <button type="button" class="${esAmigo ? 'tarjeta-torneo__btn-detalle' : 'tarjeta-torneo__btn-inscribir'} btn-toggle-amigo">
                    ${esAmigo ? '✓ Amigo agregado (Quitar)' : '+ Agregar amigo'}
                </button>
            `;

            card.querySelector('.btn-toggle-amigo')?.addEventListener('click', () => {
                let lista = leerMisAmigos(jugadores);
                const yaEra = lista.includes(jugador.id);
                lista = yaEra ? lista.filter(id => id !== jugador.id) : [...lista, jugador.id];
                guardarMisAmigos(lista);
                renderizar();

                mostrarAlerta({
                    toast: true,
                    position: 'bottom-end',
                    title: yaEra ? `Quitaste a ${jugador.gamertag} de tus amigos` : `Agregaste a ${jugador.gamertag} como amigo`,
                    showConfirmButton: false,
                    timer: 1800
                });
            });

            contenedor.appendChild(card);
        });
    };

    const cargar = async () => {
        estado.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando tus amigos...</div>';
        try {
            const todos = await obtenerUsuarios(false);
            // Excluimos la propia cuenta del usuario logueado
            jugadores = todos.filter(j => String(j.id) !== String(usuario.id));
            renderizar();
        } catch (err) {
            estado.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(err.message)}</p></div>`;
        }
    };

    inputBusqueda?.addEventListener('input', renderizar);
    btnMisAmigos?.addEventListener('click', () => {
        modoVista = 'amigos';
        renderizar();
    });
    btnExplorar?.addEventListener('click', () => {
        modoVista = 'explorar';
        renderizar();
    });

    cargar();
});
