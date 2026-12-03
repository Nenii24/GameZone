/*
 * Lógica de Autenticación (pages/login.html y pages/registro.html)
 * Valida formularios en JavaScript, marca/enfoca el campo con error y envía peticiones a api/auth.php.
 */
import { iniciarSesion, registrarUsuario } from './api.js';
import { inicializarUIComun, guardarMensajeFlash } from './ui.js';
import {
    validarLogin,
    obtenerCampoErrorLogin,
    validarRegistro,
    obtenerCampoErrorRegistro
} from './validaciones.js';

document.addEventListener('DOMContentLoaded', () => {
    inicializarUIComun();

    const obtenerDestinoSeguro = (rol) => {
        const params = new URLSearchParams(window.location.search);
        const redirect = params.get('redirect') || '';
        if (redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.includes(':')) {
            return redirect;
        }
        return rol === 'admin' ? 'admin.html' : '../index.html';
    };

    const marcarCampoError = (formulario, campoId) => {
        formulario.querySelectorAll('[aria-invalid="true"]').forEach(el => el.removeAttribute('aria-invalid'));
        if (!campoId) return;
        const campo = document.getElementById(campoId);
        if (campo) {
            campo.setAttribute('aria-invalid', 'true');
            campo.focus();
            campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const conectarLimpiezaErrores = (formulario) => {
        formulario.querySelectorAll('input, select').forEach(el => {
            const limpiar = () => el.removeAttribute('aria-invalid');
            el.addEventListener('input', limpiar);
            el.addEventListener('change', limpiar);
        });
    };

    /* ==================== LOGIN ==================== */
    const formLogin = document.getElementById('form-login');
    if (formLogin) {
        const mensajeLogin = document.getElementById('mensaje-login');
        const btnLogin = document.getElementById('btn-login');
        conectarLimpiezaErrores(formLogin);

        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            mensajeLogin.textContent = '';
            mensajeLogin.className = 'torneos-form__mensaje';

            const correo = document.getElementById('login-correo').value.trim();
            const password = document.getElementById('login-password').value;

            const error = validarLogin(correo, password);
            if (error) {
                mensajeLogin.textContent = `⚠️ ${error}`;
                mensajeLogin.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                marcarCampoError(formLogin, obtenerCampoErrorLogin(correo, password));
                return;
            }

            btnLogin.disabled = true;
            btnLogin.textContent = 'Verificando...';

            try {
                const res = await iniciarSesion(correo, password);
                guardarMensajeFlash(`¡Bienvenido, ${res.usuario.gamertag}!`);
                window.location.href = obtenerDestinoSeguro(res.usuario?.rol);
            } catch (err) {
                mensajeLogin.textContent = `⚠️ ${err.message}`;
                mensajeLogin.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                marcarCampoError(formLogin, 'login-correo');
            } finally {
                btnLogin.disabled = false;
                btnLogin.textContent = 'Entrar';
            }
        });
    }

    /* ==================== REGISTRO ==================== */
    const formRegistro = document.getElementById('form-registro');
    if (formRegistro) {
        const mensajeReg = document.getElementById('mensaje-registro');
        const btnRegistrar = document.getElementById('btn-registrar');
        conectarLimpiezaErrores(formRegistro);

        formRegistro.addEventListener('submit', async (e) => {
            e.preventDefault();
            mensajeReg.textContent = '';
            mensajeReg.className = 'torneos-form__mensaje';

            const formData = new FormData(formRegistro);
            const datos = {
                nombre: (formData.get('nombre') || '').trim(),
                apellido: (formData.get('apellido') || '').trim(),
                edad: Number(formData.get('edad') || 0),
                nacionalidad: (formData.get('nacionalidad') || 'México').trim(),
                sexo: formData.get('sexo') || 'otro',
                gamertag: (formData.get('gamertag') || '').trim(),
                correo: (formData.get('correo') || '').trim(),
                password: formData.get('password') || '',
                plataforma: formData.get('plataforma') || '',
                generos: formData.getAll('generos')
            };

            const error = validarRegistro(datos);
            if (error) {
                mensajeReg.textContent = `⚠️ ${error}`;
                mensajeReg.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                marcarCampoError(formRegistro, obtenerCampoErrorRegistro(datos));
                return;
            }

            btnRegistrar.disabled = true;
            btnRegistrar.textContent = 'Creando cuenta...';

            try {
                const res = await registrarUsuario(datos);
                guardarMensajeFlash(`¡Registro completado! Bienvenido, ${res.usuario.gamertag}.`);
                window.location.href = obtenerDestinoSeguro(res.usuario?.rol);
            } catch (err) {
                mensajeReg.textContent = `⚠️ ${err.message}`;
                mensajeReg.className = 'torneos-form__mensaje torneos-form__mensaje--error';
                marcarCampoError(formRegistro, /gamertag/i.test(err.message) ? 'gamertag' : 'correo');
            } finally {
                btnRegistrar.disabled = false;
                btnRegistrar.textContent = 'Registrarte';
            }
        });
    }
});
