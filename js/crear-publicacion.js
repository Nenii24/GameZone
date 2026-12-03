/*
 * Lógica de la página Crear Publicación (pages/crear-publicacion.html)
 * 1. Protege el acceso: solo usuarios con sesión iniciada pueden entrar.
 * 2. Por defecto publica solo texto (Post sin imagen).
 * 3. Permite adjuntar una imagen o video en 1 solo paso, validando peso y formato al instante.
 */
import { subirClip } from './api.js';
import { inicializarUIComun, mostrarAlerta, guardarMensajeFlash } from './ui.js';
import { validarPublicacion, clasificarArchivoLocal } from './validaciones.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    if (!usuario) {
        await mostrarAlerta({
            title: 'Inicia sesión para publicar',
            text: 'Debes iniciar sesión para poder crear posts o subir clips en UltiHub.',
            confirmButtonText: 'Ir al login'
        });
        window.location.href = `login.html?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`;
        return;
    }

    document.getElementById('crear-contenido').style.display = 'flex';

    const form = document.getElementById('form-publicacion');
    const inputTitulo = document.getElementById('pub-titulo');
    const selectJuego = document.getElementById('pub-juego');
    const selectCategoria = document.getElementById('pub-categoria');
    const inputDescripcion = document.getElementById('pub-descripcion');
    const btnElegirMedia = document.getElementById('btn-elegir-media');
    const inputMedia = document.getElementById('input-media');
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

    const limpiarErroresCampos = () => {
        [inputTitulo, selectJuego, inputDescripcion].forEach(el => el?.removeAttribute('aria-invalid'));
    };

    [inputTitulo, selectJuego, inputDescripcion].forEach(el => {
        el?.addEventListener('input', () => el.removeAttribute('aria-invalid'));
        el?.addEventListener('change', () => el.removeAttribute('aria-invalid'));
    });

    const limpiarPreview = () => {
        if (urlPreviewActiva) {
            URL.revokeObjectURL(urlPreviewActiva);
            urlPreviewActiva = null;
        }
        archivoSeleccionado = null;
        if (inputMedia) inputMedia.value = '';
        previewContenedor.innerHTML = '';
        previewMedia.style.display = 'none';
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

        if (info.tipo === 'clip' && archivo.size > 15 * 1024 * 1024) {
            mostrarMensaje('⚠️ El video supera el límite permitido de 15 MB.', 'error');
            limpiarPreview();
            return;
        }

        if (info.tipo === 'post' && info.tieneImagen && archivo.size > 5 * 1024 * 1024) {
            mostrarMensaje('⚠️ La imagen supera el límite permitido de 5 MB.', 'error');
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
    };

    btnElegirMedia?.addEventListener('click', () => inputMedia?.click());

    inputMedia?.addEventListener('change', () => {
        if (inputMedia.files[0]) {
            manejarArchivoElegido(inputMedia.files[0]);
        }
    });

    btnQuitarMedia?.addEventListener('click', limpiarPreview);

    const hayCambiosSinGuardar = () => {
        return Boolean(
            inputTitulo.value.trim() ||
            inputDescripcion.value.trim() ||
            archivoSeleccionado
        );
    };

    ['btn-cancelar-pub', 'btn-volver-feed', 'btn-volver-feed-movil'].forEach(id => {
        const enlace = document.getElementById(id);
        enlace?.addEventListener('click', async (e) => {
            if (!hayCambiosSinGuardar()) return;
            e.preventDefault();
            const conf = await mostrarAlerta({
                title: '¿Salir sin publicar?',
                text: 'Se perderán los datos escritos en esta publicación.',
                showCancelButton: true,
                confirmButtonText: 'Sí, salir',
                cancelButtonText: 'Seguir editando'
            });
            if (conf.isConfirmed) {
                window.location.href = enlace.getAttribute('href') || 'clips.html';
            }
        });
    });

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        mostrarMensaje('', '');
        limpiarErroresCampos();

        const titulo = inputTitulo.value.trim();
        const juego = selectJuego.value.trim();
        const categoria = selectCategoria.value;
        const descripcion = inputDescripcion.value.trim();

        const error = validarPublicacion({ titulo, descripcion, juego }, archivoSeleccionado);
        if (error) {
            mostrarMensaje(`⚠️ ${error}`, 'error');
            if (titulo.length < 3) {
                inputTitulo.setAttribute('aria-invalid', 'true');
                inputTitulo.focus();
            } else if (!juego) {
                selectJuego.setAttribute('aria-invalid', 'true');
                selectJuego.focus();
            } else if (descripcion.length < 5) {
                inputDescripcion.setAttribute('aria-invalid', 'true');
                inputDescripcion.focus();
            }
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
            guardarMensajeFlash(`¡Publicación "${creada.titulo}" publicada correctamente!`);
            window.location.href = 'clips.html';
        } catch (err) {
            mostrarMensaje(`⚠️ ${err.message}`, 'error');
        } finally {
            btnPublicar.disabled = false;
            btnPublicar.textContent = 'Publicar ahora';
        }
    });
});
