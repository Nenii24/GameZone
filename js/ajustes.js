/*
 * Lógica de la página de Ajustes (pages/ajustes.html)
 * Muestra datos de la sesión activa y permite limpiar preferencias locales.
 */
import {
    inicializarUIComun,
    escaparHtml,
    mostrarAlerta,
    guardarFavoritos,
    guardarAmigosGuardados
} from './ui.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();
    const infoCuenta = document.getElementById('info-cuenta-ajustes');

    if (infoCuenta) {
        if (usuario) {
            infoCuenta.innerHTML = `
                <ul class="tarjeta-torneo__detalles">
                    <li>🎮 Gamertag: <strong>${escaparHtml(usuario.gamertag)}</strong></li>
                    <li>📧 Correo: <strong>${escaparHtml(usuario.correo)}</strong></li>
                    <li>🛡️ Rol: <strong>${escaparHtml(usuario.rol)}</strong></li>
                    <li>🕹️ Plataforma: <strong>${escaparHtml((usuario.plataforma || 'PC').toUpperCase())}</strong></li>
                </ul>
                ${usuario.rol === 'admin' ? '<a href="admin.html" class="torneos-form__btn" style="text-align:center;margin-top:8px;">Ir al Panel de Administrador</a>' : ''}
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
        mostrarAlerta({
            title: 'Lista de amigos vaciada',
            text: 'Puedes volver a agregar jugadores desde la sección Amigos.',
            confirmButtonText: 'Aceptar'
        });
    });
});
