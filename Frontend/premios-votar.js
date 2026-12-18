const campo = document.getElementById("buscar-nominado");
const lista = document.getElementById("nominado");
const siguiente = document.getElementById("premios-siguiente");

// Conservar la fila gris y quitar los encabezados que dejaban el hueco.
const opcionInicial = lista.querySelector('option[value=""]');
opcionInicial.hidden = false;

for (const grupo of lista.querySelectorAll("optgroup")) {
    grupo.replaceWith(...grupo.querySelectorAll("option"));
}

campo.type = "text";
campo.placeholder = "Escribe o selecciona un nombre";
campo.setAttribute("aria-controls", lista.id);
document.querySelector('label[for="buscar-nominado"]').textContent = "Elige a una persona";
document.querySelector('label[for="nominado"]').hidden = true;
lista.setAttribute("aria-label", "Nominados");
lista.size = 6;
lista.value = "";
lista.hidden = true;
siguiente.disabled = true;

// Buscar sin distinguir mayúsculas ni tildes.
function normalizar(texto) {
    return texto.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function abrirLista(busqueda = "") {

    const votanteActual = selectorVotante.value;

    for (const opcion of lista.options) {

        // Conservar la opción inicial.
        if (opcion.value === "") {
            opcion.hidden = false;
            continue;
        }

        // Impedir que la persona se seleccione a sí misma.
        const esVotanteActual =
            opcion.value === votanteActual;

        opcion.disabled = esVotanteActual;

        opcion.hidden =
            esVotanteActual ||
            !normalizar(opcion.textContent).includes(busqueda);
    }

    lista.hidden = false;
}

campo.addEventListener("click", () => abrirLista());

campo.addEventListener("input", () => {
    lista.value = "";
    siguiente.disabled = true;
    abrirLista(normalizar(campo.value));
});

// Confirmar el nombre elegido y cerrar la lista.
lista.addEventListener("change", () => {
    if (!lista.value) return;

    campo.value = lista.selectedOptions[0].textContent.trim();
    lista.hidden = true;
    siguiente.disabled = false;
    campo.focus();
});

document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !lista.hidden) {
        lista.hidden = true;
        campo.focus();
    }
});

document.addEventListener("click", (evento) => {
    if (evento.target !== campo && !lista.contains(evento.target)) {
        lista.hidden = true;
    }
});

const anterior = document.getElementById("premios-anterior");
const progreso = document.getElementById("premios-progreso");
const titulo = document.getElementById("titulo-pregunta");
const pregunta = campo.closest("fieldset").querySelector("legend");

const preguntas = [
    {
        titulo: "Ya viene en camino",
        texto: "¿Quién es el que siempre dice “ya voy saliendo” cuando todavía se está bañando?"
    },
    {
        titulo: "Por si acaso",
        texto: "¿Quién crees que va a traer la maleta más gigante como si se fuera a vivir un mes al campamento?"
    },
    {
        titulo: "Batería infinita",
        texto: "¿Quién tiene tanta energía que probablemente no va a dejar dormir a nadie en la cabaña?"
    },
    {
        titulo: "Reportero/a sin cámara",
        texto: "¿Quién es el que siempre se entera de todo lo que pasa en el grupo antes que los demás?"
    },
    {
        titulo: "Catador/a oficial",
        texto: "¿Quién es el primero en hacer fila cuando anuncian que la comida está lista?"
    },
    {
        titulo: "Más chistoso/a",
        texto: "¿Quién siempre tiene el comentario preciso para hacer reír a todos?"
    },
    {
        titulo: "Buen Samaritano/a",
        texto: "¿Quién siempre está dispuesto a ayudar o prestar sus cosas sin que se lo pidan?"
    },
    {
        titulo: "Consejero/a estrella",
        texto: "¿A quién acudes cuando necesitas ser escuchado, un buen consejo o una oración?"
    },
    {
        titulo: "Enciclopedia bíblica",
        texto: "¿Quién se sabe todas las respuestas en las trivias o encuentra los versículos más rápido?"
    },
    {
        titulo: "Adorador/a apasionado/a",
        texto: "¿Quién se entrega por completo y canta con el corazón en cada tiempo de alabanza?"
    }
];

const votos = [];
const votantesQueTerminaron = new Set();

let indicePregunta = 0;
let etapa = "pregunta";

const formularioPregunta = campo.closest("fieldset");

// El resumen se muestra dentro de la misma tarjeta.
const resumen = document.createElement("fieldset");
const encabezadoResumen = document.createElement("legend");
const contenidoResumen = document.createElement("div");

resumen.append(encabezadoResumen, contenidoResumen);
formularioPregunta.after(resumen);

