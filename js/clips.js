/*
 * Lógica del Feed Social de Clips y Posts (pages/clips.html)
 * Muestra solo el feed deslizable; el botón [+] de arriba a la derecha
 * verifica sesión y dirige a pages/crear-publicacion.html.
 * Soporta filtrado automático por clasificación: Clip, Post con imagen y Post solo texto.
 */
import { BASE_RUTA, obtenerClips, darLikeClip } from './api.js';
import { inicializarUIComun, requerirSesionUI, escaparHtml, renderizarAvatarUsuario, formatearFecha } from './ui.js';
import { crearPanelComentarios } from './comentarios.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    const contenedorClips = document.getElementById('contenedor-clips');
    const estadoClips = document.getElementById('estado-clips');
    const btnMisPublicaciones = document.getElementById('btn-mis-publicaciones');
    const btnAbrirFiltro = document.getElementById('btn-abrir-filtro');
    const menuFiltro = document.getElementById('menu-filtro');
    const filtroDropdown = document.getElementById('filtro-dropdown');
    const inputBusqueda = document.getElementById('busqueda-clips');
    const btnIrCrear = document.getElementById('btn-ir-crear');

    let publicaciones = [];
    let filtroActivo = 'todos';
    let soloMios = false;

    if (usuario && btnMisPublicaciones) {
        btnMisPublicaciones.style.display = 'inline-flex';
    }

    const esPublicacionPropia = (item) => {
        if (!usuario) return false;
        if (item.autor_id !== null && item.autor_id !== undefined && String(item.autor_id) === String(usuario.id)) {
            return true;
        }
        return String(item.autor || '').trim().toLowerCase() === String(usuario.gamertag || '').trim().toLowerCase();
    };

    // Botón cuadrado [+] arriba a la derecha: solo permite pasar si tiene sesión iniciada
    btnIrCrear?.addEventListener('click', () => {
        if (!requerirSesionUI('crear una publicación o clip')) return;
        window.location.href = 'crear-publicacion.html';
    });

    const renderizar = () => {
        const texto = (inputBusqueda?.value || '').toLowerCase().trim();
        let filtradas = publicaciones;

        if (soloMios) {
            filtradas = filtradas.filter(esPublicacionPropia);
        }

        if (texto) {
            filtradas = filtradas.filter(c =>
                `${c.titulo} ${c.descripcion} ${c.juego} ${c.autor}`.toLowerCase().includes(texto)
            );
        }

        if (btnMisPublicaciones && usuario) {
            const totalMios = publicaciones.filter(esPublicacionPropia).length;
            btnMisPublicaciones.textContent = `Mis publicaciones (${totalMios})`;
            btnMisPublicaciones.classList.toggle('activo', soloMios);
        }

        contenedorClips.innerHTML = '';

        if (filtradas.length === 0) {
            estadoClips.innerHTML = `<div class="torneos-api__cargando">${
                soloMios
                    ? 'Aún no has subido ninguna publicación con este filtro. Pulsa el botón + para crear una.'
                    : 'No hay publicaciones con este filtro.'
            }</div>`;
            return;
        }

        estadoClips.innerHTML = '';

        filtradas.forEach(item => {
            let mediaHtml = '';

            if (item.video_url) {
                const rutaVideo = `${BASE_RUTA}${item.video_url}`;
                mediaHtml = `
                    <div class="tarjeta-video__media">
                        <video class="tarjeta-video__player" controls preload="metadata">
                            <source src="${escaparHtml(rutaVideo)}" type="video/mp4">
                            Tu navegador no soporta la etiqueta video.
                        </video>
                    </div>
                `;
            } else if (item.imagen_url) {
                const rutaImg = `${BASE_RUTA}${item.imagen_url}`;
                mediaHtml = `
                    <div class="tarjeta-post__media">
                        <img class="tarjeta-post__imagen" src="${escaparHtml(rutaImg)}" alt="${escaparHtml(item.titulo)}" loading="lazy">
                    </div>
                `;
            }

            const esSoloTexto = !item.video_url && !item.imagen_url;
            const tarjeta = document.createElement('article');
            tarjeta.className = esSoloTexto
                ? 'tarjeta-video tarjeta-feed tarjeta-video--texto'
                : 'tarjeta-video tarjeta-feed';
            tarjeta.innerHTML = `
                <header class="tarjeta-video__header">
                    <div class="tarjeta-video__info">
                        <div class="feed-meta-superior">
                            <span class="tarjeta-video__tag">${escaparHtml(item.juego)}</span>
                        </div>
                        <h3 class="tarjeta-video__titulo">${escaparHtml(item.titulo)}</h3>
                        <p class="tarjeta-video__descripcion">${escaparHtml(item.descripcion)}</p>
                    </div>
                    <div class="tarjeta-video__autor">
                        <div class="autor__texto">
                            <span class="autor__nombre">${escaparHtml(item.autor)}</span>
                            <time class="autor__tiempo">${escaparHtml(formatearFecha(item.fecha_creacion))}</time>
                        </div>
                        ${renderizarAvatarUsuario(item.autor_avatar, item.autor, 'amigo-avatar')}
                    </div>
                </header>

                ${mediaHtml}

                <div class="tarjeta-video__footer">
                    <span class="autor__tiempo">${escaparHtml(item.categoria || 'Comunidad')}</span>
                    <div class="tarjeta-torneo__acciones">
                        <button type="button" class="tarjeta-torneo__btn-detalle btn-like ${item.usuario_dio_like ? 'activo' : ''}" title="${item.usuario_dio_like ? 'Quitar me gusta' : 'Dar me gusta'}">${item.usuario_dio_like ? '♥' : '♡'} ${escaparHtml(item.likes)}</button>
                    </div>
                </div>
            `;

            tarjeta.addEventListener('click', (e) => {
                if (e.target.closest('video, button, a, .comentarios')) return;
                window.location.href = `detalle.html?tipo=clip&id=${encodeURIComponent(item.id)}`;
            });

            tarjeta.querySelector('.btn-like')?.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!requerirSesionUI('dar me gusta a una publicación')) return;
                const btn = e.currentTarget;
                btn.disabled = true;
                try {
                    const actualizado = await darLikeClip(item.id);
                    item.likes = actualizado.likes;
                    item.usuario_dio_like = Boolean(actualizado.usuario_dio_like);
                    btn.classList.toggle('activo', item.usuario_dio_like);
                    btn.title = item.usuario_dio_like ? 'Quitar me gusta' : 'Dar me gusta';
                    btn.textContent = `${item.usuario_dio_like ? '♥' : '♡'} ${item.likes}`;
                } catch (err) {
                    console.error(err);
                } finally {
                    btn.disabled = false;
                }
            });

            tarjeta.appendChild(crearPanelComentarios({
                publicacionId: item.id,
                cantidadInicial: item.comentarios_count
            }));

            contenedorClips.appendChild(tarjeta);
        });
    };

    const cargarPublicaciones = async () => {
        estadoClips.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando feed...</div>';
        try {
            let filtrosApi = {};
            if (filtroActivo === 'clip') {
                filtrosApi = { tipo: 'clip' };
            } else if (filtroActivo === 'post-imagen') {
                filtrosApi = { tipo: 'post', con_imagen: 1 };
            } else if (filtroActivo === 'post-texto') {
                filtrosApi = { tipo: 'post', con_imagen: 0 };
            }
            publicaciones = await obtenerClips(filtrosApi);
            renderizar();
        } catch (err) {
            estadoClips.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(err.message)}</p></div>`;
        }
    };

    btnMisPublicaciones?.addEventListener('click', () => {
        soloMios = !soloMios;
        renderizar();
    });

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
        filtroActivo = opcion.dataset.filtro || 'todos';
        btnAbrirFiltro.textContent = `☰ ${opcion.dataset.etiqueta || 'Filtrar'}`;
        btnAbrirFiltro.classList.toggle('filtro-dropdown__btn--activo', filtroActivo !== 'todos');
        menuFiltro.hidden = true;
        btnAbrirFiltro.setAttribute('aria-expanded', 'false');
        cargarPublicaciones();
    });

    document.addEventListener('click', (e) => {
        if (filtroDropdown && menuFiltro && !filtroDropdown.contains(e.target)) {
            menuFiltro.hidden = true;
            btnAbrirFiltro?.setAttribute('aria-expanded', 'false');
        }
    });

    inputBusqueda?.addEventListener('input', renderizar);

    cargarPublicaciones();
});
