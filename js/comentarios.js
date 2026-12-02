/*
 * Módulo de comentarios reutilizable.
 * Se incrusta en las tarjetas del feed y en la página de detalle.
 * Carga bajo demanda, permite publicar y borrar (autor o administrador).
 */
import { obtenerComentarios, crearComentario, eliminarComentario } from './api.js';
import {
    escaparHtml,
    renderizarAvatarUsuario,
    requerirSesionUI,
    mostrarAlerta,
    obtenerUsuarioActual
} from './ui.js';

const MIN_CARACTERES = 2;
const MAX_CARACTERES = 500;

function formatearFechaHora(valor) {
    if (!valor) return '';
    const fecha = new Date(String(valor).replace(' ', 'T'));
    if (Number.isNaN(fecha.getTime())) return String(valor);

    return fecha.toLocaleString('es-MX', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function puedeEliminar(comentario) {
    const usuario = obtenerUsuarioActual();
    if (!usuario) return false;
    if (usuario.rol === 'admin') return true;
    return String(comentario.autor_id) === String(usuario.id);
}

/**
 * Construye el bloque de comentarios de una publicación.
 *
 * @param {Object} opciones
 * @param {number|string} opciones.publicacionId
 * @param {number} [opciones.cantidadInicial]
 * @param {boolean} [opciones.abierto]
 * @returns {HTMLElement}
 */
export function crearPanelComentarios({ publicacionId, cantidadInicial = 0, abierto = false }) {
    const seccion = document.createElement('section');
    seccion.className = 'comentarios';
    seccion.dataset.publicacion = String(publicacionId);

    const panelId = `comentarios-panel-${publicacionId}`;

    seccion.innerHTML = `
        <button type="button" class="comentarios__toggle" aria-expanded="false" aria-controls="${panelId}">
            <span class="comentarios__toggle-icono" aria-hidden="true">💬</span>
            <span class="comentarios__toggle-texto">Comentarios</span>
            <span class="comentarios__contador">(${Number(cantidadInicial) || 0})</span>
        </button>

        <div class="comentarios__panel" id="${panelId}" hidden>
            <div class="comentarios__lista" aria-live="polite">
                <p class="comentarios__vacio">Cargando comentarios...</p>
            </div>

            <form class="comentarios__form" novalidate>
                <textarea class="comentarios__input"
                          maxlength="${MAX_CARACTERES}"
                          rows="2"
                          placeholder="Escribe un comentario..."
                          aria-label="Escribe un comentario"
                          required></textarea>
                <div class="comentarios__pie">
                    <span class="comentarios__ayuda">Máximo ${MAX_CARACTERES} caracteres</span>
                    <button type="submit" class="comentarios__enviar">Comentar</button>
                </div>
            </form>
        </div>
    `;

    const toggle = seccion.querySelector('.comentarios__toggle');
    const panel = seccion.querySelector('.comentarios__panel');
    const lista = seccion.querySelector('.comentarios__lista');
    const form = seccion.querySelector('.comentarios__form');
    const input = seccion.querySelector('.comentarios__input');
    const botonEnviar = seccion.querySelector('.comentarios__enviar');
    const contador = seccion.querySelector('.comentarios__contador');

    let total = Number(cantidadInicial) || 0;
    let cargado = false;
    let cargando = false;

    const actualizarContador = () => {
        contador.textContent = `(${total})`;
    };

    const mensajeVacio = (texto) => {
        const p = document.createElement('p');
        p.className = 'comentarios__vacio';
        p.textContent = texto;
        return p;
    };

    const manejarEliminar = async (comentario, articulo, boton) => {
        const confirmacion = await mostrarAlerta({
            title: '¿Eliminar comentario?',
            text: 'Esta acción no se puede deshacer.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (!confirmacion || !confirmacion.isConfirmed) return;

        boton.disabled = true;
        try {
            await eliminarComentario(comentario.id);
            articulo.remove();
            total = Math.max(total - 1, 0);
            actualizarContador();

            if (!lista.querySelector('.comentario')) {
                lista.innerHTML = '';
                lista.appendChild(mensajeVacio('Todavía no hay comentarios. Sé el primero en comentar.'));
            }
        } catch (err) {
            mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Aceptar' });
        } finally {
            boton.disabled = false;
        }
    };

    const renderizarComentario = (comentario) => {
        const articulo = document.createElement('article');
        articulo.className = 'comentario';
        articulo.dataset.id = String(comentario.id);

        const puedeBorrar = puedeEliminar(comentario);

        articulo.innerHTML = `
            ${renderizarAvatarUsuario(comentario.autor_avatar, comentario.autor, 'comentario__avatar')}
            <div class="comentario__cuerpo">
                <div class="comentario__cabecera">
                    <span class="comentario__autor">${escaparHtml(comentario.autor)}</span>
                    <time class="comentario__fecha">${escaparHtml(formatearFechaHora(comentario.fecha_creacion))}</time>
                </div>
                <p class="comentario__texto">${escaparHtml(comentario.contenido)}</p>
            </div>
            ${puedeBorrar
                ? '<button type="button" class="comentario__eliminar" title="Eliminar comentario" aria-label="Eliminar comentario">✕</button>'
                : ''}
        `;

        const botonEliminar = articulo.querySelector('.comentario__eliminar');
        botonEliminar?.addEventListener('click', (e) => {
            e.stopPropagation();
            manejarEliminar(comentario, articulo, botonEliminar);
        });

        return articulo;
    };

    const cargar = async () => {
        if (cargando) return;
        cargando = true;
        lista.innerHTML = '';
        lista.appendChild(mensajeVacio('Cargando comentarios...'));

        try {
            const datos = await obtenerComentarios(publicacionId);
            const comentarios = Array.isArray(datos) ? datos : [];

            total = comentarios.length;
            actualizarContador();
            cargado = true;

            lista.innerHTML = '';
            if (comentarios.length === 0) {
                lista.appendChild(mensajeVacio('Todavía no hay comentarios. Sé el primero en comentar.'));
            } else {
                comentarios.forEach((comentario) => {
                    lista.appendChild(renderizarComentario(comentario));
                });
                lista.scrollTop = lista.scrollHeight;
            }
        } catch (err) {
            lista.innerHTML = '';
            const error = mensajeVacio(`⚠️ ${err.message}`);
            error.classList.add('comentarios__vacio--error');
            lista.appendChild(error);
        } finally {
            cargando = false;
        }
    };

    const alternarPanel = (mostrar) => {
        panel.hidden = !mostrar;
        toggle.setAttribute('aria-expanded', String(mostrar));
        seccion.classList.toggle('comentarios--abierto', mostrar);

        if (mostrar && !cargado) {
            cargar();
        }
    };

    toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        alternarPanel(panel.hidden);
    });

    form.addEventListener('click', (e) => e.stopPropagation());

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!requerirSesionUI('comentar esta publicación')) return;

        const contenido = input.value.trim();

        if (contenido.length < MIN_CARACTERES) {
            mostrarAlerta({
                title: 'Comentario demasiado corto',
                text: `Escribe al menos ${MIN_CARACTERES} caracteres.`,
                confirmButtonText: 'Aceptar'
            });
            input.focus();
            return;
        }

        if (contenido.length > MAX_CARACTERES) {
            mostrarAlerta({
                title: 'Comentario demasiado largo',
                text: `El comentario no puede superar los ${MAX_CARACTERES} caracteres.`,
                confirmButtonText: 'Aceptar'
            });
            return;
        }

        botonEnviar.disabled = true;
        botonEnviar.textContent = 'Enviando...';

        try {
            const nuevo = await crearComentario(publicacionId, contenido);

            lista.querySelector('.comentarios__vacio')?.remove();
            lista.appendChild(renderizarComentario(nuevo));

            total += 1;
            actualizarContador();
            input.value = '';
            lista.scrollTop = lista.scrollHeight;
        } catch (err) {
            mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Aceptar' });
        } finally {
            botonEnviar.disabled = false;
            botonEnviar.textContent = 'Comentar';
        }
    });

    if (abierto) {
        alternarPanel(true);
    }

    return seccion;
}
