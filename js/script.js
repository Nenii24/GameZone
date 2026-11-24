document.addEventListener('DOMContentLoaded', () => {

    /* Menu Hamburguesa 
       - Abre y cierra el menú de navegación con classList.toggle en movil y escritorio */
    const btnHamburguesa = document.getElementById('btn-hamburguesa');
    const barraLateral = document.querySelector('.barra-lateral');

    if (btnHamburguesa && barraLateral) {
        // Función para abrir y cerrar (expandir y colapsar) el menú
        const alternarMenu = () => {
            // Alternamos clases con classList.toggle
            barraLateral.classList.toggle('menu-abierto');
            btnHamburguesa.classList.toggle('activo');
            document.body.classList.toggle('menu-expandido');
        };

        // Evento click en el botón hamburguesa
        btnHamburguesa.addEventListener('click', alternarMenu);

        // Si el usuario presiona una opción del menú en pantallas pequeñas, cerramos el menú
        const enlacesMenu = barraLateral.querySelectorAll('a');
        enlacesMenu.forEach(enlace => {
            enlace.addEventListener('click', () => {
                if (window.innerWidth < 768 && barraLateral.classList.contains('menu-abierto')) {
                    alternarMenu();
                }
            });
        });
    }


    /* Interaccion modo claro y oscuro con persistencia en localStorage */
    const botonesTema = document.querySelectorAll('.btn-tema');
    const CLAVE_TEMA = 'ultihub_tema';

    // Función para sincronizar los iconos y textos de los botones según el tema activo
    const actualizarBotonesTema = (esOscuro) => {
        botonesTema.forEach(btn => {
            const icono = btn.querySelector('.btn-tema__icono');
            const texto = btn.querySelector('.btn-tema__texto');

            if (esOscuro) {
                if (icono) icono.textContent = '☀️';
                if (texto) texto.textContent = 'Modo Claro';
                btn.setAttribute('title', 'Cambiar a modo claro');
                btn.setAttribute('aria-label', 'Cambiar a modo claro');
            } else {
                if (icono) icono.textContent = '🌙';
                if (texto) texto.textContent = 'Modo Oscuro';
                btn.setAttribute('title', 'Cambiar a modo oscuro');
                btn.setAttribute('aria-label', 'Cambiar a modo oscuro');
            }
        });
    };

    // Al cargar la página, leemos el tema guardado en localStorage con JSON.parse
    const temaGuardado = localStorage.getItem(CLAVE_TEMA);
    if (temaGuardado) {
        try {
            const configTema = JSON.parse(temaGuardado);
            document.body.classList.toggle('modo-oscuro', Boolean(configTema.modoOscuro));
        } catch (error) {
            console.warn('No se pudo leer la preferencia de tema guardada:', error);
        }
    }
    actualizarBotonesTema(document.body.classList.contains('modo-oscuro'));

    const alternarModoTema = () => {
        // Alternar la clase 'modo-oscuro' en el <body> usando classList.toggle
        document.body.classList.toggle('modo-oscuro');

        // Verificamos si la clase está activa con classList.contains
        const esOscuro = document.body.classList.contains('modo-oscuro');

        // Guardamos la preferencia en localStorage como JSON usando JSON.stringify
        localStorage.setItem(CLAVE_TEMA, JSON.stringify({ modoOscuro: esOscuro }));

        // Actualizamos los textos e iconos de todos los botones de tema en la interfaz
        actualizarBotonesTema(esOscuro);
    };

    // Asignamos el evento click a los botones de tema (móvil y escritorio)
    botonesTema.forEach(btn => {
        btn.addEventListener('click', alternarModoTema);
    });


    /* Interaccion buscar y filtrar */
    const inputBusqueda = document.getElementById('busqueda');
    const tarjetasComunidad = document.querySelectorAll('.tarjeta-video');
    const contenedorTarjetas = document.querySelector('.comunidad__tarjetas');

    // Creamos dinámicamente un contenedor de aviso por si ninguna tarjeta coincide
    const avisoSinResultados = document.createElement('div');
    avisoSinResultados.id = 'aviso-sin-resultados';
    avisoSinResultados.className = 'mensaje-sin-resultados';
    avisoSinResultados.textContent = 'No se encontraron publicaciones que coincidan con tu búsqueda.';
    avisoSinResultados.style.display = 'none';

    if (contenedorTarjetas) {
        contenedorTarjetas.appendChild(avisoSinResultados);
    }

    if (inputBusqueda) {
        inputBusqueda.addEventListener('input', () => {
            // Obtenemos el texto ingresado en minúsculas y sin espacios a los lados
            const filtro = inputBusqueda.value.toLowerCase().trim();
            let tarjetasVisibles = 0;

            // Recorremos las tarjetas de contenido existente
            tarjetasComunidad.forEach(tarjeta => {
                // Obtenemos el texto completo de la tarjeta (título, descripción, autor, etc.)
                const textoTarjeta = tarjeta.textContent.toLowerCase();

                // Mostramos u ocultamos el elemento según si coincide con la búsqueda
                if (textoTarjeta.includes(filtro)) {
                    tarjeta.classList.remove('oculta'); // Mostrar contenido
                    tarjetasVisibles++;
                } else {
                    tarjeta.classList.add('oculta');    // Ocultar contenido
                }
            });

            // Si el usuario escribió algo y no hay coincidencias, mostramos el aviso visual
            if (tarjetasVisibles === 0 && filtro !== '') {
                avisoSinResultados.style.display = 'block';
            } else {
                avisoSinResultados.style.display = 'none';
            }
        });

        // Tecla Escape para limpiar la búsqueda rápidamente
        inputBusqueda.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                inputBusqueda.value = '';
                // Disparamos el evento input para restablecer la vista
                inputBusqueda.dispatchEvent(new Event('input'));
            }
        });
    }


    /* Torneos con fetch hacia la API en PHP, manejo de carga/errores, favoritos en localStorage y SweetAlert2 */
    const API_TORNEOS = 'api/torneos.php';
    const contenedorTorneos = document.getElementById('contenedor-torneos');
    const estadoTorneos = document.getElementById('estado-torneos');
    const btnSoloFavoritos = document.getElementById('btn-solo-favoritos');
    const btnRecargarTorneos = document.getElementById('btn-recargar-torneos');
    const formTorneo = document.getElementById('form-torneo');
    const mensajeFormTorneo = document.getElementById('mensaje-form-torneo');
    const btnGuardarTorneo = document.getElementById('btn-guardar-torneo');
    const CLAVE_FAVORITOS = 'ultihub_favoritos';

    let listaTorneos = [];
    let mostrarSoloFavoritos = false;

    // Escapamos texto para evitar inyección de HTML al renderizar datos recibidos de la API
    const escaparHtml = (texto) => {
        const div = document.createElement('div');
        div.textContent = String(texto ?? '');
        return div.innerHTML;
    };

    // Formateamos fechas YYYY-MM-DD para mostrarlas de forma legible en las tarjetas
    const formatearFecha = (fecha) => {
        if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
            const [anio, mes, dia] = fecha.split('-').map(Number);
            const fechaObj = new Date(anio, mes - 1, dia);
            return fechaObj.toLocaleDateString('es-MX', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });
        }
        return String(fecha ?? '');
    };

    // Mostramos mensajes de error o éxito dentro del formulario de torneos
    const mostrarMensajeFormTorneo = (texto, tipo) => {
        if (!mensajeFormTorneo) return;
        mensajeFormTorneo.textContent = texto;
        mensajeFormTorneo.className = `torneos-form__mensaje torneos-form__mensaje--${tipo}`;
    };

    // Limpiamos el contenedor de mensajes del formulario de torneos
    const limpiarMensajeFormTorneo = () => {
        if (!mensajeFormTorneo) return;
        mensajeFormTorneo.textContent = '';
        mensajeFormTorneo.className = 'torneos-form__mensaje';
    };

    // Función auxiliar para mostrar avisos con SweetAlert2 respetando el estilo de las tarjetas del sitio
    const mostrarAlerta = (opciones) => {
        if (typeof Swal !== 'undefined') {
            return Swal.fire({
                buttonsStyling: false,
                customClass: {
                    popup: 'ultihub-alerta',
                    title: 'ultihub-alerta__titulo',
                    htmlContainer: 'ultihub-alerta__texto',
                    actions: 'ultihub-alerta__acciones',
                    confirmButton: 'ultihub-alerta__btn-confirmar',
                    cancelButton: 'ultihub-alerta__btn-cancelar'
                },
                ...opciones
            });
        }
        alert(opciones.text || opciones.title || 'Aviso');
        return Promise.resolve({ isConfirmed: true });
    };

    // Leemos los IDs de torneos favoritos desde localStorage usando JSON.parse
    const obtenerFavoritos = () => {
        try {
            const datos = localStorage.getItem(CLAVE_FAVORITOS);
            return datos ? JSON.parse(datos) : [];
        } catch (error) {
            console.warn('Error al leer favoritos de localStorage:', error);
            return [];
        }
    };

    // Guardamos los IDs de torneos favoritos en localStorage usando JSON.stringify
    const guardarFavoritos = (favoritos) => {
        localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
    };

    // Actualizamos el contador del botón de favoritos en la interfaz
    const actualizarContadorFavoritos = () => {
        if (!btnSoloFavoritos) return;
        const total = obtenerFavoritos().length;
        btnSoloFavoritos.textContent = `★ Favoritos (${total})`;
        btnSoloFavoritos.classList.toggle('activo', mostrarSoloFavoritos);
    };

    // Consultamos un torneo individual en la API usando GET /api/torneos.php?id=N
    const verDetalleTorneo = async (idTorneo) => {
        try {
            const respuesta = await fetch(`${API_TORNEOS}?id=${encodeURIComponent(idTorneo)}`);
            let datos = null;
            try {
                datos = await respuesta.json();
            } catch (_) {
                datos = null;
            }

            if (!respuesta.ok || !datos) {
                throw new Error(datos?.error || `Error HTTP ${respuesta.status} al consultar el torneo`);
            }

            mostrarAlerta({
                title: datos.titulo,
                text: `ID #${datos.id} • Juego: ${datos.juego} • Fecha: ${formatearFecha(datos.fecha)} • Cupos: ${datos.cupos} participantes • Plataforma: ${datos.plataforma}`,
                confirmButtonText: 'Cerrar'
            });
        } catch (error) {
            console.error('Error al consultar el detalle del torneo:', error);
            mostrarAlerta({
                title: 'No se pudo cargar el detalle',
                text: error.message || 'Ocurrió un error al consultar la API.',
                confirmButtonText: 'Entendido'
            });
        }
    };

    // Renderizamos las tarjetas de torneos en el DOM
    const renderizarTorneos = () => {
        if (!contenedorTorneos || !estadoTorneos) return;

        const favoritos = obtenerFavoritos();
        const torneosAMostrar = mostrarSoloFavoritos
            ? listaTorneos.filter(torneo => favoritos.includes(torneo.id))
            : listaTorneos;

        contenedorTorneos.innerHTML = '';
        actualizarContadorFavoritos();

        if (torneosAMostrar.length === 0) {
            estadoTorneos.innerHTML = `<div class="torneos-api__cargando">${
                mostrarSoloFavoritos
                    ? 'Aún no tienes torneos guardados en favoritos.'
                    : 'No hay torneos disponibles por el momento.'
            }</div>`;
            return;
        }

        estadoTorneos.innerHTML = '';

        torneosAMostrar.forEach(torneo => {
            const esFavorito = favoritos.includes(torneo.id);
            const fechaLegible = formatearFecha(torneo.fecha);

            const tarjeta = document.createElement('article');
            tarjeta.className = 'tarjeta-torneo';
            tarjeta.innerHTML = `
                <div class="tarjeta-torneo__top">
                    <span class="tarjeta-torneo__juego">${escaparHtml(torneo.juego)}</span>
                    <span class="tarjeta-torneo__badge">#${escaparHtml(torneo.id)}</span>
                </div>
                <h3 class="tarjeta-torneo__titulo">${escaparHtml(torneo.titulo)}</h3>
                <ul class="tarjeta-torneo__detalles">
                    <li>📅 Fecha: ${escaparHtml(fechaLegible)}</li>
                    <li>👥 Cupos: ${escaparHtml(torneo.cupos)} participantes</li>
                    <li>🎮 Plataforma: ${escaparHtml(torneo.plataforma)}</li>
                </ul>
                <div class="tarjeta-torneo__acciones">
                    <button type="button" class="tarjeta-torneo__btn-inscribir">Inscribirse</button>
                    <button type="button" class="tarjeta-torneo__btn-detalle" title="Consultar detalle desde la API">Detalle</button>
                    <button type="button" class="tarjeta-torneo__btn-fav ${esFavorito ? 'favorito' : ''}" title="${esFavorito ? 'Quitar de favoritos' : 'Guardar en favoritos'}" aria-label="Guardar torneo en favoritos">
                        ${esFavorito ? '★' : '☆'}
                    </button>
                </div>
            `;

            // Evento para confirmar inscripción usando SweetAlert2 sin icono de interrogación
            const btnInscribir = tarjeta.querySelector('.tarjeta-torneo__btn-inscribir');
            if (btnInscribir) {
                btnInscribir.addEventListener('click', () => {
                    mostrarAlerta({
                        title: `¿Inscribirse a ${torneo.titulo}?`,
                        text: `Juego: ${torneo.juego} • Fecha: ${fechaLegible}`,
                        showCancelButton: true,
                        confirmButtonText: 'Sí, inscribirme',
                        cancelButtonText: 'Cancelar'
                    }).then((resultado) => {
                        if (resultado.isConfirmed) {
                            mostrarAlerta({
                                title: '¡Inscripción confirmada!',
                                text: `Tu lugar en "${torneo.titulo}" ha sido registrado.`,
                                confirmButtonText: 'Aceptar'
                            });
                        }
                    });
                });
            }

            // Evento para consultar el torneo individual con GET /api/torneos.php?id=N
            const btnDetalle = tarjeta.querySelector('.tarjeta-torneo__btn-detalle');
            if (btnDetalle) {
                btnDetalle.addEventListener('click', () => {
                    verDetalleTorneo(torneo.id);
                });
            }

            // Evento para agregar o quitar el torneo de favoritos en localStorage
            const btnFav = tarjeta.querySelector('.tarjeta-torneo__btn-fav');
            if (btnFav) {
                btnFav.addEventListener('click', () => {
                    let actuales = obtenerFavoritos();
                    const yaExiste = actuales.includes(torneo.id);

                    if (yaExiste) {
                        actuales = actuales.filter(id => id !== torneo.id);
                    } else {
                        actuales.push(torneo.id);
                    }

                    // Guardamos la lista actualizada en localStorage con JSON.stringify
                    guardarFavoritos(actuales);
                    renderizarTorneos();

                    // Mostramos una notificación rápida tipo toast con SweetAlert2
                    mostrarAlerta({
                        toast: true,
                        position: 'bottom-end',
                        title: yaExiste ? '☆ Eliminado de favoritos' : '★ Guardado en favoritos',
                        showConfirmButton: false,
                        timer: 1800
                    });
                });
            }

            contenedorTorneos.appendChild(tarjeta);
        });
    };

    // Obtenemos los torneos desde la API en PHP usando fetch con manejo de carga y errores
    const cargarTorneos = async () => {
        if (!contenedorTorneos || !estadoTorneos) return;

        // Mostramos el mensaje de carga mientras llegan los datos
        contenedorTorneos.innerHTML = '';
        estadoTorneos.innerHTML = '<div class="torneos-api__cargando">⏳ Cargando torneos disponibles...</div>';

        try {
            const respuesta = await fetch(API_TORNEOS);
            let datos = null;
            try {
                datos = await respuesta.json();
            } catch (_) {
                datos = null;
            }

            // Si la respuesta HTTP no es correcta o no llegó un arreglo JSON, lanzamos error
            if (!respuesta.ok) {
                throw new Error(datos?.error || `Error HTTP ${respuesta.status} al obtener los torneos`);
            }

            if (!Array.isArray(datos)) {
                throw new Error('La API no devolvió una lista JSON válida. Verifica que estés usando un servidor PHP.');
            }

            listaTorneos = datos;
            renderizarTorneos();
        } catch (error) {
            // Avisamos al usuario con un mensaje claro y un botón para reintentar
            console.error('Error al cargar torneos con fetch:', error);
            estadoTorneos.innerHTML = `
                <div class="torneos-api__error">
                    <p>⚠️ No se pudieron cargar los torneos desde la API. ${escaparHtml(error.message || 'Verifica que el servidor PHP esté activo.')}</p>
                    <button type="button" class="torneos-api__btn-reintentar" id="btn-reintentar-torneos">Reintentar</button>
                </div>
            `;

            const btnReintentar = document.getElementById('btn-reintentar-torneos');
            if (btnReintentar) {
                btnReintentar.addEventListener('click', cargarTorneos);
            }
        }
    };

    // Enviamos un nuevo torneo en JSON con POST y actualizamos la lista sin recargar la página
    if (formTorneo) {
        formTorneo.addEventListener('submit', async (e) => {
            e.preventDefault();
            limpiarMensajeFormTorneo();

            const titulo = document.getElementById('torneo-titulo')?.value.trim() || '';
            const juego = document.getElementById('torneo-juego')?.value.trim() || '';
            const fecha = document.getElementById('torneo-fecha')?.value.trim() || '';
            const cuposTexto = document.getElementById('torneo-cupos')?.value.trim() || '';
            const plataforma = document.getElementById('torneo-plataforma')?.value.trim() || '';
            const cupos = Number(cuposTexto);

            // Validamos primero en el front antes de enviar la petición al servidor
            if (titulo.length < 3) {
                mostrarMensajeFormTorneo('El título del torneo debe tener al menos 3 caracteres.', 'error');
                return;
            }

            if (juego.length < 2) {
                mostrarMensajeFormTorneo('El nombre del juego debe tener al menos 2 caracteres.', 'error');
                return;
            }

            if (!fecha) {
                mostrarMensajeFormTorneo('Selecciona una fecha para el torneo.', 'error');
                return;
            }

            if (!cuposTexto || !Number.isInteger(cupos) || cupos <= 0) {
                mostrarMensajeFormTorneo('Los cupos deben ser un número entero positivo.', 'error');
                return;
            }

            if (!plataforma) {
                mostrarMensajeFormTorneo('Selecciona una plataforma para el torneo.', 'error');
                return;
            }

            if (btnGuardarTorneo) {
                btnGuardarTorneo.disabled = true;
                btnGuardarTorneo.textContent = 'Guardando...';
            }

            try {
                const respuesta = await fetch(API_TORNEOS, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        titulo,
                        juego,
                        fecha,
                        cupos,
                        plataforma
                    })
                });

                let datosRespuesta = null;
                try {
                    datosRespuesta = await respuesta.json();
                } catch (_) {
                    datosRespuesta = null;
                }

                // Si la API responde 422 u otro código de error, mostramos el mensaje en el formulario
                if (!respuesta.ok || !datosRespuesta) {
                    const mensajeError = datosRespuesta?.error || `Error HTTP ${respuesta.status} al guardar el torneo.`;
                    mostrarMensajeFormTorneo(`⚠️ ${mensajeError}`, 'error');
                    return;
                }

                // Limpiamos el formulario y actualizamos la lista desde la API sin recargar la página
                formTorneo.reset();
                mostrarSoloFavoritos = false;
                await cargarTorneos();

                mostrarMensajeFormTorneo(`✅ Torneo "${datosRespuesta.titulo}" agregado correctamente (ID #${datosRespuesta.id}).`, 'exito');

                mostrarAlerta({
                    toast: true,
                    position: 'bottom-end',
                    title: '🏆 Torneo agregado a la lista',
                    showConfirmButton: false,
                    timer: 2000
                });
            } catch (error) {
                console.error('Error al enviar el nuevo torneo:', error);
                mostrarMensajeFormTorneo('⚠️ No se pudo conectar con la API. Verifica que el servidor PHP esté activo.', 'error');
            } finally {
                if (btnGuardarTorneo) {
                    btnGuardarTorneo.disabled = false;
                    btnGuardarTorneo.textContent = 'Agregar torneo';
                }
            }
        });
    }

    if (btnSoloFavoritos) {
        btnSoloFavoritos.addEventListener('click', () => {
            mostrarSoloFavoritos = !mostrarSoloFavoritos;
            renderizarTorneos();
        });
    }

    if (btnRecargarTorneos) {
        btnRecargarTorneos.addEventListener('click', cargarTorneos);
    }

    // Conectamos también el botón principal de noticias destacadas con SweetAlert2
    const btnInscribirDestacado = document.querySelector('.noticias-destacadas__btn');
    if (btnInscribirDestacado) {
        btnInscribirDestacado.addEventListener('click', () => {
            mostrarAlerta({
                title: 'Overwatch Weekly Tournament',
                text: '¿Deseas confirmar tu inscripción al torneo destacado?',
                showCancelButton: true,
                confirmButtonText: 'Inscribirme',
                cancelButtonText: 'Cancelar'
            }).then((res) => {
                if (res.isConfirmed) {
                    mostrarAlerta({
                        title: '¡Registrado!',
                        text: 'Te enviaremos los detalles de la partida pronto.',
                        confirmButtonText: 'Aceptar'
                    });
                }
            });
        });
    }

    // Iniciamos la carga de torneos al abrir la página
    cargarTorneos();

    // Manejo del envío del formulario de registro con validación y SweetAlert2
    const formRegistro = document.getElementById('form-registro');
    if (formRegistro) {
        formRegistro.addEventListener('submit', (e) => {
            e.preventDefault();
            const edad = Number(document.getElementById('edad')?.value || 0);
            const password = document.getElementById('password')?.value || '';
            const regexPassword = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

            if (edad < 13) {
                mostrarAlerta({
                    title: 'Edad no válida',
                    text: 'Debes tener al menos 13 años para registrarte.',
                    confirmButtonText: 'Entendido'
                });
                return;
            }

            if (!regexPassword.test(password)) {
                mostrarAlerta({
                    title: 'Contraseña insegura',
                    text: 'Debe tener mínimo 8 caracteres, al menos un número y un carácter especial.',
                    confirmButtonText: 'Entendido'
                });
                return;
            }

            const gamertag = document.getElementById('gamertag')?.value.trim() || 'Gamer';
            mostrarAlerta({
                title: '¡Registro completado!',
                text: `Bienvenido a UltiHub, ${gamertag}. Tu cuenta ha sido registrada.`,
                confirmButtonText: 'Aceptar'
            }).then(() => {
                formRegistro.reset();
            });
        });
    }

});