function mostrarPregunta() {
    etapa = "pregunta";
    const actual = preguntas[indicePregunta];

    progreso.textContent = `Pregunta ${indicePregunta + 1} de ${preguntas.length}`;
    titulo.textContent = actual.titulo;
    pregunta.textContent = actual.texto;

    resumen.hidden = true;
    formularioPregunta.hidden = false;
    lista.value = votos[indicePregunta] ?? "";
    campo.value = lista.value ? lista.selectedOptions[0].textContent.trim() : "";
    lista.hidden = true;

    anterior.hidden = indicePregunta === 0;
    anterior.disabled = indicePregunta === 0;
    siguiente.disabled = !lista.value;
    siguiente.textContent = indicePregunta === preguntas.length - 1
        ? "Revisar votos"
        : "Siguiente";
}

function mostrarResumen() {
    etapa = "revision";
    progreso.textContent = `${preguntas.length} de ${preguntas.length} respondidas`;
    titulo.textContent = "Revisa tus votos";
    encabezadoResumen.textContent = "Tus elecciones";

    // Mostrar únicamente las elecciones de la persona que está votando.
    const elecciones = document.createElement("ol");
        elecciones.classList.add("premios-lista-votos");

    // Los emojis siguen el mismo orden que las categorías de la votación.
   // Cada título se asocia con el archivo de su propia ilustración.
const ilustracionesPorCategoria = {
    "Ya viene en camino": "ya_viene_en_camino.png",
    "Por si acaso": "por_si_a_caso.png",
    "Batería infinita": "Bateria_infinita.png",
    "Reportero/a sin cámara": "reportero_sin_camara.png",
    "Catador/a oficial": "catador_oficial.png",
    "Más chistoso/a": "mas_chistoso.png",
    "Buen Samaritano/a": "buen_samaritano.png",
    "Consejero/a estrella": "consejero_estrella.png",
    "Enciclopedia bíblica": "enciclopedia_biblica.png",
    "Adorador/a apasionado/a": "adorador_apasionado.png",
};

for (const [indice, categoria] of preguntas.entries()) {
    const nominado = Array.from(lista.options).find(
        (opcion) => opcion.value === votos[indice]
    );
    const fila = document.createElement("li");

    const tituloCategoria = document.createElement("strong");
    tituloCategoria.textContent = categoria.titulo;

    const nombreElegido = document.createElement("span");
    nombreElegido.textContent = nominado?.textContent.trim() ?? "Sin selección";

    fila.append(tituloCategoria, nombreElegido);

    const archivo = ilustracionesPorCategoria[categoria.titulo];
    if (archivo) {
        const ilustracion = document.createElement("img");
        ilustracion.className = "premios-ilustracion";
        ilustracion.alt = "";
        ilustracion.addEventListener("error", () => ilustracion.remove(), { once: true });
        ilustracion.src = `Logos/ilustraciones para la votacion/${archivo}`;
        fila.append(ilustracion);
    }

    elecciones.append(fila);
}


    contenidoResumen.replaceChildren(elecciones);
    formularioPregunta.hidden = true;
    resumen.hidden = false;
    siguiente.textContent = "Confirmar mis votos";

}

// ==================================================
// REGISTRAR VOTOS DEFINITIVAMENTE EN D1
// ==================================================

let enviandoVotos = false;

async function confirmarVotacion() {

    // Evitar envíos simultáneos.
    if (enviandoVotos) {
        return;
    }

    if (
        !selectorVotante.value ||
        !modoVotacion ||
        votos.length !== preguntas.length ||
        preguntas.some((_, indice) => !votos[indice])
    ) {
        alert("Debes completar todas las preguntas.");
        return;
    }

    enviandoVotos = true;

    siguiente.disabled = true;
    anterior.disabled = true;

    siguiente.textContent = "Guardando votos...";

    try {

        const respuesta = await fetch(
            "https://api.icec.cl/api/premios/votar",
            {
                method: "POST",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    modo: modoVotacion,
                    votanteId: selectorVotante.value,
                    votos: [...votos]
                })
            }
        );

        const datos = await respuesta.json();

        // Si ya votó o cambió la modalidad,
        // actualizar el estado desde el servidor.
        if (respuesta.status === 409) {

            alert(
                datos.mensaje ||
                "El estado de la votación ha cambiado."
            );

            window.location.reload();
            return;
        }

        if (
            !respuesta.ok ||
            datos.estado !== "OK" ||
            datos.cantidadVotos !== preguntas.length
        ) {
            throw new Error(
                datos.mensaje ||
                "No fue posible registrar los votos."
            );
        }

        // Mostrar el agradecimiento únicamente
        // después de guardar correctamente en D1.
        finalizarPrueba();

        siguiente.disabled = false;

    } catch (error) {

        console.error(
            "Error al confirmar votación:",
            error
        );

        alert(
            error.message ||
            "No pudimos guardar tus votos."
        );

        siguiente.textContent = "Confirmar mis votos";

        siguiente.disabled = false;
        anterior.disabled = false;

    } finally {

        enviandoVotos = false;

    }
}

