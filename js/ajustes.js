/*
 * Lógica de la página de Ajustes y Edición de Perfil (pages/ajustes.html)
 * Muestra datos de la sesión activa, permite editar gamertag, foto de perfil (avatar),
 * plataforma y contraseña, además de alternar el tema y limpiar preferencias locales.
 */
import { BASE_RUTA, actualizarPerfil } from './api.js';
import {
    inicializarUIComun,
    actualizarBarraSesion,
    escaparHtml,
    mostrarAlerta,
    guardarFavoritos,
    guardarAmigosGuardados
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    let usuario = await inicializarUIComun();
    const infoCuenta = document.getElementById('info-cuenta-ajustes');
    const cardPerfil = document.getElementById('card-editar-perfil');

    const renderizarInfoCuenta = (u) => {
        if (!infoCuenta) return;
        if (u) {
            infoCuenta.innerHTML = `
                <ul class="tarjeta-torneo__detalles">
                    <li>🎮 Gamertag: <strong>${escaparHtml(u.gamertag)}</strong></li>
                    <li>📧 Correo: <strong>${escaparHtml(u.correo)}</strong></li>
                    <li>🛡️ Rol: <strong>${escaparHtml(u.rol)}</strong></li>
                    <li>🕹️ Plataforma: <strong>${escaparHtml((u.plataforma || 'PC').toUpperCase())}</strong></li>
                </ul>
                ${u.rol === 'admin' ? '<a href="admin.html" class="torneos-form__btn" style="text-align:center;margin-top:8px;">Ir al Panel de Administrador</a>' : ''}
            `;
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

        const pintarAvatar = (srcImagen, gamertag) => {
            if (srcImagen) {
                previewAvatar.innerHTML = `<img src="${escaparHtml(srcImagen)}" alt="Foto de perfil">`;
            } else {
                const inicial = (gamertag || 'U').trim().charAt(0).toUpperCase();
                previewAvatar.innerHTML = `<span class="perfil-avatar--inicial">${escaparHtml(inicial)}</span>`;
            }
        };

        // Precargamos los datos actuales del usuario
        inputGamertag.value = usuario.gamertag || '';
        selectPlataforma.value = (usuario.plataforma || 'pc').toLowerCase();
        inputActividad.value = usuario.juego_actual || '';
        pintarAvatar(usuario.avatar_url ? `${BASE_RUTA}${usuario.avatar_url}` : '', usuario.gamertag);

        inputAvatar?.addEventListener('change', () => {
            const archivo = inputAvatar.files[0];
            if (!archivo) return;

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

            const gamertag = inputGamertag.value.trim();
            const plataforma = selectPlataforma.value;
            const actividad = inputActividad.value.trim();
            const passActual = inputPassActual.value;
            const passNueva = inputPassNueva.value;
            const archivoAvatar = inputAvatar.files[0] || null;

            if (gamertag.length < 3) {
                mensajePerfil.textContent = '⚠️ El Gamertag debe tener al menos 3 caracteres.';
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                return;
            }

            if (passNueva !== '') {
                const regexPass = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
                if (passActual === '') {
                    mensajePerfil.textContent = '⚠️ Ingresa tu contraseña actual para confirmar el cambio.';
                    mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                    return;
                }
                if (!regexPass.test(passNueva)) {
                    mensajePerfil.textContent = '⚠️ La nueva contraseña debe tener mínimo 8 caracteres, 1 número y 1 carácter especial.';
                    mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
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

                mostrarAlerta({
                    toast: true,
                    position: 'bottom-end',
                    title: '✅ Cambios de perfil guardados',
                    showConfirmButton: false,
                    timer: 2000
                });
            } catch (err) {
                mensajePerfil.textContent = `⚠️ ${err.message}`;
                mensajePerfil.className = 'torneos-form__mensaje torneos-form__mensaje--error';
            } finally {
                btnGuardar.disabled = false;
                btnGuardar.textContent = 'Guardar cambios';
            }
        });
    }

    document.getElementById('btn-limpiar-favoritos')?.addEventListener('click', () => {
        guardarFavoritos([]);
        mostrarAlerta({
            title: 'Favoritos borrados',
            text: 'Tu lista de torneos favoritos ha sido vaciada.',
            confirmButtonText: 'Aceptar'
        });
    });

    document.getElementById('btn-limpiar-amigos')?.addEventListener('click', () => {
        guardarAmigosGuardados([]);
        if (usuario) {
            localStorage.setItem(`ultihub_amigos_u${usuario.id}`, JSON.stringify([]));
        }
        mostrarAlerta({
            title: 'Lista de amigos vaciada',
            text: 'Puedes volver a agregar jugadores desde la sección Amigos.',
            confirmButtonText: 'Aceptar'
        });
    });
});
