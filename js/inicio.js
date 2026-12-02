/*
 * Lógica de la página principal (index.html)
 * Carga dinámicamente los 2 módulos principales de la API: Torneos y Clips,
 * maneja favoritos en localStorage, likes, filtros y búsqueda en tiempo real.
 */
import { obtenerTorneos, obtenerClips, darLikeClip, alternarInscripcionTorneo } from './api.js';
import { crearPanelComentarios } from './comentarios.js';
import {
    inicializarUIComun,
    requerirSesionUI,
    escaparHtml,
    renderizarIconosPlataforma,
    renderizarAvatarUsuario,
    formatearFecha,
    mostrarAlerta,
    obtenerFavoritos,
    guardarFavoritos
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    await inicializarUIComun();

    const contenedorTorneos = document.getElementById('contenedor-torneos');
    const estadoTorneos = document.getElementById('estado-torneos');
    const btnSoloFavoritos = document.getElementById('btn-solo-favoritos');
    const btnRecargarTorneos = document.getElementById('btn-recargar-torneos');

    const contenedorClips = document.getElementById('contenedor-clips');
    const estadoClips = document.getElementById('estado-clips');
    const btnAbrirFiltro = document.getElementById('btn-abrir-filtro');
    const menuFiltro = document.getElementById('menu-filtro');
    const filtroDropdown = document.getElementById('filtro-dropdown');
    const inputBusqueda = document.getElementById('busqueda');

    let listaTorneos = [];
    let listaClips = [];
    let mostrarSoloFavoritos = false;
    let filtroClipsActivo = 'todos';
    let textoBusqueda = '';

    const calcularDiasRestantes = (fechaStr) => {
        if (typeof fechaStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
            return Number.POSITIVE_INFINITY;
        }
        const [anio, mes, dia] = fechaStr.split('-').map(Number);
        const ahora = new Date();
        const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
        const fechaTorneo = new Date(anio, mes - 1, dia);
        return Math.round((fechaTorneo - hoy) / 86400000);
    };

    // Ordena los torneos para mostrar en la fila principal los 5 más cercanos a cerrar respecto a hoy
    const obtenerTorneosProximosACerrar = (torneos, limite = 5) => {
        const conDias = torneos.map(t => ({
            ...t,
            _diasRestantes: calcularDiasRestantes(t.fecha)
        }));

        const vigentesConCupo = conDias
            .filter(t => t._diasRestantes >= 0 && Number(t.inscritos_count || 0) < Number(t.cupos))
            .sort((a, b) => a._diasRestantes - b._diasRestantes);

        const vigentesLlenos = conDias
            .filter(t => t._diasRestantes >= 0 && Number(t.inscritos_count || 0) >= Number(t.cupos))
            .sort((a, b) => a._diasRestantes - b._diasRestantes);

        const pasados = conDias
            .filter(t => t._diasRestantes < 0)
            .sort((a, b) => b._diasRestantes - a._diasRestantes);

        return [...vigentesConCupo, ...vigentesLlenos, ...pasados].slice(0, limite);
    };

    const actualizarContadorFavoritos = () => {
        if (!btnSoloFavoritos) return;
        const total = obtenerFavoritos().length;
        btnSoloFavoritos.textContent = `★ Favoritos (${total})`;
        btnSoloFavoritos.classList.toggle('activo', mostrarSoloFavoritos);
    };

    const renderizarTorneos = () => {
        if (!contenedorTorneos || !estadoTorneos) return;

        const favoritos = obtenerFavoritos();
        let visibles = mostrarSoloFavoritos
            ? listaTorneos.filter(t => favoritos.includes(t.id))
            : listaTorneos;

        if (textoBusqueda) {
            visibles = visibles.filter(t =>
                `${t.titulo} ${t.juego} ${t.plataforma}`.toLowerCase().includes(textoBusqueda)
            );
        }

        // En la página principal mostramos los 5 torneos más cercanos a cerrar; el catálogo completo está en pages/torneos.html
        if (!textoBusqueda && !mostrarSoloFavoritos) {
            visibles = obtenerTorneosProximosACerrar(visibles, 5);
        }

        contenedorTorneos.innerHTML = '';
        actualizarContadorFavoritos();

        if (visibles.length === 0) {
            estadoTorneos.innerHTML = `<div class="torneos-api__cargando">${
                mostrarSoloFavoritos
                    ? 'Aún no tienes torneos guardados en favoritos.'
                    : 'No se encontraron torneos que coincidan.'
            }</div>`;
            return;
        }

        estadoTorneos.innerHTML = '';

        visibles.forEach(torneo => {
            const esFav = favoritos.includes(torneo.id);
            const fechaLegible = formatearFecha(torneo.fecha);
            const rutaBanner = torneo.imagen || 'assets/img/over.jpg';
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

            const tarjeta = document.createElement('article');
            tarjeta.className = 'tarjeta-torneo';
            tarjeta.title = `Ver detalles de ${torneo.titulo}`;
            tarjeta.innerHTML = `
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
                        <button type="button" class="tarjeta-torneo__btn-fav ${esFav ? 'favorito' : ''}" title="Guardar en favoritos">
                            ${esFav ? '★' : '☆'}
                        </button>
                    </div>
                </div>
            `;

            // Al pulsar la tarjeta del torneo abrimos su página de detalles
            tarjeta.addEventListener('click', () => {
                window.location.href = `pages/detalle.html?tipo=torneo&id=${encodeURIComponent(torneo.id)}`;
            });

            tarjeta.querySelector('.tarjeta-torneo__btn-inscribir')?.addEventListener('click', async (e) => {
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
                    confirmButtonText: estaInscrito ? 'Sí, cancelar registro' : 'Sí, inscribirme',
                    cancelButtonText: 'Volver'
                });

                if (!confirmacion.isConfirmed) return;

                try {
                    const res = await alternarInscripcionTorneo(torneo.id);
                    await cargarTorneos();
                    mostrarAlerta({
                        title: res.accion === 'inscrito' ? '¡Inscripción confirmada!' : 'Registro cancelado',
                        text: res.accion === 'inscrito'
                            ? `Tu lugar en "${torneo.titulo}" ha sido registrado.`
                            : `Cancelaste tu registro en "${torneo.titulo}".`,
                        confirmButtonText: 'Aceptar'
                    });
                } catch (err) {
                    mostrarAlerta({ title: 'No se pudo completar', text: err.message, confirmButtonText: 'Entendido' });
                }
            });

            tarjeta.querySelector('.tarjeta-torneo__btn-fav')?.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!requerirSesionUI('guardar torneos en favoritos')) return;
                let actuales = obtenerFavoritos();
                const yaExiste = actuales.includes(torneo.id);
                actuales = yaExiste
                    ? actuales.filter(id => id !== torneo.id)
                    : [...actuales, torneo.id];
                guardarFavoritos(actuales);
                renderizarTorneos();
            });

            contenedorTorneos.appendChild(tarjeta);
        });
    };

    const renderizarClips = () => {
        if (!contenedorClips || !estadoClips) return;

        let visibles = listaClips;
        if (textoBusqueda) {
            visibles = visibles.filter(c =>
                `${c.titulo} ${c.descripcion} ${c.juego} ${c.autor}`.toLowerCase().includes(textoBusqueda)
            );
        }

        contenedorClips.innerHTML = '';

        if (visibles.length === 0) {
            estadoClips.innerHTML = '<div class="torneos-api__cargando">No se encontraron clips en esta categoría.</div>';
            return;
        }

        estadoClips.innerHTML = '';

        visibles.forEach(clip => {
            let mediaHtml = '';
            if (clip.video_url) {
                mediaHtml = `<div class="tarjeta-video__media">
                        <video class="tarjeta-video__player" controls preload="metadata">
                            <source src="${escaparHtml(clip.video_url)}" type="video/mp4">
                            Tu navegador no soporta la reproducción de video HTML5.
                        </video>
                    </div>`;
            } else if (clip.imagen_url) {
                mediaHtml = `<div class="tarjeta-post__media">
                        <img class="tarjeta-post__imagen" src="${escaparHtml(clip.imagen_url)}" alt="${escaparHtml(clip.titulo)}" loading="lazy">
                    </div>`;
            }

            const esSoloTexto = !clip.video_url && !clip.imagen_url;
            const tarjeta = document.createElement('article');
            tarjeta.className = esSoloTexto ? 'tarjeta-video tarjeta-video--texto' : 'tarjeta-video';
            tarjeta.innerHTML = `
                <header class="tarjeta-video__header">
                    <div class="tarjeta-video__info">
                        <h3 class="tarjeta-video__titulo">${escaparHtml(clip.titulo)}</h3>
                        <p class="tarjeta-video__descripcion">${escaparHtml(clip.descripcion)}</p>
                    </div>
                    <div class="tarjeta-video__autor">
                        <div class="autor__texto">
                            <span class="autor__nombre">${escaparHtml(clip.autor)}</span>
                            <time class="autor__tiempo">${escaparHtml(formatearFecha(clip.fecha_creacion))}</time>
                        </div>
                        ${renderizarAvatarUsuario(clip.autor_avatar, clip.autor, 'amigo-avatar')}
                    </div>
                </header>

                ${mediaHtml}

                <div class="tarjeta-video__footer">
                    <span class="tarjeta-video__tag">${escaparHtml(clip.juego)} • ${escaparHtml(clip.categoria)}</span>
                    <div class="tarjeta-torneo__acciones">
                        <button type="button" class="tarjeta-torneo__btn-detalle btn-like ${clip.usuario_dio_like ? 'activo' : ''}" title="${clip.usuario_dio_like ? 'Quitar me gusta' : 'Dar me gusta'}">${clip.usuario_dio_like ? '♥' : '♡'} ${escaparHtml(clip.likes)}</button>
                    </div>
                </div>
            `;

            tarjeta.addEventListener('click', (e) => {
                if (e.target.closest('video, button, a, .comentarios')) return;
                window.location.href = `pages/detalle.html?tipo=clip&id=${encodeURIComponent(clip.id)}`;
            });

            tarjeta.querySelector('.btn-like')?.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!requerirSesionUI('dar me gusta a un clip')) return;
                const btn = e.currentTarget;
                btn.disabled = true;
                try {
                    const actualizado = await darLikeClip(clip.id);
                    clip.likes = actualizado.likes;
                    clip.usuario_dio_like = Boolean(actualizado.usuario_dio_like);
                    btn.classList.toggle('activo', clip.usuario_dio_like);
                    btn.title = clip.usuario_dio_like ? 'Quitar me gusta' : 'Dar me gusta';
                    btn.textContent = `${clip.usuario_dio_like ? '♥' : '♡'} ${clip.likes}`;
                } catch (err) {
                    console.error(err);
                } finally {
                    btn.disabled = false;
                }
            });

            tarjeta.appendChild(crearPanelComentarios({
                publicacionId: clip.id,
                cantidadInicial: clip.comentarios_count
            }));

            contenedorClips.appendChild(tarjeta);
        });
    };

    const cargarTorneos = async () => {
        estadoTorneos.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando torneos...</div>';
        try {
            listaTorneos = await obtenerTorneos();
            renderizarTorneos();
        } catch (error) {
            estadoTorneos.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(error.message)}</p></div>`;
        }
    };

    const cargarClips = async () => {
        estadoClips.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando publicaciones...</div>';
        try {
            let filtrosApi = {};
            if (filtroClipsActivo === 'clip') filtrosApi = { tipo: 'clip' };
            else if (filtroClipsActivo === 'post-imagen') filtrosApi = { tipo: 'post', con_imagen: 1 };
            else if (filtroClipsActivo === 'post-texto') filtrosApi = { tipo: 'post', con_imagen: 0 };

            listaClips = await obtenerClips(filtrosApi);
            renderizarClips();
        } catch (error) {
            estadoClips.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(error.message)}</p></div>`;
        }
    };

    btnSoloFavoritos?.addEventListener('click', () => {
        mostrarSoloFavoritos = !mostrarSoloFavoritos;
        renderizarTorneos();
    });

    btnRecargarTorneos?.addEventListener('click', cargarTorneos);

    btnAbrirFiltro?.addEventListener('click', (e) => {
        e.stopPropagation();
        const abierto = !menuFiltro.hidden;
        menuFiltro.hidden = abierto;
        btnAbrirFiltro.setAttribute('aria-expanded', String(!abierto));
    });

    menuFiltro?.addEventListener('click', (e) => {
        const opcion = e.target.closest('.filtro-dropdown__opcion');
        if (!opcion) return;
        menuFiltro.querySelectorAll('.filtro-dropdown__opcion').forEach(o => o.classList.remove('activo'));
        opcion.classList.add('activo');
        filtroClipsActivo = opcion.dataset.filtro || 'todos';
        btnAbrirFiltro.textContent = `☰ ${opcion.dataset.etiqueta || 'Filtrar'}`;
        btnAbrirFiltro.classList.toggle('filtro-dropdown__btn--activo', filtroClipsActivo !== 'todos');
        menuFiltro.hidden = true;
        btnAbrirFiltro.setAttribute('aria-expanded', 'false');
        cargarClips();
    });

    document.addEventListener('click', (e) => {
        if (filtroDropdown && menuFiltro && !filtroDropdown.contains(e.target)) {
            menuFiltro.hidden = true;
            btnAbrirFiltro?.setAttribute('aria-expanded', 'false');
        }
    });

    inputBusqueda?.addEventListener('input', () => {
        textoBusqueda = inputBusqueda.value.toLowerCase().trim();
        renderizarTorneos();
        renderizarClips();
    });

    inputBusqueda?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            inputBusqueda.value = '';
            textoBusqueda = '';
            renderizarTorneos();
            renderizarClips();
        }
    });

    cargarTorneos();
    cargarClips();
});
