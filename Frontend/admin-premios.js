// ==================================================
// ADMINISTRACIÓN - PREMIOS GLOBOS DE ORO
// ==================================================

const API_PREMIOS = "https://api.icec.cl/api/admin/premios";

const obtener = id => document.getElementById(id);

const panel = obtener("premios-admin-datos");
const mensaje = obtener("premios-admin-mensaje");
const modalidad = obtener("premios-admin-modalidad");
const categoria = obtener("premios-admin-categoria");

const botonActualizar = obtener("premios-admin-actualizar");
const botonAbrir = obtener("premios-admin-abrir");
const botonCerrar = obtener("premios-admin-cerrar");
const botonExcel = obtener("premios-admin-excel");
const botonPDF = obtener("premios-admin-pdf");

let datosPremios = null;
let procesando = false;


// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function formatearNombre(nombre) {
    return String(nombre ?? "")
        .trim()
        .toLocaleLowerCase("es-CL")
        .replace(
            /(^|[\s'-])(\p{L})/gu,
            (_, separador, letra) =>
                separador + letra.toLocaleUpperCase("es-CL")
        );
}

function normalizar(texto) {
    return String(texto ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "");
}

function mostrarMensaje(texto, error = false) {

    mensaje.hidden = !texto;
    mensaje.textContent = texto;
    mensaje.style.color = error ? "#a12626" : "";
}

function agregarCelda(fila, valor) {

    const celda = document.createElement("td");

    celda.textContent = valor ?? "";

    fila.append(celda);

    return celda;
}

function tipoPersona(persona) {

    if (persona.esLider) return "Líder";

    return persona.tipo === "acompanante"
        ? "Acompañante"
        : "Participante principal";
}

function bloquearControles(bloqueados) {

    modalidad.disabled = bloqueados;
    categoria.disabled = bloqueados;

    botonActualizar.disabled = bloqueados;
    botonAbrir.disabled = bloqueados;
    botonCerrar.disabled = bloqueados;
    botonExcel.disabled = bloqueados;
    botonPDF.disabled = bloqueados;
}


// ==================================================
// MOSTRAR ESTADO DE LA VOTACIÓN
// ==================================================

function mostrarConfiguracion() {

    const config = datosPremios.configuracion;

    const oficialAbierta =
        Number(config.oficial_abierta) === 1;

    const pruebaAbierta =
        Number(config.prueba_abierta) === 1;

    const estado = obtener("premios-admin-estado");

    if (config.modo === "OFICIAL" && oficialAbierta) {

        estado.textContent = "🟢 Votación oficial abierta";

    } else if (config.modo === "PRUEBA" && pruebaAbierta) {

        estado.textContent = "🟡 Votación de prueba abierta";

    } else {

        estado.textContent = "🔴 Votación cerrada";
    }

    botonAbrir.disabled =
        config.modo === "OFICIAL" && oficialAbierta;

    botonCerrar.disabled =
        !oficialAbierta && !pruebaAbierta;
}


// ==================================================
// INDICADORES GENERALES
// ==================================================

function mostrarIndicadores() {

    const resumen = datosPremios.resumen;

    obtener("premios-admin-habilitados").textContent =
        resumen.habilitados;

    obtener("premios-admin-votantes").textContent =
        resumen.completados;

    obtener("premios-admin-pendientes").textContent =
        resumen.pendientes;

    obtener("premios-admin-porcentaje").textContent =
        `${resumen.porcentaje}%`;
}


// ==================================================
// CARGAR CATEGORÍAS
// ==================================================

function mostrarCategorias() {

    const seleccionAnterior = categoria.value;

    categoria.replaceChildren();

    for (const item of datosPremios.categorias) {

        categoria.add(
            new Option(item.nombre, String(item.id))
        );
    }

    if (
        datosPremios.categorias.some(
            item => String(item.id) === seleccionAnterior
        )
    ) {
        categoria.value = seleccionAnterior;
    }

    mostrarResultadosCategoria();
}


// ==================================================
// RESULTADOS Y GRÁFICOS
// ==================================================

function mostrarResultadosCategoria() {

    if (!datosPremios) return;

    const actual = datosPremios.categorias.find(
        item => String(item.id) === categoria.value
    );

    if (!actual) return;

    const tabla = obtener("premios-admin-resultados");
    const grafico = obtener("premios-admin-grafico");
    const empate = obtener("premios-admin-empate");

    tabla.replaceChildren();
    grafico.replaceChildren();

    empate.hidden = !actual.empate;

    empate.textContent =
        "⚠️ Existe un empate en el primer lugar.";

    if (actual.ranking.length === 0) {

        const fila = document.createElement("tr");
        const celda = agregarCelda(
            fila,
            "Todavía no hay votos registrados."
        );

        celda.colSpan = 4;
        tabla.append(fila);

        return;
    }

    for (const persona of actual.ranking) {

        const nombre = formatearNombre(
            persona.nombreCompleto
        );

        // TABLA DE RESULTADOS
        const fila = document.createElement("tr");

        agregarCelda(
            fila,
            persona.posicion === 1
                ? "🏆 1"
                : persona.posicion
        );

        agregarCelda(fila, nombre);
        agregarCelda(fila, persona.votos);
        agregarCelda(fila, `${persona.porcentaje}%`);

        if (persona.posicion === 1) {
            fila.classList.add("premios-primer-lugar");
        }

        tabla.append(fila);

        // GRÁFICO DE BARRAS
        const barra = document.createElement("div");

        barra.className = "premios-admin-barra";

        const etiqueta = document.createElement("div");

        etiqueta.className = "premios-admin-barra-etiqueta";

        const textoNombre = document.createElement("span");
        textoNombre.textContent = nombre;

        const textoVotos = document.createElement("strong");

        textoVotos.textContent =
            `${persona.votos} votos · ${persona.porcentaje}%`;

        etiqueta.append(textoNombre, textoVotos);

        const progreso = document.createElement("progress");

        progreso.max = 100;
        progreso.value = persona.porcentaje;

        progreso.setAttribute("aria-label", nombre);

        barra.append(etiqueta, progreso);

        grafico.append(barra);
    }
}


// ==================================================
// CONTROL DE PARTICIPACIÓN
// ==================================================

function mostrarParticipacion() {

    if (!datosPremios) return;

    const tabla = obtener("premios-admin-participacion");

    const busqueda = normalizar(
        obtener("premios-admin-buscar").value
    );

    const filtro = obtener("premios-admin-filtro").value;

    tabla.replaceChildren();

    const personas = datosPremios.votantes.filter(persona => {

        const coincideNombre = normalizar(
            persona.nombreCompleto
        ).includes(busqueda);

        const coincideEstado =
            filtro === "TODOS" ||
            (filtro === "VOTO" && persona.yaVoto) ||
            (filtro === "PENDIENTE" && !persona.yaVoto);

        return coincideNombre && coincideEstado;
    });

    for (const persona of personas) {

        const fila = document.createElement("tr");

        agregarCelda(
            fila,
            formatearNombre(persona.nombreCompleto)
        );

        agregarCelda(fila, tipoPersona(persona));

        const estado = agregarCelda(
            fila,
            persona.yaVoto ? "Ya votó" : "Pendiente"
        );

        estado.className = persona.yaVoto
            ? "premios-voto-completado"
            : "premios-voto-pendiente";

        tabla.append(fila);
    }

    if (personas.length === 0) {

        const fila = document.createElement("tr");

        const celda = agregarCelda(
            fila,
            "No se encontraron personas."
        );

        celda.colSpan = 3;
        tabla.append(fila);
    }
}


// ==================================================
// CONSULTAR RESULTADOS DESDE EL WORKER
// ==================================================

async function cargarResultados() {

    if (procesando) return;

    procesando = true;
    bloquearControles(true);

    mostrarMensaje("Cargando resultados...");

    try {

        const respuesta = await fetch(
            `${API_PREMIOS}/resultados?modalidad=${modalidad.value}`,
            {
                credentials: "include",
                cache: "no-store"
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok || datos.estado !== "OK") {

            throw new Error(
                datos.mensaje ||
                "No fue posible consultar los resultados."
            );
        }

        datosPremios = datos;

        mostrarIndicadores();
        mostrarCategorias();
        mostrarParticipacion();

        bloquearControles(false);
        mostrarConfiguracion();

        panel.hidden = false;

        mostrarMensaje("");

        if (
            datos.resumen.totalRegistrado >
            datos.resumen.completados
        ) {
            mostrarMensaje(
                "Existen votos registrados de personas que ya no se encuentran habilitadas."
            );
        }

    } catch (error) {

        datosPremios = null;
        panel.hidden = true;

        mostrarMensaje(error.message, true);

    } finally {

        procesando = false;
    }
}


// ==================================================
// ABRIR Y CERRAR VOTACIÓN
// ==================================================

async function cambiarConfiguracion(accion) {

    if (procesando || !datosPremios) return;

    const confirmacion = accion === "ABRIR_OFICIAL"
        ? "¿Confirmas que deseas abrir la votación oficial?"
        : "¿Confirmas que deseas cerrar la votación?";

    if (!window.confirm(confirmacion)) return;

    procesando = true;
    bloquearControles(true);

    try {

        const respuesta = await fetch(
            `${API_PREMIOS}/configuracion`,
            {
                method: "POST",
                credentials: "include",

                headers: {
                    "Content-Type": "application/json",
                    "X-ICEC-Solicitud": "web"
                },

                body: JSON.stringify({ accion })
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok || datos.estado !== "OK") {

            throw new Error(
                datos.mensaje ||
                "No fue posible modificar la votación."
            );
        }

        alert(datos.mensaje);

        if (accion === "ABRIR_OFICIAL") {
            modalidad.value = "OFICIAL";
        }

        procesando = false;

        await cargarResultados();

    } catch (error) {

        alert(error.message);

        bloquearControles(false);
        mostrarConfiguracion();

    } finally {

        procesando = false;
    }
}


// ==================================================
// EVENTOS DE LA INTERFAZ
// ==================================================

botonActualizar.addEventListener(
    "click",
    cargarResultados
);

modalidad.addEventListener(
    "change",
    cargarResultados
);

categoria.addEventListener(
    "change",
    mostrarResultadosCategoria
);

obtener("premios-admin-buscar").addEventListener(
    "input",
    mostrarParticipacion
);

obtener("premios-admin-filtro").addEventListener(
    "change",
    mostrarParticipacion
);

botonAbrir.addEventListener("click", () => {
    cambiarConfiguracion("ABRIR_OFICIAL");
});

botonCerrar.addEventListener("click", () => {
    cambiarConfiguracion("CERRAR");
});


// ==================================================
// CARGA INICIAL
// ==================================================

cargarResultados();

// ==================================================
// EXPORTAR RESULTADOS A EXCEL
// ==================================================

async function exportarExcel() {

    if (!datosPremios || procesando) return;

    if (!window.ExcelJS) {
        alert("No fue posible cargar el generador de Excel.");
        return;
    }

    botonExcel.disabled = true;

    try {

        const datos = datosPremios;

        const libro = new ExcelJS.Workbook();

        libro.creator = "ICEC Juvenil";
        libro.created = new Date();

        // HOJA 1 - RESUMEN
        const resumen = libro.addWorksheet("Resumen");

        resumen.columns = [
            { header: "Indicador", key: "indicador", width: 38 },
            { header: "Valor", key: "valor", width: 25 }
        ];

        resumen.addRows([
            ["Modalidad", datos.modalidad],
            ["Personas habilitadas", datos.resumen.habilitados],
            ["Personas que votaron", datos.resumen.completados],
            ["Personas pendientes", datos.resumen.pendientes],
            ["Participación", `${datos.resumen.porcentaje}%`],
            ["Votaciones registradas", datos.resumen.totalRegistrado],
            ["Total de votos", datos.resumen.totalVotos]
        ]);

        // HOJA 2 - RESULTADOS
        const resultados = libro.addWorksheet("Resultados");

        resultados.columns = [
            { header: "Categoría", key: "categoria", width: 32 },
            { header: "Posición", key: "posicion", width: 12 },
            { header: "Nominado", key: "nombre", width: 42 },
            { header: "Votos", key: "votos", width: 12 },
            { header: "Porcentaje", key: "porcentaje", width: 15 },
            { header: "Observación", key: "observacion", width: 25 }
        ];

        for (const categoria of datos.categorias) {

            if (categoria.ranking.length === 0) {

                resultados.addRow([
                    categoria.nombre,
                    "",
                    "Sin votos registrados",
                    0,
                    "0%",
                    ""
                ]);

                continue;
            }

            for (const persona of categoria.ranking) {

                const fila = resultados.addRow([

                    categoria.nombre,
                    persona.posicion,
                    formatearNombre(persona.nombreCompleto),
                    persona.votos,
                    `${persona.porcentaje}%`,

                    persona.posicion === 1
                        ? categoria.empate
                            ? "Empate en primer lugar"
                            : "Primer lugar"
                        : ""

                ]);

                if (persona.posicion === 1) {

                    fila.eachCell(celda => {

                        celda.font = {
                            bold: true,
                            color: { argb: "FF72510D" }
                        };

                        celda.fill = {
                            type: "pattern",
                            pattern: "solid",
                            fgColor: { argb: "FFFFE8A3" }
                        };
                    });
                }
            }
        }

        // HOJA 3 - PARTICIPACIÓN
        const participacion = libro.addWorksheet("Participación");

        participacion.columns = [
            { header: "Nombre completo", key: "nombre", width: 45 },
            { header: "Tipo de participante", key: "tipo", width: 25 },
            { header: "Estado", key: "estado", width: 22 }
        ];

        for (const persona of datos.votantes) {

            participacion.addRow([
                formatearNombre(persona.nombreCompleto),
                tipoPersona(persona),
                persona.yaVoto ? "Ya votó" : "Pendiente"
            ]);
        }

        // ESTILOS GENERALES
        libro.eachSheet(hoja => {

            const encabezado = hoja.getRow(1);

            encabezado.height = 25;

            encabezado.eachCell(celda => {

                celda.font = {
                    bold: true,
                    color: { argb: "FFFFFFFF" }
                };

                celda.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FF163A16" }
                };

                celda.alignment = {
                    vertical: "middle"
                };
            });

            hoja.views = [
                { state: "frozen", ySplit: 1 }
            ];
        });

        // GENERAR ARCHIVO
        const contenido = await libro.xlsx.writeBuffer();

        const archivo = new Blob(
            [contenido],
            {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }
        );

        const enlace = document.createElement("a");

        const url = URL.createObjectURL(archivo);

        enlace.href = url;

        enlace.download =
            `Globos_de_Oro_ICEC_2027_${datos.modalidad}.xlsx`;

        document.body.append(enlace);

        enlace.click();
        enlace.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (error) {

        console.error(error);

        alert("No fue posible generar el archivo Excel.");

    } finally {

        botonExcel.disabled = !datosPremios || procesando;
    }
}


// ==================================================
// GENERAR INFORME PARA IMPRIMIR O GUARDAR COMO PDF
// ==================================================

function exportarPDF() {

    if (!datosPremios || procesando) return;

    const datos = datosPremios;

    const ventana = window.open(
        "",
        "_blank",
        "width=1000,height=800"
    );

    if (!ventana) {

        alert(
            "Permite las ventanas emergentes para generar el informe."
        );

        return;
    }

    ventana.opener = null;

    const doc = ventana.document;

    doc.title =
        `Globos de Oro ICEC 2027 - ${datos.modalidad}`;

    const estilos = doc.createElement("style");

    estilos.textContent = `
        @page {
            size: A4;
            margin: 15mm;
        }

        body {
            font-family: Arial, sans-serif;
            color: #222;
            font-size: 12px;
        }

        h1 {
            color: #163a16;
            margin-bottom: 5px;
        }

        h2 {
            color: #163a16;
            font-size: 16px;
            margin-top: 20px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
        }

        th, td {
            padding: 7px;
            border: 1px solid #ccc;
            text-align: left;
        }

        th {
            background: #e7eee7;
        }

        .ganador {
            background: #fff0b8;
            font-weight: bold;
        }

        .categoria {
            break-inside: avoid;
        }

        tr {
            break-inside: avoid;
        }

        thead {
            display: table-header-group;
        }

        * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
        }
    `;

    doc.head.append(estilos);

    function agregarTexto(contenedor, etiqueta, texto) {

        const elemento = doc.createElement(etiqueta);

        elemento.textContent = texto;

        contenedor.append(elemento);

        return elemento;
    }

    function agregarFila(tabla, valores, encabezado = false) {

        const fila = doc.createElement("tr");

        for (const valor of valores) {

            const celda = doc.createElement(
                encabezado ? "th" : "td"
            );

            celda.textContent = valor;

            fila.append(celda);
        }

        tabla.append(fila);

        return fila;
    }

    doc.body.replaceChildren();

    agregarTexto(
        doc.body,
        "h1",
        "Premios Globos de Oro"
    );

    agregarTexto(
        doc.body,
        "p",
        `Campamento ICEC 2027 · Modalidad ${datos.modalidad}`
    );

    agregarTexto(
        doc.body,
        "p",
        `Informe generado: ${new Date().toLocaleString(
            "es-CL",
            { timeZone: "America/Santiago" }
        )}`
    );

    // RESUMEN GENERAL
    agregarTexto(doc.body, "h2", "Resumen de participación");

    const tablaResumen = doc.createElement("table");

    agregarFila(tablaResumen, [
        "Indicador",
        "Resultado"
    ], true);

    agregarFila(tablaResumen, [
        "Personas habilitadas",
        datos.resumen.habilitados
    ]);

    agregarFila(tablaResumen, [
        "Personas que votaron",
        datos.resumen.completados
    ]);

    agregarFila(tablaResumen, [
        "Votaciones pendientes",
        datos.resumen.pendientes
    ]);

    agregarFila(tablaResumen, [
        "Participación",
        `${datos.resumen.porcentaje}%`
    ]);

    agregarFila(tablaResumen, [
        "Total de votos registrados",
        datos.resumen.totalVotos
    ]);

    doc.body.append(tablaResumen);

    // RESULTADOS DE LAS DIEZ CATEGORÍAS
    for (const categoria of datos.categorias) {

        const seccion = doc.createElement("section");

        seccion.className = "categoria";

        agregarTexto(
            seccion,
            "h2",
            categoria.nombre
        );

        agregarTexto(
            seccion,
            "p",
            `Total de votos: ${categoria.totalVotos}`
        );

        if (categoria.empate) {

            agregarTexto(
                seccion,
                "p",
                "Existe un empate en el primer lugar."
            );
        }

        const tabla = doc.createElement("table");

        const cabecera = doc.createElement("thead");
        const cuerpo = doc.createElement("tbody");

        agregarFila(cabecera, [
            "Posición",
            "Nominado",
            "Votos",
            "Porcentaje"
        ], true);

        if (categoria.ranking.length === 0) {

            agregarFila(cuerpo, [
                "-",
                "Sin votos registrados",
                "0",
                "0%"
            ]);
        }

        for (const persona of categoria.ranking) {

            const fila = agregarFila(cuerpo, [

                persona.posicion,
                formatearNombre(persona.nombreCompleto),
                persona.votos,
                `${persona.porcentaje}%`

            ]);

            if (persona.posicion === 1) {
                fila.className = "ganador";
            }
        }

        tabla.append(cabecera, cuerpo);

        seccion.append(tabla);

        doc.body.append(seccion);
    }

    ventana.focus();

    ventana.print();
}


// ==================================================
// EVENTOS DE EXPORTACIÓN
// ==================================================

botonExcel.addEventListener(
    "click",
    exportarExcel
);

botonPDF.addEventListener(
    "click",
    exportarPDF
);