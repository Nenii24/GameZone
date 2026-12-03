/*
 * Lógica de la página de Ajustes y Edición de Perfil (pages/ajustes.html)
 * Muestra datos de la sesión activa, permite editar gamertag, foto de perfil (avatar),
 * plataforma y contraseña, alternar el tema y limpiar preferencias locales con confirmación.
 */
import { BASE_RUTA, actualizarPerfil, cerrarSesion, eliminarMiCuenta } from './api.js';
import {
    inicializarUIComun,
    actualizarBarraSesion,
    escaparHtml,
    formatearNombrePlataforma,
    mostrarAlerta,
    mostrarToast,
    guardarMensajeFlash,
    guardarFavoritos,
    guardarAmigosGuardados
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    let usuario = await inicializarUIComun();
    const infoCuenta = document.getElementById('info-cuenta-ajustes');
    const cardPerfil = document.getElementById('card-editar-perfil');
    const cardDatosLocales = document.getElementById('card-datos-locales');

    if (cardDatosLocales) {
        cardDatosLocales.style.display = usuario ? 'flex' : 'none';
    }

    const renderizarInfoCuenta = (u) => {
        if (!infoCuenta) return;
        if (u) {
            const rolLegible = u.rol === 'admin' ? 'Administrador' : 'Jugador';
            const platLegible = formatearNombrePlataforma(u.plataforma || 'PC');
            infoCuenta.innerHTML = `
                <ul class="tarjeta-torneo__detalles">
                    <li>Gamertag: <strong>${escaparHtml(u.gamertag)}</strong></li>
                    <li>Correo: <strong>${escaparHtml(u.correo)}</strong></li>
                    <li>Rol: <strong>${escaparHtml(rolLegible)}</strong></li>
                    <li>Plataforma: <strong>${escaparHtml(platLegible)}</strong></li>
                </ul>
                <div class="detalle-acciones" style="margin-top:10px;">
                    ${u.rol === 'admin' ? '<a href="admin.html" class="torneos-form__btn">Ir al Panel de Administrador</a>' : ''}
                    <button type="button" class="tarjeta-torneo__btn-detalle" id="btn-cerrar-sesion-ajustes">Cerrar sesión</button>
                    <button type="button" class="btn-peligro-secundario" id="btn-eliminar-cuenta">Eliminar mi cuenta</button>
                </div>
            `;

            document.getElementById('btn-cerrar-sesion-ajustes')?.addEventListener('click', async () => {
                try {
                    await cerrarSesion();
                    guardarMensajeFlash('Sesión cerrada correctamente.', 'info');
                    window.location.href = '../index.html';
                } catch (err) {
                    mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Aceptar' });
                }
            });

            document.getElementById('btn-eliminar-cuenta')?.addEventListener('click', async () => {
                if (typeof Swal === 'undefined') return;

                const resultado = await Swal.fire({
                    title: '¿Eliminar tu cuenta permanentemente?',
                    text: 'Esta acción no se puede deshacer. Se borrarán tu perfil y foto de UltiHub.',
                    input: 'password',
                    inputLabel: 'Confirma con tu contraseña actual *',
                    inputPlaceholder: '********',
                    inputAttributes: {
                        autocomplete: 'current-password',
                        'aria-label': 'Contraseña actual para confirmar eliminación'
                    },
                    showCancelButton: true,
                    confirmButtonText: 'Sí, eliminar cuenta',
                    cancelButtonText: 'Cancelar',
                    showLoaderOnConfirm: true,
                    buttonsStyling: false,
                    customClass: {
                        popup: 'ultihub-alerta',
                        title: 'ultihub-alerta__titulo',
                        htmlContainer: 'ultihub-alerta__texto',
                        actions: 'ultihub-alerta__acciones',
                        confirmButton: 'ultihub-alerta__btn-peligro',
                        cancelButton: 'ultihub-alerta__btn-cancelar'
                    },
                    preConfirm: async (password) => {
                        if (!password) {
                            Swal.showValidationMessage('Ingresa tu contraseña actual para confirmar.');
                            return false;
                        }
                        try {
                            await eliminarMiCuenta(password);
                            return true;
                        } catch (err) {
                            Swal.showValidationMessage(err.message || 'No se pudo eliminar la cuenta.');
                            return false;
                        }
                    },
                    allowOutsideClick: () => !Swal.isLoading()
                });

                if (resultado.isConfirmed) {
                    localStorage.removeItem(`ultihub_amigos_u${u.id}`);
                    guardarMensajeFlash('Tu cuenta ha sido eliminada.', 'info');
                    window.location.href = '../index.html';
                }
            });
        } else {
            infoCuenta.innerHTML = `
                <p>No has iniciado sesión todavía.</p>
                <div class="detalle-acciones" style="margin-top:8px;">
                    <a href="login.html" class="torneos-form__btn">Iniciar sesión</a>
                    <a href="registro.html" class="tarjeta-torneo__btn-detalle">Crear cuenta</a>
                </div>
            `;
        }
    };

    renderizarInfoCuenta(usuario);

    /* ==================== EDITAR PERFIL ==================== */
    if (usuario && cardPerfil) {
        cardPerfil.style.display = 'block';

        const formPerfil = document.getElementById('form-editar-perfil');
        const previewAvatar = document.getElementById('preview-avatar');
        const inputAvatar = document.getElementById('perfil-avatar-input');
        const inputGamertag = document.getElementById('perfil-gamertag');
        const selectPlataforma = document.getElementById('perfil-plataforma');
        const inputActividad = document.getElementById('perfil-actividad');
        const inputPassActual = document.getElementById('perfil-pass-actual');
        const inputPassNueva = document.getElementById('perfil-pass-nueva');
        const mensajePerfil = document.getElementById('mensaje-perfil');
        const btnGuardar = document.getElementById('btn-guardar-perfil');

        let urlPreviewTemp = null;

        [inputGamertag, selectPlataforma, inputPassActual, inputPassNueva].forEach(el => {
            el?.addEventListener('input', () => el.removeAttribute('aria-invalid'));
            el?.addEventListener('change', () => el.removeAttribute('aria-invalid'));
        });

        const pintarAvatar = (srcImagen, gamertag) => {
            if (srcImagen) {
                previewAvatar.innerHTML = `<img src="${escaparHtml(srcImagen)}" alt="Foto de perfil de ${escaparHtml(gamertag)}">`;
            } else {
                const inicial = (gamertag || 'U').trim().charAt(0).toUpperCase();
                previewAvatar.innerHTML = `<span class="perfil-avatar--inicial" aria-hidden="true">${escaparHtml(inicial)}</span>`;
            }
        };

        inputGamertag.value = usuario.gamertag || '';
        selectPlataforma.value = (usuario.plataforma || 'pc').toLowerCase();
        inputActividad.value = usuario.juego_actual || '';
        pintarAvatar(usuario.avatar_url ? `${BASE_RUTA}${usuario.avatar_url}` : '', usuario.gamertag);

        inputAvatar?.addEventListener('change', () => {
            const archivo = inputAvatar.files[0];
            if (!archivo) return;

            const nombreLower = archivo.name.toLowerCase();
            const esImgValida = ['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type) ||
                /\.(jpg|jpeg|png|webp)$/.test(nombreLower);
            if (!esImgValida) {
                mensajePerfil.textContent = '⚠️ Formato de foto no permitido. Usa JPG, PNG o WebP.';
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                inputAvatar.value = '';
                return;
            }

            if (archivo.size > 3 * 1024 * 1024) {
                mensajePerfil.textContent = '⚠️ La foto de perfil no puede pesar más de 3 MB.';
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                inputAvatar.value = '';
                return;
            }

            if (urlPreviewTemp) URL.revokeObjectURL(urlPreviewTemp);
            urlPreviewTemp = URL.createObjectURL(archivo);
            pintarAvatar(urlPreviewTemp, inputGamertag.value);
            mensajePerfil.textContent = '';
            mensajePerfil.className = 'torneos-form__mensaje';
        });

        formPerfil?.addEventListener('submit', async (e) => {
            e.preventDefault();
            mensajePerfil.textContent = '';
            mensajePerfil.className = 'torneos-form__mensaje';
            [inputGamertag, inputPassActual, inputPassNueva].forEach(el => el?.removeAttribute('aria-invalid'));

            const gamertag = inputGamertag.value.trim();
            const plataforma = selectPlataforma.value;
            const actividad = inputActividad.value.trim();
            const passActual = inputPassActual.value;
            const passNueva = inputPassNueva.value;
            const archivoAvatar = inputAvatar.files[0] || null;

            if (gamertag.length < 3) {
                mensajePerfil.textContent = '⚠️ El Gamertag debe tener al menos 3 caracteres.';
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                inputGamertag.setAttribute('aria-invalid', 'true');
                inputGamertag.focus();
                return;
            }

            if (passNueva !== '') {
                const regexPass = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
                if (passActual === '') {
                    mensajePerfil.textContent = '⚠️ Ingresa tu contraseña actual para confirmar el cambio.';
                    mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                    inputPassActual.setAttribute('aria-invalid', 'true');
                    inputPassActual.focus();
                    return;
                }
                if (!regexPass.test(passNueva)) {
                    mensajePerfil.textContent = '⚠️ La nueva contraseña debe tener mínimo 8 caracteres, 1 número y 1 carácter especial.';
                    mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                    inputPassNueva.setAttribute('aria-invalid', 'true');
                    inputPassNueva.focus();
                    return;
                }
            }

            const formData = new FormData();
            formData.append('gamertag', gamertag);
            formData.append('plataforma', plataforma);
            formData.append('juego_actual', actividad);
            if (passNueva !== '') {
                formData.append('password_actual', passActual);
                formData.append('password_nueva', passNueva);
            }
            if (archivoAvatar) {
                formData.append('avatar', archivoAvatar);
            }

            btnGuardar.disabled = true;
            btnGuardar.textContent = 'Guardando...';

            try {
                const res = await actualizarPerfil(formData);
                usuario = res.usuario;
                inputPassActual.value = '';
                inputPassNueva.value = '';
                inputAvatar.value = '';

                pintarAvatar(usuario.avatar_url ? `${BASE_RUTA}${usuario.avatar_url}` : '', usuario.gamertag);
                renderizarInfoCuenta(usuario);
                await actualizarBarraSesion();

                mensajePerfil.textContent = '✅ Perfil actualizado correctamente.';
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--exito';
                mostrarToast('Cambios de perfil guardados.');
            } catch (err) {
                mensajePerfil.textContent = `⚠️ ${err.message}`;
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
            } finally {
                btnGuardar.disabled = false;
                btnGuardar.textContent = 'Guardar cambios';
            }
        });
    }

    document.getElementById('btn-limpiar-favoritos')?.addEventListener('click', async () => {
        const conf = await mostrarAlerta({
            title: '¿Limpiar todos tus favoritos?',
            text: 'Se quitarán todos los torneos guardados en tu lista de favoritos de este navegador.',
            showCancelButton: true,
            confirmButtonText: 'Sí, limpiar favoritos',
            cancelButtonText: 'Cancelar'
        });
        if (!conf.isConfirmed) return;

        guardarFavoritos([]);
        mostrarToast('Lista de favoritos vaciada.', 'info');
    });

    document.getElementById('btn-limpiar-amigos')?.addEventListener('click', async () => {
        const conf = await mostrarAlerta({
            title: '¿Restablecer tu lista de seguidos?',
            text: 'Se eliminarán tus seguidos guardados localmente en este navegador.',
            showCancelButton: true,
            confirmButtonText: 'Sí, restablecer',
            cancelButtonText: 'Cancelar'
        });
        if (!conf.isConfirmed) return;

        guardarAmigosGuardados([]);
        if (usuario) {
            localStorage.setItem(`ultihub_amigos_u${usuario.id}`, JSON.stringify([]));
        }
        mostrarToast('Lista de seguidos restablecida.', 'info');
    });
});
