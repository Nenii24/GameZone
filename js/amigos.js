/*
 * Lógica de la página de Amigos (pages/amigos.html)
 * - Si NO hay sesión iniciada: muestra un aviso centrado invitando a iniciar sesión.
 * - Si SÍ hay sesión iniciada: muestra por defecto los amigos agregados del usuario
 *   y permite alternar a "Buscar jugadores" para agregar o quitar amigos (con confirmación).
 */
import { BASE_RUTA, obtenerUsuarios } from './api.js';
import {
    inicializarUIComun,
    escaparHtml,
    formatearNombrePlataforma,
    renderizarIconosPlataforma,
    mostrarAlerta,
    mostrarToast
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
    let modoVista = 'amigos';

    const leerMisAmigos = () => {
        try {
            const guardado = localStorage.getItem(claveStorage);
            if (guardado !== null) {
                return JSON.parse(guardado);
            }
            return [];
        } catch (_) {
            return [];
        }
    };

    const guardarMisAmigos = (ids) => {
        localStorage.setItem(claveStorage, JSON.stringify(ids));
    };

    const renderizar = () => {
        const misAmigos = leerMisAmigos();
        const filtro = (inputBusqueda?.value || '').toLowerCase().trim();

        btnMisAmigos.textContent = `Seguidos (${misAmigos.length})`;
        btnMisAmigos.classList.toggle('activo', modoVista === 'amigos');
        btnMisAmigos.setAttribute('aria-pressed', String(modoVista === 'amigos'));
        btnExplorar.classList.toggle('activo', modoVista === 'explorar');
        btnExplorar.setAttribute('aria-pressed', String(modoVista === 'explorar'));
        tituloSeccion.textContent = modoVista === 'amigos' ? 'Seguidos' : 'Buscar jugadores en UltiHub';

        const visibles = jugadores.filter(j => {
            if (modoVista === 'amigos' && !misAmigos.includes(j.id)) return false;
            const platLegible = formatearNombrePlataforma(j.plataforma);
            if (filtro && !`${j.gamertag} ${platLegible} ${j.juego_actual}`.toLowerCase().includes(filtro)) return false;
            return true;
        });

        contenedor.innerHTML = '';

        if (visibles.length === 0) {
            estado.innerHTML = `<div class="torneos-api__cargando">${
                modoVista === 'amigos'
                    ? 'Aún no sigues a ningún jugador. Pulsa "Buscar jugadores" para empezar a seguir a alguien.'
                    : 'No se encontraron jugadores con esa búsqueda.'
            }</div>`;
            return;
        }

        estado.innerHTML = '';

        visibles.forEach(jugador => {
            const esAmigo = misAmigos.includes(jugador.id);
            const inicial = (jugador.gamertag || 'G').trim().charAt(0).toUpperCase();
            const avatarHtml = jugador.avatar_url
                ? `<img class="amigo-avatar" src="${escaparHtml(`${BASE_RUTA}${jugador.avatar_url}`)}" alt="" aria-hidden="true" loading="lazy">`
                : `<span class="amigo-avatar amigo-avatar--inicial" aria-hidden="true">${escaparHtml(inicial)}</span>`;

            const card = document.createElement('article');
            card.className = 'tarjeta-amigo';
            card.innerHTML = `
                <div class="tarjeta-amigo__cabecera">
                    <div class="amigo-identidad">
                        ${avatarHtml}
                        <h3>${escaparHtml(jugador.gamertag)}</h3>
                    </div>
                </div>
                <ul class="tarjeta-torneo__detalles">
                    <li>${renderizarIconosPlataforma(jugador.plataforma || 'PC')}</li>
                    <li>Actividad: ${escaparHtml(jugador.juego_actual || 'UltiHub')}</li>
                </ul>
                <button type="button" class="${esAmigo ? 'tarjeta-torneo__btn-detalle' : 'tarjeta-torneo__btn-inscribir'} btn-toggle-amigo">
                    ${esAmigo ? '✓ Siguiendo (Dejar de seguir)' : '+ Seguir'}
                </button>
            `;

            card.querySelector('.btn-toggle-amigo')?.addEventListener('click', async () => {
                let lista = leerMisAmigos();
                const yaEra = lista.includes(jugador.id);

                if (yaEra) {
                    const conf = await mostrarAlerta({
                        title: `¿Dejar de seguir a ${jugador.gamertag}?`,
                        text: 'Podrás volver a seguirlo más adelante desde "Buscar jugadores".',
                        showCancelButton: true,
                        confirmButtonText: 'Sí, dejar de seguir',
                        cancelButtonText: 'Cancelar'
                    });
                    if (!conf.isConfirmed) return;
                    lista = lista.filter(id => id !== jugador.id);
                } else {
                    lista = [...lista, jugador.id];
                }

                guardarMisAmigos(lista);
                renderizar();

                mostrarToast(
                    yaEra ? `Dejaste de seguir a ${jugador.gamertag}.` : `Ahora sigues a ${jugador.gamertag}.`,
                    yaEra ? 'info' : 'success'
                );
            });

            contenedor.appendChild(card);
        });
    };

    const cargar = async () => {
        estado.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando jugadores seguidos...</div>';
        try {
            const todos = await obtenerUsuarios(false);
            jugadores = todos.filter(j => String(j.id) !== String(usuario.id));
            renderizar();
        } catch (err) {
            estado.innerHTML = `<div class="torneos-api__error">
                <p>⚠️ ${escaparHtml(err.message)}</p>
                <button type="button" class="torneos-api__btn-reintentar" id="btn-reintentar-amigos">↻ Reintentar</button>
            </div>`;
            document.getElementById('btn-reintentar-amigos')?.addEventListener('click', cargar);
        }
    };

    inputBusqueda?.addEventListener('input', renderizar);
    inputBusqueda?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            inputBusqueda.value = '';
            renderizar();
        }
    });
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