function finalizarPrueba() {
    votantesQueTerminaron.add(selectorVotante.value);

    for (const opcion of selectorVotante.options) {
        if (opcion.value) {
            opcion.disabled = votantesQueTerminaron.has(opcion.value);
        }
    }

    const quedaAlguien = Array.from(selectorVotante.options).some(
        (opcion) => opcion.value && !opcion.disabled
    );

    etapa = quedaAlguien ? "otro-votante" : "final";
    progreso.textContent = "Premios Globos de Oro";
    titulo.textContent = "¡Gracias por participar!";
    const copaCierre = document.createElement("img");
        copaCierre.src = "Logos/cierre_votacion.png";
        copaCierre.alt = "";
        copaCierre.width = 112;
        copaCierre.height = 112;
        copaCierre.className = "premios-copa-cierre";

encabezadoResumen.replaceChildren(copaCierre, "¡Votación completada!");
    if (modoVotacion === "PRUEBA") {

    contenidoResumen.textContent =
        "Tus votos de prueba fueron registrados correctamente. No serán contabilizados en los resultados oficiales.";

} else {

    contenidoResumen.textContent = quedaAlguien
        ? "Tus votos fueron registrados correctamente. Aún queda alguien por votar en tu inscripción."
        : "¡Tus votos fueron registrados correctamente! Gracias por ser parte de los Premios Globos de Oro del Campamento ICEC 2027.";

}

    anterior.hidden = true;
    siguiente.textContent = quedaAlguien
        ? "Elegir siguiente votante"
        : "Volver a la portada";
}

siguiente.addEventListener("click", () => {
    if (etapa === "otro-votante") {
        // La siguiente persona empieza en la primera pregunta, sin votos previos.
        votos.length = 0;
        indicePregunta = 0;
        selectorVotante.value = "";
        botonEmpezar.disabled = true;
        mostrarPregunta();
        tarjetaPregunta.style.display = "none";
        pantallaVotante.hidden = false;
        return;
    }

    if (etapa === "final") {
        window.location.href = "premios.html";
        return;
    }

    if (etapa === "revision") {
    confirmarVotacion();
    return;
}

    if (!lista.value) return;

    votos[indicePregunta] = lista.value;

    if (indicePregunta === preguntas.length - 1) {
        mostrarResumen();
        return;
    }

    indicePregunta++;
    mostrarPregunta();
});

anterior.addEventListener("click", () => {
    if (etapa === "revision") {
        mostrarPregunta();
        return;
    }

    if (indicePregunta === 0) return;

    votos[indicePregunta] = lista.value;
    indicePregunta--;
    mostrarPregunta();
});

mostrarPregunta();

const pantallaVotante = document.getElementById("premios-elegir-votante");
const selectorVotante = document.getElementById("premios-votante");
const botonEmpezar = document.getElementById("premios-empezar");
const tarjetaPregunta = titulo.closest("section");

// ==================================================
// CARGAR NOMINADOS DESDE CLOUDFLARE D1
// ==================================================

