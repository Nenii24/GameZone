/*
 * Lógica de la página de Clips (pages/clips.html)
 * Permite subir archivos de video reales (.mp4 / .webm) con FormData + fetch
 * y reproducirlos directamente con la etiqueta HTML5 <video controls>.
 */
import { BASE_RUTA, obtenerClips, subirClip, darLikeClip } from './api.js';
import { inicializarUIComun, escaparHtml, formatearFecha, mostrarAlerta } from './ui.js';
import { validarClip } from './validaciones.js';

document.addEventListener('DOMContentLoaded', () => {
    inicializarUIComun();

    const formClip = document.getElementById('form-clip');
    const mensajeForm = document.getElementById('mensaje-form-clip');
    const btnSubir = document.getElementById('btn-subir-clip');
    const contenedorClips = document.getElementById('contenedor-clips');
    const estadoClips = document.getElementById('estado-clips');
    const filtrosClips = document.getElementById('filtros-clips');
    const inputBusqueda = document.getElementById('busqueda-clips');

    let clips = [];
    let categoriaActiva = 'Todos';

    const mostrarMensaje = (texto, tipo) => {
        mensajeForm.textContent = texto;
        mensajeForm.className = texto ? `torneos-form__mensaje torneos-form__mensaje--${tipo}` : 'torneos-form__mensaje';
    };

    const renderizar = () => {
        const texto = (inputBusqueda?.value || '').toLowerCase().trim();
        const filtrados = texto
            ? clips.filter(c => `${c.titulo} ${c.descripcion} ${c.juego} ${c.autor}`.toLowerCase().includes(texto))
            : clips;

        contenedorClips.innerHTML = '';

        if (filtrados.length === 0) {
            estadoClips.innerHTML = '<div class="torneos-api__cargando">No hay clips disponibles en esta categoría.</div>';
            return;
        }

        estadoClips.innerHTML = '';

        filtrados.forEach(clip => {
            const rutaVideo = clip.video_url ? `${BASE_RUTA}${clip.video_url}` : '';
            const mediaHtml = rutaVideo
                ? `<video class="tarjeta-video__player" controls preload="metadata">
                        <source src="${escaparHtml(rutaVideo)}" type="video/mp4">
                        Tu navegador no soporta la etiqueta video.
                   </video>`
                : `<div class="tarjeta-video__sin-video">
                        <strong>🎬 Clip de ejemplo (${escaparHtml(clip.juego)})</strong>
                        <span>Usa el formulario de arriba para subir un archivo .mp4 o .webm real.</span>
                   </div>`;

            const tarjeta = document.createElement('article');
            tarjeta.className = 'tarjeta-video';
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
                    </div>
                </header>

                <div class="tarjeta-video__media">${mediaHtml}</div>

                <div class="tarjeta-video__footer">
                    <span class="tarjeta-video__tag">${escaparHtml(clip.juego)} • ${escaparHtml(clip.categoria)}</span>
                    <div class="tarjeta-torneo__acciones">
                        <button type="button" class="tarjeta-torneo__btn-detalle btn-like">❤️ ${escaparHtml(clip.likes)}</button>
                        <a href="detalle.html?tipo=clip&id=${encodeURIComponent(clip.id)}" class="tarjeta-torneo__btn-detalle">Ver detalle</a>
                    </div>
                </div>
            `;

            tarjeta.querySelector('.btn-like')?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                try {
                    const actualizado = await darLikeClip(clip.id);
                    clip.likes = actualizado.likes;
                    btn.textContent = `❤️ ${clip.likes}`;
                } catch (err) {
                    console.error(err);
                } finally {
                    btn.disabled = false;
                }
            });

            contenedorClips.appendChild(tarjeta);
        });
    };

    const cargarClips = async () => {
        estadoClips.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando clips...</div>';
        try {
            clips = await obtenerClips(categoriaActiva);
            renderizar();
        } catch (err) {
            estadoClips.innerHTML = `<div class="torneos-api__error"><p>⚠️ ${escaparHtml(err.message)}</p></div>`;
        }
    };

    formClip?.addEventListener('submit', async (e) => {
        e.preventDefault();
        mostrarMensaje('', '');

        const titulo = document.getElementById('clip-titulo').value.trim();
        const juego = document.getElementById('clip-juego').value.trim();
        const categoria = document.getElementById('clip-categoria').value;
        const descripcion = document.getElementById('clip-descripcion').value.trim();
        const archivoVideo = document.getElementById('clip-video').files[0] || null;

        const errorValidacion = validarClip({ titulo, descripcion, juego }, archivoVideo, true);
        if (errorValidacion) {
            mostrarMensaje(errorValidacion, 'error');
            return;
        }

        // Usamos FormData porque estamos enviando un archivo binario de video
        const formData = new FormData();
        formData.append('titulo', titulo);
        formData.append('juego', juego);
        formData.append('categoria', categoria);
        formData.append('descripcion', descripcion);
        formData.append('video', archivoVideo);

        btnSubir.disabled = true;
        btnSubir.textContent = 'Subiendo video...';

        try {
            const nuevoClip = await subirClip(formData);
            formClip.reset();
            mostrarMensaje(`✅ Clip "${nuevoClip.titulo}" subido correctamente.`, 'exito');
            await cargarClips();
            mostrarAlerta({
                toast: true,
                position: 'bottom-end',
                title: '🎬 Video publicado en UltiHub',
                showConfirmButton: false,
                timer: 2000
            });
        } catch (err) {
            mostrarMensaje(`⚠️ ${err.message}`, 'error');
        } finally {
            btnSubir.disabled = false;
            btnSubir.textContent = 'Publicar clip';
        }
    });

    filtrosClips?.addEventListener('click', (e) => {
        const btn = e.target.closest('.comunidad__btn');
        if (!btn) return;
        filtrosClips.querySelectorAll('.comunidad__btn').forEach(b => b.classList.remove('comunidad__btn--activo'));
        btn.classList.add('comunidad__btn--activo');
        categoriaActiva = btn.dataset.categoria || 'Todos';
        cargarClips();
    });

    inputBusqueda?.addEventListener('input', renderizar);

    cargarClips();
});
