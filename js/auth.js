/*
 * Lógica de Autenticación (pages/login.html y pages/registro.html)
 * Valida formularios en JavaScript y envía peticiones a api/auth.php.
 */
import { iniciarSesion, registrarUsuario } from './api.js';
import { inicializarUIComun, mostrarAlerta } from './ui.js';
import { validarLogin, validarRegistro } from './validaciones.js';

document.addEventListener('DOMContentLoaded', () => {
    inicializarUIComun();

    /* ==================== LOGIN ==================== */
    const formLogin = document.getElementById('form-login');
    if (formLogin) {
        const mensajeLogin = document.getElementById('mensaje-login');
        const btnLogin = document.getElementById('btn-login');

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
                return;
            }

            btnLogin.disabled = true;
            btnLogin.textContent = 'Verificando...';

            try {
                const res = await iniciarSesion(correo, password);
                const destino = res.usuario?.rol === 'admin' ? 'admin.html' : '../index.html';

                await mostrarAlerta({
                    title: `¡Bienvenido, ${res.usuario.gamertag}!`,
                    text: res.usuario.rol === 'admin'
                        ? 'Accediendo al Panel de Administrador...'
                        : 'Sesión iniciada correctamente.',
                    confirmButtonText: 'Continuar'
                });

                window.location.href = destino;
            } catch (err) {
                mensajeLogin.textContent = `⚠️ ${err.message}`;
                mensajeLogin.className = 'torneos-form__mensaje torneos-form__mensaje--error';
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
                return;
            }

            btnRegistrar.disabled = true;
            btnRegistrar.textContent = 'Creando cuenta...';

            try {
                const res = await registrarUsuario(datos);
                await mostrarAlerta({
                    title: '¡Registro completado!',
                    text: `Bienvenido a UltiHub, ${res.usuario.gamertag}. Tu sesión ya está activa.`,
                    confirmButtonText: 'Ir al inicio'
                });
                window.location.href = '../index.html';
            } catch (err) {
                mensajeReg.textContent = `⚠️ ${err.message}`;
                mensajeReg.className = 'torneos-form__mensaje torneos-form__mensaje--error';
            } finally {
                btnRegistrar.disabled = false;
                btnRegistrar.textContent = 'Registrarte';
            }
        });
    }
});
