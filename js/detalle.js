/*
 * Lógica de la página de Detalles (pages/detalle.html)
 * Lee ?tipo=torneo&id=N o ?tipo=clip&id=N desde la URL, consulta la API
 * correspondiente con fetch(), permite inscribirse/likear/eliminar propio y volver al origen.
 */
import {
    BASE_RUTA,
    obtenerTorneoPorId,
    obtenerClipPorId,
    darLikeClip,
    eliminarClip,
    alternarInscripcionTorneo
} from './api.js';
import { crearPanelComentarios } from './comentarios.js';
import {
    inicializarUIComun,
    requerirSesionUI,
    escaparHtml,
    renderizarIconosPlataforma,
    renderizarAvatarUsuario,
    formatearFecha,
    mostrarAlerta,
    mostrarToast,
    guardarMensajeFlash,
    obtenerFavoritos,
    guardarFavoritos
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    const contenedor = document.getElementById('contenedor-detalle');
    const encabezado = document.getElementById('detalle-encabezado');
    const btnVolverHeader = document.getElementById('btn-volver-header');
    const btnVolverMovil = document.getElementById('btn-volver-movil');

    const params = new URLSearchParams(window.location.search);
    const tipo = params.get('tipo') || 'torneo';
    const id = params.get('id');

    const configurarBotonVolver = () => {
        let destino = tipo === 'clip' ? 'clips.html' : 'torneos.html';
        let texto = tipo === 'clip' ? '← Volver al feed' : '← Volver a Torneos';
        try {
            if (document.referrer) {
                const refUrl = new URL(document.referrer);
                if (
                    refUrl.origin === window.location.origin &&
                    !refUrl.pathname.includes('login.html') &&
                    !refUrl.pathname.includes('registro.html')
                ) {
                    destino = `${refUrl.pathname}${refUrl.search}`;
                    texto = refUrl.pathname.endsWith('index.html') || refUrl.pathname.endsWith('/')
                        ? '← Volver al inicio'
                        : texto;
                }
            }
        } catch (_) {
            // Mantiene el destino lógico por defecto
        }

        if (btnVolverHeader) {
            btnVolverHeader.href = destino;
            btnVolverHeader.textContent = texto;
        }
        if (btnVolverMovil) {
            btnVolverMovil.href = destino;
        }
    };

    configurarBotonVolver();

    if (!id) {
        contenedor.innerHTML = `
            <div class="torneos-api__error">
                <p>⚠️ No se especificó ningún elemento para consultar.</p>
                <a href="../index.html" class="torneos-form__btn">Volver al inicio</a>
            </div>
        `;
        return;
    }

    const cargarDetalle = async () => {
        contenedor.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando información...</div>';
        try {
            if (tipo === 'clip') {
                const clip = await obtenerClipPorId(id);
                const esVideo = clip.tipo === 'clip' || Boolean(clip.video_url);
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

                const esAutor = Boolean(
                    usuario && (
                        usuario.rol === 'admin' ||
                        (clip.autor_id !== null && clip.autor_id !== undefined && String(clip.autor_id) === String(usuario.id)) ||
                        String(clip.autor || '').trim().toLowerCase() === String(usuario.gamertag || '').trim().toLowerCase()
                    )
                );

                contenedor.innerHTML = `
                    <article class="detalle-card">
                        <div class="detalle-card__cabecera">
                            <div>
                                <span class="registro-card__tag">${escaparHtml(clip.juego)}</span>
                                <h2>${escaparHtml(clip.titulo)}</h2>
                            </div>
                        </div>

                        ${mediaHtml}

                        <p class="detalle-card__descripcion">${escaparHtml(clip.descripcion)}</p>

                        <div class="detalle-meta-grid">
                            <div class="detalle-meta-item">
                                <span>Juego</span>
                                <strong>${escaparHtml(clip.juego)}</strong>
                            </div>
                            <div class="detalle-meta-item">
                                <span>Autor</span>
                                <div class="amigo-identidad">
                                    ${renderizarAvatarUsuario(clip.autor_avatar, clip.autor, 'amigo-avatar')}
                                    <strong>${escaparHtml(clip.autor)}</strong>
                                </div>
                            </div>
                            <div class="detalle-meta-item">
                                <span>Fecha de publicación</span>
                                <strong>${escaparHtml(formatearFecha(clip.fecha_creacion))}</strong>
                            </div>
                            <div class="detalle-meta-item">
                                <span>Me gusta</span>
                                <strong id="detalle-likes">${clip.usuario_dio_like ? '♥' : '♡'} ${escaparHtml(clip.likes)}</strong>
                            </div>
                        </div>

                        <div class="detalle-acciones">
                            <button type="button" class="tarjeta-torneo__btn-detalle btn-like ${clip.usuario_dio_like ? 'activo' : ''}" id="btn-like-detalle" aria-pressed="${Boolean(clip.usuario_dio_like)}">${clip.usuario_dio_like ? '♥ Te gusta' : '♡ Dar Me gusta'}</button>
                            ${esAutor ? '<button type="button" class="btn-peligro-secundario" id="btn-eliminar-detalle">Eliminar publicación</button>' : ''}
                            <a href="clips.html" class="tarjeta-torneo__btn-detalle">← Volver al feed</a>
                        </div>

                        <div id="contenedor-comentarios" class="detalle-comentarios"></div>
                    </article>
                `;

                document.getElementById('contenedor-comentarios')?.appendChild(
                    crearPanelComentarios({
                        publicacionId: clip.id,
                        cantidadInicial: clip.comentarios_count,
                        abierto: true
                    })
                );

                document.getElementById('btn-like-detalle')?.addEventListener('click', async (e) => {
                    if (!requerirSesionUI('dar me gusta a un clip')) return;
                    const btn = e.currentTarget;
                    btn.disabled = true;
                    try {
                        const act = await darLikeClip(clip.id);
                        clip.likes = act.likes;
                        clip.usuario_dio_like = Boolean(act.usuario_dio_like);
                        btn.classList.toggle('activo', clip.usuario_dio_like);
                        btn.setAttribute('aria-pressed', String(clip.usuario_dio_like));
                        btn.textContent = clip.usuario_dio_like ? '♥ Te gusta' : '♡ Dar Me gusta';
                        document.getElementById('detalle-likes').textContent = `${clip.usuario_dio_like ? '♥' : '♡'} ${clip.likes}`;
                    } catch (err) {
                        mostrarToast(err.message || 'No se pudo actualizar tu Me gusta.', 'error');
                    } finally {
                        btn.disabled = false;
                    }
                });

                document.getElementById('btn-eliminar-detalle')?.addEventListener('click', async () => {
                    const conf = await mostrarAlerta({
                        title: `¿Eliminar "${clip.titulo}"?`,
                        text: 'Esta acción eliminará la publicación de forma permanente.',
                        showCancelButton: true,
                        confirmButtonText: 'Sí, eliminar',
                        cancelButtonText: 'Cancelar'
                    });
                    if (!conf.isConfirmed) return;

                    try {
                        await eliminarClip(clip.id);
                        guardarMensajeFlash('Publicación eliminada correctamente.');
                        window.location.href = 'clips.html';
                    } catch (err) {
                        mostrarAlerta({ title: 'No se pudo eliminar', text: err.message, confirmButtonText: 'Entendido' });
                    }
                });
            } else {
                let torneo = await obtenerTorneoPorId(id);
                encabezado.textContent = `Torneo: ${torneo.titulo}`;

                const renderizarDetalleTorneo = () => {
                    const esFav = obtenerFavoritos().includes(torneo.id);
                    const rutaImg = `${BASE_RUTA}${torneo.imagen || 'assets/img/over.jpg'}`;
                    const inscritosCount = Number(torneo.inscritos_count || 0);
                    const estaInscrito = Boolean(torneo.usuario_inscrito);
                    const estaLleno = !estaInscrito && inscritosCount >= Number(torneo.cupos);

                    const textoBtn = estaInscrito
                        ? '✓ Inscrito (Cancelar registro)'
                        : (estaLleno ? 'Cupos llenos' : 'Inscribirse al torneo');
                    const claseBtn = estaInscrito
                        ? 'torneos-form__btn tarjeta-torneo__btn-inscribir--inscrito'
                        : 'torneos-form__btn';

                    contenedor.innerHTML = `
                        <article class="detalle-card">
                            <div class="detalle-card__cabecera">
                                <div>
                                    <span class="registro-card__tag">${escaparHtml(torneo.juego)}</span>
                                    <h2>${escaparHtml(torneo.titulo)}</h2>
                                </div>
                                ${estaInscrito ? '<span class="tarjeta-torneo__badge tarjeta-torneo__badge--inscrito">✓ Registrado</span>' : ''}
                            </div>

                            <img class="detalle-card__imagen" src="${escaparHtml(rutaImg)}" alt="${escaparHtml(torneo.titulo)}">

                            <p class="detalle-card__descripcion">${escaparHtml(torneo.descripcion || 'Torneo oficial organizado en UltiHub.')}</p>

                            <div class="detalle-meta-grid">
                                <div class="detalle-meta-item">
                                    <span>Fecha</span>
                                    <strong>${escaparHtml(formatearFecha(torneo.fecha))}</strong>
                                </div>
                                <div class="detalle-meta-item">
                                    <span>Cupos e inscritos</span>
                                    <strong>${escaparHtml(inscritosCount)}/${escaparHtml(torneo.cupos)} inscritos</strong>
                                </div>
                                <div class="detalle-meta-item">
                                    <span>Plataforma</span>
                                    <strong>${renderizarIconosPlataforma(torneo.plataforma)}</strong>
                                </div>
                                <div class="detalle-meta-item">
                                    <span>Premio</span>
                                    <strong>${escaparHtml(torneo.premio || 'Por definir')}</strong>
                                </div>
                            </div>

                            <div class="detalle-acciones">
                                <button type="button" class="${claseBtn}" id="btn-inscribir-detalle" ${estaLleno ? 'disabled' : ''}>${textoBtn}</button>
                                <button type="button" class="tarjeta-torneo__btn-detalle" id="btn-fav-detalle" aria-pressed="${esFav}">
                                    ${esFav ? '★ Guardado en favoritos' : '☆ Guardar en favoritos'}
                                </button>
                                <a href="torneos.html" class="tarjeta-torneo__btn-detalle">← Volver a Torneos</a>
                            </div>
                        </article>
                    `;

                    document.getElementById('btn-inscribir-detalle')?.addEventListener('click', async (e) => {
                        if (!requerirSesionUI('inscribirte a un torneo')) return;
                        const btn = e.currentTarget;
                        const confirmacion = await mostrarAlerta({
                            title: estaInscrito
                                ? `¿Cancelar registro en ${torneo.titulo}?`
                                : `¿Confirmar inscripción a ${torneo.titulo}?`,
                            text: estaInscrito
                                ? 'Se liberará tu lugar en este torneo.'
                                : `Fecha: ${formatearFecha(torneo.fecha)} • Plataforma: ${torneo.plataforma}`,
                            showCancelButton: true,
                            confirmButtonText: estaInscrito ? 'Sí, cancelar registro' : 'Sí, inscribirme',
                            cancelButtonText: 'Volver'
                        });

                        if (!confirmacion.isConfirmed) return;

                        btn.disabled = true;
                        btn.textContent = 'Procesando...';

                        try {
                            const res = await alternarInscripcionTorneo(torneo.id);
                            torneo = res.torneo;
                            renderizarDetalleTorneo();
                            mostrarToast(
                                res.accion === 'inscrito'
                                    ? `¡Inscripción confirmada en "${torneo.titulo}"!`
                                    : `Cancelaste tu registro en "${torneo.titulo}".`,
                                res.accion === 'inscrito' ? 'success' : 'info'
                            );
                        } catch (err) {
                            mostrarAlerta({ title: 'No se pudo completar', text: err.message, confirmButtonText: 'Entendido' });
                            renderizarDetalleTorneo();
                        }
                    });

                    document.getElementById('btn-fav-detalle')?.addEventListener('click', (e) => {
                        if (!requerirSesionUI('guardar torneos en favoritos')) return;
                        let favs = obtenerFavoritos();
                        const existe = favs.includes(torneo.id);
                        favs = existe ? favs.filter(x => x !== torneo.id) : [...favs, torneo.id];
                        guardarFavoritos(favs);
                        e.currentTarget.setAttribute('aria-pressed', String(!existe));
                        e.currentTarget.textContent = !existe ? '★ Guardado en favoritos' : '☆ Guardar en favoritos';
                        mostrarToast(
                            !existe ? `"${torneo.titulo}" guardado en favoritos.` : `Quitaste "${torneo.titulo}" de favoritos.`,
                            !existe ? 'success' : 'info'
                        );
                    });
                };

                renderizarDetalleTorneo();
            }
        } catch (error) {
            contenedor.innerHTML = `
                <div class="torneos-api__error">
                    <p>⚠️ ${escaparHtml(error.message)}</p>
                    <button type="button" class="torneos-api__btn-reintentar" id="btn-reintentar-detalle">↻ Reintentar</button>
                    <a href="../index.html" class="tarjeta-torneo__btn-detalle" style="margin-left:8px;">Volver al inicio</a>
                </div>
            `;
            document.getElementById('btn-reintentar-detalle')?.addEventListener('click', cargarDetalle);
        }
    };

    cargarDetalle();
});
