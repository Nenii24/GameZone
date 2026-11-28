/*
 * Lógica de la página Crear Publicación (pages/crear-publicacion.html)
 * 1. Protege el acceso: solo usuarios con sesión iniciada pueden entrar.
 * 2. Por defecto publica solo texto (Post sin imagen).
 * 3. Permite abrir el selector de multimedia para subir una Imagen (Post con imagen)
 *    o un Video (Clip), mostrando vista previa y clasificación en vivo.
 */
import { subirClip } from './api.js';
import { inicializarUIComun, mostrarAlerta } from './ui.js';
import { validarPublicacion, clasificarArchivoLocal } from './validaciones.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    if (!usuario) {
        await mostrarAlerta({
            title: 'Inicia sesión para publicar',
            text: 'Debes iniciar sesión para poder crear posts o subir clips en UltiHub.',
            confirmButtonText: 'Ir al login'
        });
        window.location.href = 'login.html';
        return;
    }

    document.getElementById('crear-contenido').style.display = 'flex';

    const form = document.getElementById('form-publicacion');
    const badgeClasificacion = document.getElementById('badge-clasificacion');
    const btnToggleMedia = document.getElementById('btn-toggle-media');
    const panelMedia = document.getElementById('panel-media');
    const btnElegirImagen = document.getElementById('btn-elegir-imagen');
    const btnElegirVideo = document.getElementById('btn-elegir-video');
    const inputImagen = document.getElementById('input-imagen');
    const inputVideo = document.getElementById('input-video');
    const previewMedia = document.getElementById('preview-media');
    const previewNombre = document.getElementById('preview-nombre');
    const previewContenedor = document.getElementById('preview-contenedor');
    const btnQuitarMedia = document.getElementById('btn-quitar-media');
    const mensaje = document.getElementById('mensaje-publicacion');
    const btnPublicar = document.getElementById('btn-publicar');

    let archivoSeleccionado = null;
    let urlPreviewActiva = null;

    const mostrarMensaje = (texto, tipo) => {
        mensaje.textContent = texto;
        mensaje.className = texto ? `torneos-form__mensaje torneos-form__mensaje--${tipo}` : 'torneos-form__mensaje';
    };

    const limpiarPreview = () => {
        if (urlPreviewActiva) {
            URL.revokeObjectURL(urlPreviewActiva);
            urlPreviewActiva = null;
        }
        archivoSeleccionado = null;
        inputImagen.value = '';
        inputVideo.value = '';
        previewContenedor.innerHTML = '';
        previewMedia.style.display = 'none';
        actualizarBadgeClasificacion();
    };

    // Actualiza en tiempo real la etiqueta según si hay texto, imagen o video
    const actualizarBadgeClasificacion = () => {
        const info = clasificarArchivoLocal(archivoSeleccionado);
        badgeClasificacion.textContent = info.etiqueta;
        badgeClasificacion.className = 'badge-tipo';
        if (info.tipo === 'clip') {
            badgeClasificacion.classList.add('badge-tipo--clip');
        } else if (info.tieneImagen) {
            badgeClasificacion.classList.add('badge-tipo--imagen');
        } else {
            badgeClasificacion.classList.add('badge-tipo--texto');
        }
    };

    const manejarArchivoElegido = (archivo) => {
        mostrarMensaje('', '');
        if (!archivo) return;

        const info = clasificarArchivoLocal(archivo);
        if (info.tipo === 'invalido') {
            mostrarMensaje('⚠️ Formato no permitido. Usa imagen (.jpg, .png, .webp) o video (.mp4, .webm).', 'error');
            limpiarPreview();
            return;
        }

        if (urlPreviewActiva) URL.revokeObjectURL(urlPreviewActiva);
        archivoSeleccionado = archivo;
        urlPreviewActiva = URL.createObjectURL(archivo);

        previewNombre.textContent = `${archivo.name} (${(archivo.size / (1024 * 1024)).toFixed(2)} MB)`;
        previewContenedor.innerHTML = '';

        if (info.tipo === 'clip') {
            const video = document.createElement('video');
            video.src = urlPreviewActiva;
            video.controls = true;
            video.className = 'tarjeta-video__player';
            previewContenedor.appendChild(video);
        } else {
            const img = document.createElement('img');
            img.src = urlPreviewActiva;
            img.alt = 'Vista previa de imagen';
            img.className = 'tarjeta-post__imagen';
            previewContenedor.appendChild(img);
        }

        previewMedia.style.display = 'flex';
        panelMedia.style.display = 'none';
        actualizarBadgeClasificacion();
    };

    btnToggleMedia?.addEventListener('click', () => {
        const abierto = panelMedia.style.display !== 'none';
        panelMedia.style.display = abierto ? 'none' : 'flex';
    });

    btnElegirImagen?.addEventListener('click', () => inputImagen.click());
    btnElegirVideo?.addEventListener('click', () => inputVideo.click());

    inputImagen?.addEventListener('change', () => {
        if (inputImagen.files[0]) {
            inputVideo.value = '';
            manejarArchivoElegido(inputImagen.files[0]);
        }
    });

    inputVideo?.addEventListener('change', () => {
        if (inputVideo.files[0]) {
            inputImagen.value = '';
            manejarArchivoElegido(inputVideo.files[0]);
        }
    });

    btnQuitarMedia?.addEventListener('click', limpiarPreview);

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        mostrarMensaje('', '');

        const titulo = document.getElementById('pub-titulo').value.trim();
        const juego = document.getElementById('pub-juego').value.trim();
        const categoria = document.getElementById('pub-categoria').value;
        const descripcion = document.getElementById('pub-descripcion').value.trim();

        const error = validarPublicacion({ titulo, descripcion, juego }, archivoSeleccionado);
        if (error) {
            mostrarMensaje(`⚠️ ${error}`, 'error');
            return;
        }

        const formData = new FormData();
        formData.append('titulo', titulo);
        formData.append('juego', juego);
        formData.append('categoria', categoria);
        formData.append('descripcion', descripcion);
        if (archivoSeleccionado) {
            formData.append('archivo', archivoSeleccionado);
        }

        btnPublicar.disabled = true;
        btnPublicar.textContent = 'Publicando...';

        try {
            const creada = await subirClip(formData);
            const resumenTipo = creada.tipo === 'clip'
                ? 'Clip (Video)'
                : (creada.tiene_imagen ? 'Post con imagen' : 'Post de solo texto');

            await mostrarAlerta({
                title: '¡Publicación creada!',
                text: `Se publicó "${creada.titulo}" clasificada automáticamente como: ${resumenTipo}.`,
                confirmButtonText: 'Ir al feed'
            });

            window.location.href = 'clips.html';
        } catch (err) {
            mostrarMensaje(`⚠️ ${err.message}`, 'error');
        } finally {
            btnPublicar.disabled = false;
            btnPublicar.textContent = 'Publicar ahora';
        }
    });
});
