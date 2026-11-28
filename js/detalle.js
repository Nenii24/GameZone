/*
 * Lógica de la página de Detalles (pages/detalle.html)
 * Lee ?tipo=torneo&id=N o ?tipo=clip&id=N desde la URL, consulta la API
 * correspondiente con fetch() y muestra toda la información detallada.
 */
import { BASE_RUTA, obtenerTorneoPorId, obtenerClipPorId, darLikeClip } from './api.js';
import {
    inicializarUIComun,
    requerirSesionUI,
    escaparHtml,
    formatearFecha,
    mostrarAlerta,
    obtenerFavoritos,
    guardarFavoritos
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    inicializarUIComun();

    const contenedor = document.getElementById('contenedor-detalle');
    const encabezado = document.getElementById('detalle-encabezado');

    const params = new URLSearchParams(window.location.search);
    const tipo = params.get('tipo') || 'torneo';
    const id = params.get('id');

    if (!id) {
        contenedor.innerHTML = `
            <div class="torneos-api__error">
                <p>⚠️ No se especificó ningún elemento para consultar.</p>
                <a href="../index.html" class="torneos-form__btn">Volver al inicio</a>
            </div>
        `;
        return;
    }

    try {
        if (tipo === 'clip') {
            const clip = await obtenerClipPorId(id);
            const esVideo = clip.tipo === 'clip' || Boolean(clip.video_url);
            const esConImagen = !esVideo && (Boolean(clip.tiene_imagen) || Boolean(clip.imagen_url));
            const clasificacionTexto = esVideo
                ? '🎬 Clip (Video)'
                : (esConImagen ? '🖼️ Post con imagen' : '📝 Post (Solo texto)');

            encabezado.textContent = `${esVideo ? 'Clip' : 'Post'}: ${clip.titulo}`;

            let mediaHtml = '';
            if (clip.video_url) {
                const rutaVideo = `${BASE_RUTA}${clip.video_url}`;
                mediaHtml = `<video class="tarjeta-video__player" controls>
                        <source src="${escaparHtml(rutaVideo)}" type="video/mp4">
                   </video>`;
            } else if (clip.imagen_url) {
                const rutaImg = `${BASE_RUTA}${clip.imagen_url}`;
                mediaHtml = `<img class="detalle-card__imagen" src="${escaparHtml(rutaImg)}" alt="${escaparHtml(clip.titulo)}">`;
            }

            contenedor.innerHTML = `
                <article class="detalle-card">
                    <div class="detalle-card__cabecera">
                        <div>
                            <span class="registro-card__tag">${clasificacionTexto}</span>
                            <h2>${escaparHtml(clip.titulo)}</h2>
                        </div>
                        <span class="tarjeta-torneo__badge">ID #${escaparHtml(clip.id)}</span>
                    </div>

                    ${mediaHtml}

                    <p class="detalle-card__descripcion">${escaparHtml(clip.descripcion)}</p>

                    <div class="detalle-meta-grid">
                        <div class="detalle-meta-item">
                            <span>Clasificación</span>
                            <strong>${clasificacionTexto}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Juego</span>
                            <strong>${escaparHtml(clip.juego)}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Autor</span>
                            <strong>${escaparHtml(clip.autor)}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Fecha de publicación</span>
                            <strong>${escaparHtml(formatearFecha(clip.fecha_creacion))}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Me gusta</span>
                            <strong id="detalle-likes">❤️ ${escaparHtml(clip.likes)}</strong>
                        </div>
                    </div>

                    <div class="detalle-acciones">
                        <button type="button" class="torneos-form__btn" id="btn-like-detalle">❤️ Dar Me gusta</button>
                        <a href="clips.html" class="tarjeta-torneo__btn-detalle">← Volver al feed</a>
                    </div>
                </article>
            `;

            document.getElementById('btn-like-detalle')?.addEventListener('click', async () => {
                if (!requerirSesionUI('dar me gusta a un clip')) return;
                try {
                    const act = await darLikeClip(clip.id);
                    document.getElementById('detalle-likes').textContent = `❤️ ${act.likes}`;
                } catch (err) {
                    mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Aceptar' });
                }
            });
        } else {
            const torneo = await obtenerTorneoPorId(id);
            encabezado.textContent = `Torneo: ${torneo.titulo}`;
            const esFav = obtenerFavoritos().includes(torneo.id);
            const rutaImg = `${BASE_RUTA}${torneo.imagen || 'assets/img/over.jpg'}`;

            contenedor.innerHTML = `
                <article class="detalle-card">
                    <div class="detalle-card__cabecera">
                        <div>
                            <span class="registro-card__tag">${escaparHtml(torneo.juego)}</span>
                            <h2>${escaparHtml(torneo.titulo)}</h2>
                        </div>
                        <span class="tarjeta-torneo__badge">Torneo #${escaparHtml(torneo.id)}</span>
                    </div>

                    <img class="detalle-card__imagen" src="${escaparHtml(rutaImg)}" alt="${escaparHtml(torneo.titulo)}">

                    <p class="detalle-card__descripcion">${escaparHtml(torneo.descripcion || 'Torneo oficial organizado en UltiHub.')}</p>

                    <div class="detalle-meta-grid">
                        <div class="detalle-meta-item">
                            <span>Fecha</span>
                            <strong>📅 ${escaparHtml(formatearFecha(torneo.fecha))}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Cupos disponibles</span>
                            <strong>👥 ${escaparHtml(torneo.cupos)} participantes</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Plataforma</span>
                            <strong>🎮 ${escaparHtml(torneo.plataforma)}</strong>
                        </div>
                        <div class="detalle-meta-item">
                            <span>Premio</span>
                            <strong>🏅 ${escaparHtml(torneo.premio || 'Por definir')}</strong>
                        </div>
                    </div>

                    <div class="detalle-acciones">
                        <button type="button" class="torneos-form__btn" id="btn-inscribir-detalle">Inscribirse al torneo</button>
                        <button type="button" class="tarjeta-torneo__btn-detalle" id="btn-fav-detalle">
                            ${esFav ? '★ Guardado en favoritos' : '☆ Guardar en favoritos'}
                        </button>
                        <a href="torneos.html" class="tarjeta-torneo__btn-detalle">← Volver a Torneos</a>
                    </div>
                </article>
            `;

            document.getElementById('btn-inscribir-detalle')?.addEventListener('click', () => {
                if (!requerirSesionUI('inscribirte a un torneo')) return;
                mostrarAlerta({
                    title: `¿Confirmar inscripción a ${torneo.titulo}?`,
                    text: `Fecha: ${formatearFecha(torneo.fecha)} • Plataforma: ${torneo.plataforma}`,
                    showCancelButton: true,
                    confirmButtonText: 'Sí, inscribirme',
                    cancelButtonText: 'Cancelar'
                }).then(res => {
                    if (res.isConfirmed) {
                        mostrarAlerta({
                            title: '¡Inscripción confirmada!',
                            text: `Te esperamos en "${torneo.titulo}".`,
                            confirmButtonText: 'Aceptar'
                        });
                    }
                });
            });

            document.getElementById('btn-fav-detalle')?.addEventListener('click', (e) => {
                if (!requerirSesionUI('guardar torneos en favoritos')) return;
                let favs = obtenerFavoritos();
                const existe = favs.includes(torneo.id);
                favs = existe ? favs.filter(x => x !== torneo.id) : [...favs, torneo.id];
                guardarFavoritos(favs);
                e.currentTarget.textContent = !existe ? '★ Guardado en favoritos' : '☆ Guardar en favoritos';
            });
        }
    } catch (error) {
        contenedor.innerHTML = `
            <div class="torneos-api__error">
                <p>⚠️ ${escaparHtml(error.message)}</p>
                <a href="../index.html" class="torneos-form__btn">Volver al inicio</a>
            </div>
        `;
    }
});