async function cargarNominados() {

    campo.disabled = true;
    lista.disabled = true;
    siguiente.disabled = true;

    campo.placeholder = "Cargando nominados...";

    try {

        const respuesta = await fetch(
            "https://api.icec.cl/api/premios/nominados",
            {
                credentials: "include",
                cache: "no-store"
            }
        );

        if (!respuesta.ok) {
            throw new Error(
                "No fue posible consultar los nominados."
            );
        }

        const datos = await respuesta.json();

        if (
            datos.estado !== "OK" ||
            !Array.isArray(datos.nominados) ||
            datos.nominados.length === 0
        ) {
            throw new Error(
                "No hay nominados disponibles."
            );
        }

        // Conservar la opción inicial del selector.
        lista.replaceChildren(opcionInicial);

        // Incorporar los nominados de D1.
        for (const persona of datos.nominados) {

            lista.add(
    new Option(
        persona.nombreCompleto
            .trim()
            .toLocaleLowerCase("es-CL")
            .replace(/(^|[\s'-])(\p{L})/gu,
    (_, separador, letra) =>
        separador + letra.toLocaleUpperCase("es-CL")
),
        persona.id
    )
);

        }

        lista.value = "";
        lista.hidden = true;

        campo.disabled = false;
        lista.disabled = false;

        campo.placeholder =
            "Escribe o selecciona un nombre";

        console.log(
            "Nominados cargados:",
            datos.nominados.length
        );

        return true;

    } catch (error) {

        console.error(
            "Error al cargar nominados:",
            error
        );

        campo.placeholder =
            "No se pudieron cargar los nominados";

        campo.disabled = true;
        lista.disabled = true;
        siguiente.disabled = true;

        return false;
    }
}

// Cargar los votantes de la inscripción asociada a la sesión.
// Modalidad autorizada por el servidor.
let modoVotacion = null;

// Consultar los votantes habilitados desde el backend.
async function cargarVotantesDeLaInscripcion() {

    selectorVotante.disabled = true;
    botonEmpezar.disabled = true;

    const aviso = document.createElement("p");

    aviso.setAttribute("role", "status");
    aviso.textContent = "Verificando tu inscripción…";

    selectorVotante.after(aviso);

    try {

        const respuesta = await fetch(
            "https://api.icec.cl/api/premios/estado",
            {
                credentials: "include",
                cache: "no-store"
            }
        );

        if (respuesta.status === 401) {

            aviso.textContent =
                "Debes iniciar sesión para votar.";

            return;
        }

        if (!respuesta.ok) {
            throw new Error(
                "No fue posible consultar la votación."
            );
        }

        const datos = await respuesta.json();

        if (
            datos.estado !== "OK" ||
            !["PRUEBA", "OFICIAL"].includes(datos.modo) ||
            !Array.isArray(datos.votantes)
        ) {
            throw new Error(
                "Respuesta de votación inválida."
            );
        }

        modoVotacion = datos.modo;

        // Comprobar si la votación está abierta.
        if (!datos.abierta) {

            aviso.textContent =
                "La votación se encuentra cerrada.";

            return;
        }

        // Comprobar si existen votantes autorizados.
        if (datos.votantes.length === 0) {

            aviso.textContent =
                "Tu inscripción no tiene personas habilitadas para votar.";

            return;
        }

        // Eliminar opciones anteriores.
        selectorVotante.replaceChildren(
            new Option("Selecciona una persona", "")
        );

        selectorVotante.options[0].disabled = true;
        selectorVotante.options[0].selected = true;

        votantesQueTerminaron.clear();

        // Incorporar los votantes autorizados por el servidor.
        for (const persona of datos.votantes) {

            const nombre = persona.nombreCompleto
                .trim()
                .toLocaleLowerCase("es-CL")
                .replace(
                    /(^|[\s'-])(\p{L})/gu,
                    (_, separador, letra) =>
                        separador +
                        letra.toLocaleUpperCase("es-CL")
                );

            const etiqueta = persona.yaVoto
                ? `${nombre} · Ya votó`
                : nombre;

            const opcion = new Option(
                etiqueta,
                persona.id
            );

            opcion.disabled = persona.yaVoto === true;

            selectorVotante.add(opcion);

            if (persona.yaVoto) {
                votantesQueTerminaron.add(persona.id);
            }
        }

        const pendientes = datos.votantes.filter(
            persona => !persona.yaVoto
        );

        // Si todos votaron, impedir una nueva votación.
        if (pendientes.length === 0) {

            aviso.textContent =
                "¡Gracias por participar! Todas las personas habilitadas de tu inscripción ya votaron.";

            return;
        }

        // Identificar visualmente la modalidad de prueba.
        if (modoVotacion === "PRUEBA") {

            const indicador = document.createElement("p");

            indicador.textContent =
                "⚠️ Modo de prueba — Los votos no serán contabilizados en la votación oficial.";

            indicador.style.cssText = `
                background: #fff3cd;
                color: #664d03;
                padding: 12px;
                border-radius: 8px;
                text-align: center;
                font-weight: 700;
                margin-bottom: 16px;
            `;

            pantallaVotante.before(indicador);
        }

        // Cargar nominados desde D1.
        aviso.textContent = "Cargando nominados…";

        const nominadosCargados =
            await cargarNominados();

        if (!nominadosCargados) {

            aviso.textContent =
                "No pudimos cargar los nominados. Recarga la página.";

            return;
        }

        aviso.remove();

        // Si solamente queda una persona, comenzar
        // directamente con la primera pregunta.
        if (pendientes.length === 1) {

            selectorVotante.value = pendientes[0].id;

            pantallaVotante.hidden = true;

            tarjetaPregunta.style.removeProperty(
                "display"
            );

            return;
        }

        selectorVotante.disabled = false;

    } catch (error) {

        console.error(
            "Error al consultar votantes:",
            error
        );

        aviso.textContent =
            "No pudimos consultar la votación. Recarga la página.";

    }
}

// Mostrar la pantalla de entrada mientras se consulta la inscripción.
tarjetaPregunta.style.display = "none";
pantallaVotante.hidden = false;

selectorVotante.addEventListener("change", () => {
    botonEmpezar.disabled = selectorVotante.value === "";
});

botonEmpezar.addEventListener("click", () => {
    if (!selectorVotante.value) return;

    pantallaVotante.hidden = true;
    tarjetaPregunta.style.removeProperty("display");
});

cargarVotantesDeLaInscripcion();