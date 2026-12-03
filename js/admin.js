/*
 * Lógica del Panel de Administrador (pages/admin.html)
 * Protegido: verifica sesión de administrador al cargar; si no tiene permisos,
 * redirige automáticamente a login.html.
 * Permite CRUD completo (Crear, Leer, Actualizar, Eliminar) de Torneos, Clips y Usuarios.
 */
import {
    obtenerTorneos,
    crearTorneo,
    actualizarTorneo,
    eliminarTorneo,
    obtenerClips,
    subirClip,
    actualizarClip,
    eliminarClip,
    obtenerUsuarios,
    cambiarRolUsuario,
    eliminarUsuario
} from './api.js';
import {
    inicializarUIComun,
    escaparHtml,
    formatearFecha,
    formatearNombrePlataforma,
    mostrarAlerta,
    mostrarToast
} from './ui.js';
import { validarTorneo, validarClip } from './validaciones.js';

document.addEventListener('DOMContentLoaded', async () => {
    const usuario = await inicializarUIComun();

    // Protección de ruta en frontend (el backend también bloquea con 401/403)
    if (!usuario || usuario.rol !== 'admin') {
        await mostrarAlerta({
            title: 'Acceso restringido',
            text: 'Debes iniciar sesión con una cuenta de administrador para acceder a este panel.',
            confirmButtonText: 'Ir al login'
        });
        window.location.href = `login.html?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`;
        return;
    }

    document.getElementById('admin-contenido').style.display = 'flex';

    const hoyIso = (() => {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    })();

    /* ==================== PESTAÑAS CON ACCESIBILIDAD DE TECLADO ==================== */
    const tabs = Array.from(document.querySelectorAll('.admin-tab'));
    const secciones = document.querySelectorAll('.admin-seccion');

    const activarTab = (tab) => {
        tabs.forEach(t => {
            t.classList.remove('admin-tab--activa');
            t.setAttribute('aria-selected', 'false');
        });
        secciones.forEach(s => s.classList.remove('admin-seccion--activa'));
        tab.classList.add('admin-tab--activa');
        tab.setAttribute('aria-selected', 'true');
        document.getElementById(`tab-${tab.dataset.tab}`)?.classList.add('admin-seccion--activa');
    };

    tabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => activarTab(tab));
        tab.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                const siguiente = tabs[(idx + 1) % tabs.length];
                activarTab(siguiente);
                siguiente.focus();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                const anterior = tabs[(idx - 1 + tabs.length) % tabs.length];
                activarTab(anterior);
                anterior.focus();
            }
        });
    });

    /* ==================== CRUD TORNEOS ==================== */
    const formTorneo = document.getElementById('form-admin-torneo');
    const tablaTorneos = document.getElementById('tabla-torneos');
    const msgTorneo = document.getElementById('mensaje-admin-torneo');
    const btnCancelarTorneo = document.getElementById('btn-cancelar-torneo');
    const btnGuardarTorneo = document.getElementById('btn-guardar-torneo');
    const tituloFormTorneo = document.getElementById('titulo-form-torneo');
    const inputFechaTorneo = document.getElementById('admin-torneo-fecha');
    const ayudaBannerAdmin = document.getElementById('ayuda-banner-admin');
    const textoAyudaBannerDefecto = 'Opcional. Formatos JPG, PNG o WebP (máx. 5 MB).';

    if (inputFechaTorneo) inputFechaTorneo.min = hoyIso;

    let listaTorneos = [];

    const resetFormTorneo = () => {
        formTorneo.reset();
        document.getElementById('admin-torneo-id').value = '';
        tituloFormTorneo.textContent = 'Agregar nuevo torneo';
        btnCancelarTorneo.style.display = 'none';
        if (inputFechaTorneo) inputFechaTorneo.min = hoyIso;
        if (ayudaBannerAdmin) ayudaBannerAdmin.textContent = textoAyudaBannerDefecto;
        formTorneo.querySelectorAll('[aria-invalid="true"]').forEach(el => el.removeAttribute('aria-invalid'));
    };

    const cargarTorneosAdmin = async () => {
        tablaTorneos.innerHTML = '<tr><td colspan="7" style="text-align:center;">⏳ Cargando torneos...</td></tr>';
        try {
            listaTorneos = await obtenerTorneos();
            if (listaTorneos.length === 0) {
                tablaTorneos.innerHTML = '<tr><td colspan="7" style="text-align:center;">No hay torneos registrados todavía.</td></tr>';
                return;
            }
            tablaTorneos.innerHTML = listaTorneos.map(t => `
                <tr>
                    <td>#${escaparHtml(t.id)}</td>
                    <td><strong>${escaparHtml(t.titulo)}</strong></td>
                    <td>${escaparHtml(t.juego)}</td>
                    <td>${escaparHtml(formatearFecha(t.fecha))}</td>
                    <td>${escaparHtml(t.inscritos_count || 0)}/${escaparHtml(t.cupos)}</td>
                    <td>${escaparHtml(formatearNombrePlataforma(t.plataforma))}</td>
                    <td class="admin-tabla__acciones">
                        <button type="button" class="btn-editar" data-editar-torneo="${t.id}">Editar</button>
                        <button type="button" class="btn-eliminar" data-eliminar-torneo="${t.id}">Eliminar</button>
                    </td>
                </tr>
            `).join('');
        } catch (err) {
            tablaTorneos.innerHTML = `<tr><td colspan="7" style="text-align:center;">⚠️ ${escaparHtml(err.message)}</td></tr>`;
        }
    };

    formTorneo.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgTorneo.textContent = '';
        msgTorneo.className = 'torneos-form__mensaje';
        formTorneo.querySelectorAll('[aria-invalid="true"]').forEach(el => el.removeAttribute('aria-invalid'));

        const idEditando = document.getElementById('admin-torneo-id').value;
        const datos = {
            titulo: document.getElementById('admin-torneo-titulo').value.trim(),
            juego: document.getElementById('admin-torneo-juego').value.trim(),
            fecha: inputFechaTorneo.value.trim(),
            cupos: Number(document.getElementById('admin-torneo-cupos').value),
            plataforma: document.getElementById('admin-torneo-plataforma').value.trim(),
            premio: document.getElementById('admin-torneo-premio').value.trim(),
            descripcion: document.getElementById('admin-torneo-descripcion').value.trim()
        };

        const error = validarTorneo(datos);
        if (error) {
            msgTorneo.textContent = `⚠️ ${error}`;
            msgTorneo.className = 'torneos-form__mensaje torneos-form__mensaje--error';
            if (datos.titulo.length < 3) document.getElementById('admin-torneo-titulo')?.focus();
            else if (!datos.juego) document.getElementById('admin-torneo-juego')?.focus();
            else if (!datos.fecha) inputFechaTorneo?.focus();
            else if (!Number.isInteger(datos.cupos) || datos.cupos <= 0) document.getElementById('admin-torneo-cupos')?.focus();
            else if (!datos.plataforma) document.getElementById('admin-torneo-plataforma')?.focus();
            return;
        }

        btnGuardarTorneo.disabled = true;
        btnGuardarTorneo.textContent = 'Guardando...';

        try {
            const formData = new FormData();
            formData.append('titulo', datos.titulo);
            formData.append('juego', datos.juego);
            formData.append('fecha', datos.fecha);
            formData.append('cupos', String(datos.cupos));
            formData.append('plataforma', datos.plataforma);
            formData.append('premio', datos.premio);
            formData.append('descripcion', datos.descripcion);

            const archivoBanner = document.getElementById('admin-torneo-imagen')?.files[0];
            if (archivoBanner) {
                formData.append('imagen', archivoBanner);
            }

            if (idEditando) {
                await actualizarTorneo(idEditando, formData);
                msgTorneo.textContent = '✅ Torneo actualizado correctamente.';
                mostrarToast('Torneo actualizado correctamente.');
            } else {
                await crearTorneo(formData);
                msgTorneo.textContent = '✅ Torneo creado correctamente.';
                mostrarToast('Torneo creado correctamente.');
            }
            msgTorneo.className = 'torneos-form__mensaje torneos-form__mensaje--exito';
            resetFormTorneo();
            await cargarTorneosAdmin();
        } catch (err) {
            msgTorneo.textContent = `⚠️ ${err.message}`;
            msgTorneo.className = 'torneos-form__mensaje torneos-form__mensaje--error';
        } finally {
            btnGuardarTorneo.disabled = false;
            btnGuardarTorneo.textContent = 'Guardar torneo';
        }
    });

    btnCancelarTorneo.addEventListener('click', resetFormTorneo);

    tablaTorneos.addEventListener('click', async (e) => {
        const idEditar = e.target.dataset.editarTorneo;
        const idEliminar = e.target.dataset.eliminarTorneo;

        if (idEditar) {
            const t = listaTorneos.find(item => String(item.id) === String(idEditar));
            if (!t) return;
            document.getElementById('admin-torneo-id').value = t.id;
            document.getElementById('admin-torneo-titulo').value = t.titulo;
            document.getElementById('admin-torneo-juego').value = t.juego;
            if (inputFechaTorneo) {
                inputFechaTorneo.removeAttribute('min');
                inputFechaTorneo.value = t.fecha;
            }
            document.getElementById('admin-torneo-cupos').value = t.cupos;
            document.getElementById('admin-torneo-plataforma').value = t.plataforma;
            document.getElementById('admin-torneo-premio').value = t.premio || '';
            document.getElementById('admin-torneo-descripcion').value = t.descripcion || '';
            if (ayudaBannerAdmin) {
                ayudaBannerAdmin.textContent = `Banner actual: ${t.imagen || 'assets/img/over.jpg'}. Sube otro archivo solo si deseas reemplazarlo (máx. 5 MB).`;
            }
            tituloFormTorneo.textContent = `Editando torneo #${t.id}`;
            btnCancelarTorneo.style.display = 'inline-flex';
            formTorneo.scrollIntoView({ behavior: 'smooth' });
        }

        if (idEliminar) {
            const conf = await mostrarAlerta({
                title: '¿Eliminar torneo?',
                text: 'Esta acción quitará el torneo de la página principal.',
                showCancelButton: true,
                confirmButtonText: 'Sí, eliminar',
                cancelButtonText: 'Cancelar'
            });
            if (conf.isConfirmed) {
                try {
                    await eliminarTorneo(idEliminar);
                    mostrarToast('Torneo eliminado correctamente.', 'info');
                    await cargarTorneosAdmin();
                } catch (err) {
                    mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Entendido' });
                }
            }
        }
    });

    /* ==================== CRUD CLIPS ==================== */
    const formClip = document.getElementById('form-admin-clip');
    const tablaClips = document.getElementById('tabla-clips');
    const msgClip = document.getElementById('mensaje-admin-clip');
    const btnCancelarClip = document.getElementById('btn-cancelar-clip');
    const btnGuardarClip = document.getElementById('btn-guardar-clip');
    const tituloFormClip = document.getElementById('titulo-form-clip');
    const campoVideoAdmin = document.getElementById('campo-video-admin');

    let listaClips = [];

    const resetFormClip = () => {
        formClip.reset();
        document.getElementById('admin-clip-id').value = '';
        tituloFormClip.textContent = 'Agregar nuevo clip';
        btnCancelarClip.style.display = 'none';
        campoVideoAdmin.style.display = 'flex';
    };

    const cargarClipsAdmin = async () => {
        tablaClips.innerHTML = '<tr><td colspan="7" style="text-align:center;">⏳ Cargando publicaciones...</td></tr>';
        try {
            listaClips = await obtenerClips();
            if (listaClips.length === 0) {
                tablaClips.innerHTML = '<tr><td colspan="7" style="text-align:center;">No hay publicaciones registradas todavía.</td></tr>';
                return;
            }
            tablaClips.innerHTML = listaClips.map(c => `
                <tr>
                    <td>#${escaparHtml(c.id)}</td>
                    <td><strong>${escaparHtml(c.titulo)}</strong></td>
                    <td>${escaparHtml(c.juego)}</td>
                    <td>${escaparHtml(c.categoria)}</td>
                    <td>${escaparHtml(c.autor)}</td>
                    <td>${c.video_url ? 'Clip (Video)' : (c.tiene_imagen || c.imagen_url ? 'Post con imagen' : 'Post texto')}</td>
                    <td class="admin-tabla__acciones">
                        <button type="button" class="btn-editar" data-editar-clip="${c.id}">Editar</button>
                        <button type="button" class="btn-eliminar" data-eliminar-clip="${c.id}">Eliminar</button>
                    </td>
                </tr>
            `).join('');
        } catch (err) {
            tablaClips.innerHTML = `<tr><td colspan="7" style="text-align:center;">⚠️ ${escaparHtml(err.message)}</td></tr>`;
        }
    };

    formClip.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgClip.textContent = '';
        msgClip.className = 'torneos-form__mensaje';

        const idEditando = document.getElementById('admin-clip-id').value;
        const titulo = document.getElementById('admin-clip-titulo').value.trim();
        const juego = document.getElementById('admin-clip-juego').value.trim();
        const categoria = document.getElementById('admin-clip-categoria').value;
        const descripcion = document.getElementById('admin-clip-descripcion').value.trim();
        const archivoVideo = document.getElementById('admin-clip-video').files[0] || null;

        const error = validarClip({ titulo, descripcion, juego }, archivoVideo, false);
        if (error) {
            msgClip.textContent = `⚠️ ${error}`;
            msgClip.className = 'torneos-form__mensaje torneos-form__mensaje--error';
            if (titulo.length < 3) document.getElementById('admin-clip-titulo')?.focus();
            else if (!juego) document.getElementById('admin-clip-juego')?.focus();
            else if (descripcion.length < 5) document.getElementById('admin-clip-descripcion')?.focus();
            return;
        }

        btnGuardarClip.disabled = true;
        btnGuardarClip.textContent = 'Guardando...';

        try {
            if (idEditando) {
                await actualizarClip(idEditando, { titulo, juego, categoria, descripcion });
                msgClip.textContent = '✅ Clip actualizado correctamente.';
                mostrarToast('Publicación actualizada correctamente.');
            } else {
                const formData = new FormData();
                formData.append('titulo', titulo);
                formData.append('juego', juego);
                formData.append('categoria', categoria);
                formData.append('descripcion', descripcion);
                if (archivoVideo) formData.append('video', archivoVideo);
                await subirClip(formData);
                msgClip.textContent = '✅ Clip publicado correctamente.';
                mostrarToast('Publicación creada correctamente.');
            }
            msgClip.className = 'torneos-form__mensaje torneos-form__mensaje--exito';
            resetFormClip();
            await cargarClipsAdmin();
        } catch (err) {
            msgClip.textContent = `⚠️ ${err.message}`;
            msgClip.className = 'torneos-form__mensaje torneos-form__mensaje--error';
        } finally {
            btnGuardarClip.disabled = false;
            btnGuardarClip.textContent = 'Guardar clip';
        }
    });

    btnCancelarClip.addEventListener('click', resetFormClip);

    tablaClips.addEventListener('click', async (e) => {
        const idEditar = e.target.dataset.editarClip;
        const idEliminar = e.target.dataset.eliminarClip;

        if (idEditar) {
            const c = listaClips.find(item => String(item.id) === String(idEditar));
            if (!c) return;
            document.getElementById('admin-clip-id').value = c.id;
            document.getElementById('admin-clip-titulo').value = c.titulo;
            document.getElementById('admin-clip-juego').value = c.juego;
            document.getElementById('admin-clip-categoria').value = c.categoria;
            document.getElementById('admin-clip-descripcion').value = c.descripcion;
            tituloFormClip.textContent = `Editando clip #${c.id}`;
            btnCancelarClip.style.display = 'inline-flex';
            campoVideoAdmin.style.display = 'none';
            formClip.scrollIntoView({ behavior: 'smooth' });
        }

        if (idEliminar) {
            const conf = await mostrarAlerta({
                title: '¿Eliminar publicación?',
                text: 'También se borrará el archivo multimedia del servidor si existe.',
                showCancelButton: true,
                confirmButtonText: 'Sí, eliminar',
                cancelButtonText: 'Cancelar'
            });
            if (conf.isConfirmed) {
                try {
                    await eliminarClip(idEliminar);
                    mostrarToast('Publicación eliminada correctamente.', 'info');
                    await cargarClipsAdmin();
                } catch (err) {
                    mostrarAlerta({ title: 'Error', text: err.message, confirmButtonText: 'Entendido' });
                }
            }
        }
    });

    /* ==================== GESTIÓN DE USUARIOS ==================== */
    const tablaUsuarios = document.getElementById('tabla-usuarios');

    const cargarUsuariosAdmin = async () => {
        tablaUsuarios.innerHTML = '<tr><td colspan="7" style="text-align:center;">⏳ Cargando usuarios...</td></tr>';
        try {
            const usuarios = await obtenerUsuarios(true);
            tablaUsuarios.innerHTML = usuarios.map(u => `
                <tr>
                    <td>#${escaparHtml(u.id)}</td>
                    <td><strong>${escaparHtml(u.gamertag)}</strong></td>
                    <td>${escaparHtml(u.nombre)} ${escaparHtml(u.apellido)}</td>
                    <td>${escaparHtml(u.correo)}</td>
                    <td>${escaparHtml(formatearNombrePlataforma(u.plataforma))}</td>
                    <td>${escaparHtml(u.rol === 'admin' ? 'Administrador' : 'Jugador')}</td>
                    <td class="admin-tabla__acciones">
                        <button type="button" class="btn-editar" data-rol-usuario="${u.id}" data-gamertag="${escaparHtml(u.gamertag)}" data-nuevo-rol="${u.rol === 'admin' ? 'usuario' : 'admin'}">
                            Hacer ${u.rol === 'admin' ? 'usuario' : 'admin'}
                        </button>
                        <button type="button" class="btn-eliminar" data-eliminar-usuario="${u.id}" data-gamertag="${escaparHtml(u.gamertag)}">Eliminar</button>
                    </td>
                </tr>
            `).join('');
        } catch (err) {
            tablaUsuarios.innerHTML = `<tr><td colspan="7" style="text-align:center;">⚠️ ${escaparHtml(err.message)}</td></tr>`;
        }
    };

    tablaUsuarios.addEventListener('click', async (e) => {
        const idRol = e.target.dataset.rolUsuario;
        const nuevoRol = e.target.dataset.nuevoRol;
        const idEliminar = e.target.dataset.eliminarUsuario;
        const gamertagObjetivo = e.target.dataset.gamertag || 'este usuario';

        try {
            if (idRol && nuevoRol) {
                const etiquetaRol = nuevoRol === 'admin' ? 'Administrador' : 'Jugador';
                const confRol = await mostrarAlerta({
                    title: `¿Cambiar rol de ${gamertagObjetivo}?`,
                    text: `Se asignará el rol de ${etiquetaRol}.`,
                    showCancelButton: true,
                    confirmButtonText: 'Confirmar cambio',
                    cancelButtonText: 'Cancelar'
                });
                if (!confRol.isConfirmed) return;

                await cambiarRolUsuario(idRol, nuevoRol);
                mostrarToast(`Rol de ${gamertagObjetivo} actualizado a ${etiquetaRol}.`);
                await cargarUsuariosAdmin();
            }
            if (idEliminar) {
                const conf = await mostrarAlerta({
                    title: `¿Eliminar a ${gamertagObjetivo}?`,
                    text: 'Esta acción eliminará la cuenta seleccionada.',
                    showCancelButton: true,
                    confirmButtonText: 'Eliminar',
                    cancelButtonText: 'Cancelar'
                });
                if (conf.isConfirmed) {
                    await eliminarUsuario(idEliminar);
                    mostrarToast(`Cuenta ${gamertagObjetivo} eliminada.`, 'info');
                    await cargarUsuariosAdmin();
                }
            }
        } catch (err) {
            mostrarAlerta({ title: 'Aviso', text: err.message, confirmButtonText: 'Entendido' });
        }
    });

    await Promise.all([
        cargarTorneosAdmin(),
        cargarClipsAdmin(),
        cargarUsuariosAdmin()
    ]);
});
