
// ==================================================
// 1. PLAZO, CAMPAMENTO Y CUPOS
// ==================================================

(() => {

    const contadorCampamento =
        document.querySelector(".contador-campamento");

    const salidaDiasCierreAcreditacion =
        document.getElementById("dias-cierre-acreditacion");

    const salidaEstadoAcreditacion =
        document.getElementById("estado-acreditacion");

    const salidaDiasCampamento =
        document.getElementById("dias-campamento");

    const salidaCuposDisponibles =
        document.getElementById("cupos-disponibles");

    const botonAcreditacion =
        document.querySelector(".boton-acreditacion");

    // Detiene solamente esta sección si falta algún elemento.
    if (
        !contadorCampamento ||
        !salidaDiasCierreAcreditacion ||
        !salidaEstadoAcreditacion ||
        !salidaDiasCampamento ||
        !salidaCuposDisponibles
    ) {
        return;
    }

    // Fechas oficiales.
    const fechaInicioAcreditacion =
        new Date(2026, 10, 6, 0, 0, 0);

    const fechaFinAcreditacion =
        new Date(2026, 11, 15, 23, 59, 59);

    const fechaInicioCampamento =
        new Date(2027, 0, 8, 19, 30, 0);

    // Los líderes también se descuentan de estos 90 cupos.
    const TOTAL_CUPOS_CAMPAMENTO = 90;

    const ACREDITACIONES_REGISTRADAS = 0;

    const MILISEGUNDOS_POR_DIA =
        1000 * 60 * 60 * 24;

    const enlaceOriginalAcreditacion =
        botonAcreditacion?.getAttribute("href") ||
        "acreditacion.html";

    // Obtener una fecha sin horas.
    function obtenerInicioDelDia(fecha) {
        return new Date(
            fecha.getFullYear(),
            fecha.getMonth(),
            fecha.getDate()
        );
    }

    // Calcular días restantes.
    function calcularDiasCalendario(
        fechaDestino,
        fechaActual
    ) {

        const destino =
            obtenerInicioDelDia(fechaDestino);

        const actual =
            obtenerInicioDelDia(fechaActual);

        return Math.max(
            0,
            Math.ceil(
                (destino - actual) /
                MILISEGUNDOS_POR_DIA
            )
        );
    }

    // Habilitar o bloquear el botón Acredítate.
    function cambiarDisponibilidadBoton(disponible) {

        if (!botonAcreditacion) return;

        botonAcreditacion.classList.toggle(
            "deshabilitado",
            !disponible
        );

        botonAcreditacion.setAttribute(
            "aria-disabled",
            String(!disponible)
        );

        if (disponible) {

            botonAcreditacion.setAttribute(
                "href",
                enlaceOriginalAcreditacion
            );

            botonAcreditacion.removeAttribute("tabindex");

        } else {

            botonAcreditacion.removeAttribute("href");

            botonAcreditacion.setAttribute(
                "tabindex",
                "-1"
            );
        }
    }

    // Actualizar plazo de acreditaciones.
    function actualizarPlazoAcreditacion(fechaActual) {

        if (fechaActual < fechaInicioAcreditacion) {

            salidaDiasCierreAcreditacion.textContent = "--";

            salidaEstadoAcreditacion.textContent =
                "Acreditaciones próximamente";

            cambiarDisponibilidadBoton(false);

            return;
        }

        if (fechaActual > fechaFinAcreditacion) {

            salidaDiasCierreAcreditacion.textContent = "0";

            salidaEstadoAcreditacion.textContent =
                "Acreditaciones cerradas";

            cambiarDisponibilidadBoton(false);

            return;
        }

        const diasParaCerrar = calcularDiasCalendario(
            fechaFinAcreditacion,
            fechaActual
        );

        salidaDiasCierreAcreditacion.textContent =
            String(diasParaCerrar);

        if (diasParaCerrar === 0) {

            salidaEstadoAcreditacion.textContent =
                "Último día para acreditarte";

        } else {

            salidaEstadoAcreditacion.textContent =
                "días para el cierre";
        }

        cambiarDisponibilidadBoton(true);
    }

    // Actualizar días restantes para el campamento.
    function actualizarDiasCampamento(fechaActual) {

        const diasParaCampamento = calcularDiasCalendario(
            fechaInicioCampamento,
            fechaActual
        );

        salidaDiasCampamento.textContent =
            String(diasParaCampamento);

        const descripcion =
            salidaDiasCampamento.nextElementSibling;

        if (
            descripcion &&
            fechaActual >= fechaInicioCampamento
        ) {
            descripcion.textContent = "campamento en curso";
        }
    }

    // Consultar cupos disponibles desde D1.
    async function actualizarCuposDisponibles() {

        try {

            const respuesta = await fetch(
                "https://api.icec.cl/api/cupos",
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

            if (!respuesta.ok) {
                throw new Error(
                    "No se pudieron consultar los cupos."
                );
            }

            const datos = await respuesta.json();

            if (
                datos.estado !== "OK" ||
                !Number.isSafeInteger(datos.total) ||
                !Number.isSafeInteger(datos.ocupados) ||
                !Number.isSafeInteger(datos.disponibles) ||
                datos.total < 0 ||
                datos.ocupados < 0 ||
                datos.disponibles !== Math.max(
                    0,
                    datos.total - datos.ocupados
                )
            ) {
                throw new Error(
                    "Los datos de cupos no son válidos."
                );
            }

            salidaCuposDisponibles.textContent =
                String(datos.disponibles);

            contadorCampamento.querySelector(
                ".resumen-cupos"
            )?.setAttribute(
                "aria-label",
                `${datos.disponibles} cupos disponibles de ${datos.total}`
            );

        } catch (error) {

            console.error(
                "Error al consultar los cupos:",
                error
            );

            salidaCuposDisponibles.textContent = "--";
        }
    }

    // Actualizar todos los indicadores del campamento.
    function actualizarResumenCampamento() {

        const ahora = new Date();

        actualizarPlazoAcreditacion(ahora);
        actualizarDiasCampamento(ahora);
        actualizarCuposDisponibles();
    }

    actualizarResumenCampamento();

    const intervaloResumen = window.setInterval(
        actualizarResumenCampamento,
        60 * 1000
    );

    window.addEventListener(
        "beforeunload",
        () => {
            window.clearInterval(intervaloResumen);
        },
        { once: true }
    );

})();


// ==================================================
// 2. MODO QA
// ==================================================

(() => {

    const parametrosPagina =
        new URLSearchParams(window.location.search);

    const sitioLocal = [
        "localhost",
        "127.0.0.1",
        "::1"
    ].includes(window.location.hostname);

    const modoQA =
        sitioLocal &&
        parametrosPagina.get("qa") === "1";

    if (!modoQA) return;

    const enlacesAcreditacion =
        document.querySelectorAll(
            'a[href="acreditacion.html"]'
        );

    enlacesAcreditacion.forEach(enlace => {

        enlace.href = "acreditacion.html?qa=1";
    });

    console.log(
        "Modo QA iniciado desde la página principal"
    );

})();


// ==================================================
// 3. CARRUSEL DEL CAMPAMENTO ANTERIOR
// ==================================================

(() => {

    const ventanaCarrusel =
        document.querySelector(".carrusel-ventana");

    const pistaCarrusel =
        document.getElementById("carrusel-pista");

    const botonAnterior =
        document.getElementById("carrusel-anterior");

    const botonSiguiente =
        document.getElementById("carrusel-siguiente");

    const contenedorIndicadores =
        document.querySelector(".indicadores-carrusel");

    const fotografias =
        document.querySelectorAll(".diapositiva-carrusel");

    if (
        !ventanaCarrusel ||
        !pistaCarrusel ||
        !botonAnterior ||
        !botonSiguiente ||
        !contenedorIndicadores ||
        fotografias.length === 0
    ) {
        return;
    }

    botonAnterior.textContent = "‹";
    botonSiguiente.textContent = "›";

    let paginaActual = 0;
    let intervaloAutomatico = null;

    const tiempoEntreMovimientos = 4500;

    // Fotografías visibles según tamaño de pantalla.
    function obtenerCantidadVisible() {

        if (window.innerWidth <= 600) {
            return 1;
        }

        if (window.innerWidth <= 900) {
            return 2;
        }

        return 3;
    }

    function obtenerTotalPaginas() {

        return Math.ceil(
            fotografias.length /
            obtenerCantidadVisible()
        );
    }

    // Crear indicadores inferiores.
    function crearIndicadores() {

        contenedorIndicadores.innerHTML = "";

        const totalPaginas = obtenerTotalPaginas();

        for (
            let indice = 0;
            indice < totalPaginas;
            indice++
        ) {

            const indicador =
                document.createElement("button");

            indicador.type = "button";

            indicador.className =
                "indicador-carrusel";

            indicador.setAttribute(
                "aria-label",
                `Mostrar grupo ${indice + 1} de fotografías`
            );

            indicador.addEventListener(
                "click",
                () => {

                    paginaActual = indice;

                    actualizarCarrusel();
                    reiniciarMovimientoAutomatico();
                }
            );

            contenedorIndicadores.appendChild(indicador);
        }
    }

    // Actualizar posición de fotografías.
    function actualizarCarrusel() {

        const totalPaginas = obtenerTotalPaginas();

        paginaActual =
            (paginaActual + totalPaginas) % totalPaginas;

        const separacion = 16;

        const desplazamientoPorPagina =
            ventanaCarrusel.clientWidth + separacion;

        const desplazamientoMaximo = Math.max(
            0,
            pistaCarrusel.scrollWidth -
            ventanaCarrusel.clientWidth
        );

        const desplazamiento = Math.min(
            paginaActual * desplazamientoPorPagina,
            desplazamientoMaximo
        );

        pistaCarrusel.style.transform =
            `translateX(-${desplazamiento}px)`;

        actualizarIndicadores();
        actualizarFlechas(totalPaginas);
    }

    function actualizarIndicadores() {

        const indicadores =
            contenedorIndicadores.querySelectorAll(
                ".indicador-carrusel"
            );

        indicadores.forEach((indicador, indice) => {

            const estaActivo = indice === paginaActual;

            indicador.classList.toggle(
                "activo",
                estaActivo
            );

            indicador.setAttribute(
                "aria-current",
                estaActivo ? "true" : "false"
            );
        });
    }

    function actualizarFlechas(totalPaginas) {

        const hayVariasPaginas = totalPaginas > 1;

        botonAnterior.disabled = !hayVariasPaginas;
        botonSiguiente.disabled = !hayVariasPaginas;
    }

    function detenerMovimientoAutomatico() {

        if (!intervaloAutomatico) return;

        clearInterval(intervaloAutomatico);

        intervaloAutomatico = null;
    }

    function iniciarMovimientoAutomatico() {

        detenerMovimientoAutomatico();

        const reducirMovimiento = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (
            obtenerTotalPaginas() <= 1 ||
            reducirMovimiento
        ) {
            return;
        }

        intervaloAutomatico = setInterval(
            () => {

                paginaActual++;

                actualizarCarrusel();

            },
            tiempoEntreMovimientos
        );
    }

    function reiniciarMovimientoAutomatico() {

        detenerMovimientoAutomatico();
        iniciarMovimientoAutomatico();
    }

    botonAnterior.addEventListener("click", () => {

        paginaActual--;

        actualizarCarrusel();
        reiniciarMovimientoAutomatico();
    });

    botonSiguiente.addEventListener("click", () => {

        paginaActual++;

        actualizarCarrusel();
        reiniciarMovimientoAutomatico();
    });

    ventanaCarrusel.addEventListener(
        "mouseenter",
        detenerMovimientoAutomatico
    );

    ventanaCarrusel.addEventListener(
        "mouseleave",
        iniciarMovimientoAutomatico
    );

    ventanaCarrusel.addEventListener(
        "focusin",
        detenerMovimientoAutomatico
    );

    ventanaCarrusel.addEventListener(
        "focusout",
        evento => {

            if (
                !ventanaCarrusel.contains(
                    evento.relatedTarget
                )
            ) {
                iniciarMovimientoAutomatico();
            }
        }
    );

    window.addEventListener("resize", () => {

        paginaActual = 0;

        crearIndicadores();
        actualizarCarrusel();
        reiniciarMovimientoAutomatico();
    });

    document.addEventListener("visibilitychange", () => {

        if (document.hidden) {

            detenerMovimientoAutomatico();

        } else {

            iniciarMovimientoAutomatico();
        }
    });

    crearIndicadores();
    actualizarCarrusel();
    iniciarMovimientoAutomatico();

})();


// ==================================================
// 4. VISOR DE FOTOGRAFÍAS AMPLIADAS
// ==================================================

(() => {

    const visor =
        document.getElementById("visor-fotografia");

    const imagenAmpliada =
        document.getElementById("imagen-ampliada");

    const botonCerrar =
        document.getElementById("cerrar-visor");

    const botonAnterior =
        document.getElementById("fotografia-anterior");

    const botonSiguiente =
        document.getElementById("fotografia-siguiente");

    const fotografias = Array.from(
        document.querySelectorAll(
            ".diapositiva-carrusel img"
        )
    );

    if (
        !visor ||
        !imagenAmpliada ||
        !botonCerrar ||
        !botonAnterior ||
        !botonSiguiente ||
        fotografias.length === 0
    ) {
        return;
    }

    botonCerrar.textContent = "×";
    botonAnterior.textContent = "‹";
    botonSiguiente.textContent = "›";

    let indiceActual = 0;

    function mostrarFotografia(indice) {

        indiceActual =
            (indice + fotografias.length) %
            fotografias.length;

        const fotografia =
            fotografias[indiceActual];

        imagenAmpliada.src =
            fotografia.currentSrc || fotografia.src;

        imagenAmpliada.alt =
            fotografia.alt;
    }

    function abrirVisor(indice) {

        mostrarFotografia(indice);

        if (!visor.open) {
            visor.showModal();
        }
    }

    function cerrarVisor() {

        if (visor.open) {
            visor.close();
        }
    }

    fotografias.forEach((fotografia, indice) => {

        fotografia.tabIndex = 0;

        fotografia.setAttribute(
            "role",
            "button"
        );

        fotografia.setAttribute(
            "aria-label",
            `Ampliar fotografía: ${fotografia.alt}`
        );

        fotografia.addEventListener(
            "click",
            () => abrirVisor(indice)
        );

        fotografia.addEventListener(
            "keydown",
            evento => {

                if (
                    evento.key === "Enter" ||
                    evento.key === " "
                ) {

                    evento.preventDefault();

                    abrirVisor(indice);
                }
            }
        );
    });

    botonAnterior.addEventListener("click", () => {

        mostrarFotografia(indiceActual - 1);
    });

    botonSiguiente.addEventListener("click", () => {

        mostrarFotografia(indiceActual + 1);
    });

    botonCerrar.addEventListener(
        "click",
        cerrarVisor
    );

    visor.addEventListener("keydown", evento => {

        if (evento.key === "ArrowLeft") {

            mostrarFotografia(indiceActual - 1);
        }

        if (evento.key === "ArrowRight") {

            mostrarFotografia(indiceActual + 1);
        }
    });

    visor.addEventListener("click", evento => {

        if (evento.target === visor) {

            cerrarVisor();
        }
    });

    visor.addEventListener("close", () => {

        imagenAmpliada.src = "";
        imagenAmpliada.alt = "";
    });

})();


// ==================================================
// 5. CARRUSEL UNIFICADO DE INICIO — GLOBOS DE ORO
// ==================================================

(() => {

    const API_ESTADO_PUBLICO =
        "https://api.icec.cl/api/premios/estado-publico";

    const obtener = id => document.getElementById(id);

    const carrusel = obtener("carrusel-portada");

    const pista = obtener("carrusel-portada-pista");

    const portadaCampamento = obtener("portada-campamento");

    const portadaPremios = obtener("portada-premios");

    const navegacion = obtener("navegacion-portada");

    const anterior = obtener("portada-anterior");

    const siguiente = obtener("portada-siguiente");

    const pausar = obtener("portada-pausar");

    const modal = obtener("modal-premios");

    const botonAbrir = obtener("abrir-modal-premios");

    const botonCerrar = obtener("cerrar-modal-premios");

    // Evitar errores si falta algún elemento del HTML.
    if (
        !carrusel ||
        !pista ||
        !portadaCampamento ||
        !portadaPremios ||
        !navegacion ||
        !anterior ||
        !siguiente ||
        !pausar ||
        !modal ||
        !botonAbrir ||
        !botonCerrar
    ) {
        return;
    }

    const puntos = Array.from(
        navegacion.querySelectorAll(
            "[data-portada-indice]"
        )
    );

    const movimientoReducido = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    const permiteHover = window.matchMedia(
        "(hover: hover)"
    );

    let premiosDisponibles = false;
    let diapositivaActual = 0;
    let consultandoEstado = false;
    let pausado = movimientoReducido.matches;
    let temporizadorAvance = null;


    // ==================================================
    // MOSTRAR DIAPOSITIVA
    // ==================================================

    function mostrarDiapositiva(indice) {

        diapositivaActual =
            premiosDisponibles && indice === 1
                ? 1
                : 0;

        pista.style.transform =
            `translateX(-${diapositivaActual * 100}%)`;

        const mostrandoPremios =
            diapositivaActual === 1;

        portadaCampamento.inert =
            mostrandoPremios;

        portadaPremios.inert =
            !mostrandoPremios;

        if (mostrandoPremios) {

            portadaCampamento.setAttribute(
                "aria-hidden",
                "true"
            );

            portadaPremios.removeAttribute(
                "aria-hidden"
            );

        } else {

            portadaCampamento.removeAttribute(
                "aria-hidden"
            );

            portadaPremios.setAttribute(
                "aria-hidden",
                "true"
            );
        }

        // Sincronizar los puntos inferiores.
        for (const punto of puntos) {

            punto.setAttribute(
                "aria-pressed",
                String(
                    Number(punto.dataset.portadaIndice) ===
                    diapositivaActual
                )
            );
        }
    }

    function cambiarDiapositiva() {

        if (premiosDisponibles) {

            mostrarDiapositiva(
                diapositivaActual === 0 ? 1 : 0
            );
        }
    }


    // ==================================================
    // CONTROL DE PAUSA
    // ==================================================

    function actualizarBotonPausa() {

        pausar.textContent =
            pausado ? "▶" : "❚❚";

        pausar.setAttribute(
            "aria-label",
            pausado
                ? "Reproducir carrusel"
                : "Pausar carrusel"
        );
    }

    function reiniciarAvanceAutomatico() {

        window.clearInterval(temporizadorAvance);

        temporizadorAvance = null;

        if (!premiosDisponibles || pausado) {
            return;
        }

        temporizadorAvance = window.setInterval(() => {

            if (
                document.hidden ||
                modal.open ||
                (
                    permiteHover.matches &&
                    carrusel.matches(":hover")
                ) ||
                carrusel.contains(document.activeElement)
            ) {
                return;
            }

            cambiarDiapositiva();

        }, 7000);
    }


    // ==================================================
    // APLICAR ESTADO DE LA VOTACIÓN
    // ==================================================

    function aplicarEstado(disponible) {

        const cambio =
            premiosDisponibles !== disponible;

        premiosDisponibles = disponible;

        carrusel.classList.toggle(
            "premios-disponibles",
            premiosDisponibles
        );

        if (premiosDisponibles) {

            // Mostrar ambas diapositivas para permitir
            // el desplazamiento de la pista.
            portadaPremios.hidden = false;

            navegacion.hidden = false;

            if (cambio) {

                mostrarDiapositiva(0);

                reiniciarAvanceAutomatico();
            }

        } else {

            // Regresar a la imagen oficial del campamento.
            mostrarDiapositiva(0);

            if (modal.open) {

                modal.close();
            }

            portadaPremios.hidden = true;

            navegacion.hidden = true;

            reiniciarAvanceAutomatico();
        }
    }


    // ==================================================
    // CONSULTAR ESTADO PÚBLICO DESDE CLOUDFLARE
    // ==================================================

    async function actualizarEstadoPublico() {

        if (consultandoEstado) return;

        consultandoEstado = true;

        let disponible = false;

        try {

            const respuesta = await fetch(
                API_ESTADO_PUBLICO,
                {
                    method: "GET",
                    credentials: "omit",
                    cache: "no-store"
                }
            );

            if (respuesta.ok) {

                const datos = await respuesta.json();

                disponible =
                    datos.estado === "OK" &&
                    datos.abierta === true;
            }

        } catch (error) {

            console.error(
                "No se pudo consultar la votación:",
                error
            );

        } finally {

            consultandoEstado = false;
        }

        aplicarEstado(disponible);
    }


    // ==================================================
    // FLECHAS DE NAVEGACIÓN
    // ==================================================

    function navegar() {

        cambiarDiapositiva();

        reiniciarAvanceAutomatico();
    }

    anterior.addEventListener(
        "click",
        navegar
    );

    siguiente.addEventListener(
        "click",
        navegar
    );


    // ==================================================
    // INDICADORES DE DIAPOSITIVAS
    // ==================================================

    for (const punto of puntos) {

        punto.addEventListener("click", () => {

            if (!premiosDisponibles) return;

            mostrarDiapositiva(
                Number(punto.dataset.portadaIndice)
            );

            reiniciarAvanceAutomatico();
        });
    }

    pausar.addEventListener("click", () => {

        pausado = !pausado;

        actualizarBotonPausa();

        reiniciarAvanceAutomatico();
    });


    // ==================================================
    // MODAL DE INVITACIÓN A VOTAR
    // ==================================================

    botonAbrir.addEventListener("click", () => {

        if (
            premiosDisponibles &&
            diapositivaActual === 1 &&
            !modal.open
        ) {

            modal.showModal();
        }
    });

    botonCerrar.addEventListener("click", () => {

        if (modal.open) {

            modal.close();
        }
    });

    modal.addEventListener(
        "close",
        reiniciarAvanceAutomatico
    );


    // ==================================================
    // ACTUALIZAR APERTURA Y CIERRE AUTOMÁTICAMENTE
    // ==================================================

    window.setInterval(() => {

        if (!document.hidden) {

            actualizarEstadoPublico();
        }

    }, 60000);

    document.addEventListener(
        "visibilitychange",
        () => {

            if (!document.hidden) {

                actualizarEstadoPublico();
            }
        }
    );

    window.addEventListener("pageshow", evento => {

        if (evento.persisted) {

            actualizarEstadoPublico();
        }
    });

    movimientoReducido.addEventListener(
        "change",
        evento => {

            if (evento.matches) {

                pausado = true;

                actualizarBotonPausa();

                reiniciarAvanceAutomatico();
            }
        }
    );


    // ==================================================
    // INICIALIZACIÓN
    // ==================================================

    aplicarEstado(false);

    actualizarBotonPausa();

    actualizarEstadoPublico();

})();
