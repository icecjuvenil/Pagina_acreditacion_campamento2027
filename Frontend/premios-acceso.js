// ==================================================
// CONTROL AUTOMÁTICO DE ACCESO A GLOBOS DE ORO
// ==================================================

(function () {

    const API_ESTADO_PREMIOS =
        "https://api.icec.cl/api/premios/estado";

    let consultaEnCurso = null;

    async function consultarEstado() {

        try {

            const respuesta = await fetch(
                API_ESTADO_PREMIOS,
                {
                    method: "GET",
                    credentials: "include",
                    cache: "no-store"
                }
            );

            if (!respuesta.ok) {
                return false;
            }

            const datos = await respuesta.json();

            return (
                datos.estado === "OK" &&
                datos.modo === "OFICIAL" &&
                datos.abierta === true &&
                Array.isArray(datos.votantes) &&
                datos.votantes.length > 0
            );

        } catch (error) {

            console.error(
                "No fue posible consultar los Globos de Oro:",
                error
            );

            return false;
        }
    }

    async function actualizarAccesos() {

        if (!consultaEnCurso) {

            consultaEnCurso = consultarEstado()
                .finally(() => {
                    consultaEnCurso = null;
                });
        }

        const habilitado = await consultaEnCurso;

        const accesos = document.querySelectorAll(
            "#acceso-premios, [data-premios-acceso]"
        );

        for (const acceso of accesos) {
            acceso.hidden = !habilitado;
        }

        return habilitado;
    }

    window.ICECPremios = {
        actualizarAccesos
    };

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            actualizarAccesos
        );

    } else {

        actualizarAccesos();
    }

    window.addEventListener("pageshow", evento => {

        if (evento.persisted) {
            actualizarAccesos();
        }
    });

    document.addEventListener("visibilitychange", () => {

        if (document.visibilityState === "visible") {
            actualizarAccesos();
        }
    });

})();