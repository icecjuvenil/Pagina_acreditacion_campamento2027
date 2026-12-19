/*
 * CAMPAMENTO JUVENIL ICEC 2027
 * Premios Globos de Oro
 * Cloudflare Workers + D1
 */

// Edad mínima: 12 años al inicio del campamento.
const FECHA_LIMITE_NACIMIENTO = "2015-01-08";

// Usuario excluido de los premios.
const CORREO_EXCLUIDO = "margsvera@gmail.com";

// Líderes autorizados como nominados.
const LIDERES_NOMINADOS = [
    33, // Ricardo Elias Salinas Andreus
    29, // Andrea Fernandez
    68, // Daniel Esteban Salinas Andreus
    67, // Ana Belén Pérez Yañez
    44, // Victoria Valdebenito Flores
    45, // Natalia Belén Valdebenito Flores
    34, // Katherine Cubillos Arancibia
    24, // Marco Antonio Brante Brante
    27, // Natalia Avello Arancibia
    28, // Ignacia Salinas Espinoza
    36  // Camila Moreno Arriagada
];

// Líderes autorizados para votar.
const LIDERES_VOTANTES = [
    ...LIDERES_NOMINADOS,
    22, // Carlos Moises Miranda Arriagada
    35  // Yanina Stephanie Salinas Andreus
];

// ==================================================
// CONFIGURACIÓN DE LA VOTACIÓN
// ==================================================

// Participantes autorizados para realizar pruebas.
const VOTANTES_PRUEBA = [
    24 // Marco Antonio Brante Brante
];

// Categorías oficiales de los Globos de Oro.
// Los identificadores deben mantenerse estables.
const CATEGORIAS_PREMIOS = [
    { id: 1, nombre: "Ya viene en camino" },
    { id: 2, nombre: "Por si acaso" },
    { id: 3, nombre: "Batería infinita" },
    { id: 4, nombre: "Reportero/a sin cámara" },
    { id: 5, nombre: "Catador/a oficial" },
    { id: 6, nombre: "Más chistoso/a" },
    { id: 7, nombre: "Buen Samaritano/a" },
    { id: 8, nombre: "Consejero/a estrella" },
    { id: 9, nombre: "Enciclopedia bíblica" },
    { id: 10, nombre: "Adorador/a apasionado/a" }
];

// Respuestas JSON sin almacenamiento en caché.
function responder(datos, estado = 200) {
    return Response.json(datos, {
        status: estado,
        headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

// Consultar nominados desde la base de datos.
export async function manejarPremiosNominados(
    request,
    env,
    { usuarioDeSesion, ORIGENES_PERMITIDOS }
) {

    // Permitir únicamente solicitudes GET.
    if (request.method !== "GET") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    // Validar origen de la solicitud.
    const origen = request.headers.get("Origin");

    if (!origen || !ORIGENES_PERMITIDOS.includes(origen)) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        // Validar sesión.
        const usuario = await usuarioDeSesion(
            request,
            env
        );

        if (!usuario) {
            return responder({
                mensaje: "Debes iniciar sesión."
            }, 401);
        }

        if (
            usuario.rol !== "PARTICIPANTE" &&
            usuario.rol !== "ADMINISTRADOR"
        ) {
            return responder({
                mensaje: "No tienes permiso."
            }, 403);
        }

        // Verificar acreditación de quien consulta.
        if (usuario.rol !== "ADMINISTRADOR") {

            const acreditacion = await env.DB.prepare(`
                SELECT p.id
                FROM participantes p
                INNER JOIN usuarios u
                    ON u.id = p.usuario_id
                WHERE p.usuario_id = ?
                    AND p.cancelada = 0
                    AND u.activo = 1
                    AND LOWER(TRIM(u.correo)) <> ?
                    AND EXISTS (
                        SELECT 1
                        FROM pagos pg
                        WHERE pg.participante_id = p.id
                            AND pg.estado = 'APROBADO'
                    )
            `).bind(
                Number(usuario.id),
                CORREO_EXCLUIDO
            ).first();

            if (!acreditacion) {
                return responder({
                    mensaje: "No tienes una acreditación habilitada."
                }, 403);
            }
        }

        // Generar parámetros SQL para líderes autorizados.
        const parametrosLideres =
            LIDERES_NOMINADOS.map(() => "?").join(",");

        // Consultar participantes principales y acompañantes.
        const resultado = await env.DB.prepare(`

            SELECT
                p.id,
                p.nombre_completo,
                'participante' AS tipo,
                p.beneficio_lider AS es_lider

            FROM participantes p

            INNER JOIN usuarios u
                ON u.id = p.usuario_id

            WHERE p.cancelada = 0
                AND u.activo = 1
                AND LOWER(TRIM(u.correo)) <> ?

                AND (
                    (
                        p.beneficio_lider = 0
                        AND p.fecha_nacimiento <= ?
                    )
                    OR
                    (
                        p.beneficio_lider = 1
                        AND p.id IN (${parametrosLideres})
                    )
                )

            UNION ALL

            SELECT
                a.id,
                a.nombre_completo,
                'acompanante' AS tipo,
                0 AS es_lider

            FROM acompanantes a

            INNER JOIN participantes p
                ON p.id = a.participante_id

            INNER JOIN usuarios u
                ON u.id = p.usuario_id

            WHERE p.cancelada = 0
                AND u.activo = 1
                AND LOWER(TRIM(u.correo)) <> ?
                AND a.fecha_nacimiento <= ?

            ORDER BY nombre_completo COLLATE NOCASE

        `).bind(
            CORREO_EXCLUIDO,
            FECHA_LIMITE_NACIMIENTO,
            ...LIDERES_NOMINADOS,
            CORREO_EXCLUIDO,
            FECHA_LIMITE_NACIMIENTO
        ).all();

        // Entregar únicamente los datos necesarios.
        const nominados = (resultado.results || [])
            .map(persona => ({
                id: `${persona.tipo}-${persona.id}`,
                nombreCompleto: persona.nombre_completo,
                tipo: persona.tipo,
                esLider: Number(persona.es_lider) === 1
            }));

        return responder({
            estado: "OK",
            cantidad: nominados.length,
            nominados
        });

    } catch (error) {

        console.error(
            "Error al consultar nominados:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible cargar los nominados."
        }, 500);
    }
}
// ==================================================
// CONSULTAR VOTANTES HABILITADOS
// ==================================================

async function consultarVotantesPremios(env, usuario) {

    // Consultar la modalidad configurada en D1.
    const configuracion = await env.DB.prepare(`
        SELECT
            modo,
            prueba_abierta,
            oficial_abierta
        FROM premios_configuracion
        WHERE id = 1
    `).first();

    if (!configuracion) {
        throw new Error(
            "No existe configuración de votación."
        );
    }

    const modo = configuracion.modo;

    const abierta = modo === "PRUEBA"
        ? Number(configuracion.prueba_abierta) === 1
        : Number(configuracion.oficial_abierta) === 1;

    // Si la votación está cerrada, no habilitar personas.
    if (!abierta) {
        return {
            modo,
            abierta: false,
            votantes: []
        };
    }

    // Consultar la inscripción asociada a la sesión.
    const resultado = await env.DB.prepare(`

        WITH inscripcion AS (

            SELECT
                p.id,
                p.nombre_completo,
                p.fecha_nacimiento,
                p.beneficio_lider

            FROM participantes p

            INNER JOIN usuarios u
                ON u.id = p.usuario_id

            WHERE p.usuario_id = ?
                AND p.cancelada = 0
                AND u.activo = 1
                AND LOWER(TRIM(u.correo)) <> ?

                AND EXISTS (
                    SELECT 1
                    FROM pagos pg
                    WHERE pg.participante_id = p.id
                        AND pg.estado = 'APROBADO'
                )
        )

        SELECT
            id,
            nombre_completo,
            fecha_nacimiento,
            beneficio_lider,
            'participante' AS tipo

        FROM inscripcion

        UNION ALL

        SELECT
            a.id,
            a.nombre_completo,
            a.fecha_nacimiento,
            0 AS beneficio_lider,
            'acompanante' AS tipo

        FROM acompanantes a

        INNER JOIN inscripcion i
            ON i.id = a.participante_id

        ORDER BY nombre_completo COLLATE NOCASE

    `).bind(
        Number(usuario.id),
        CORREO_EXCLUIDO
    ).all();

    const votantes = [];

    for (const persona of resultado.results || []) {

        const id = Number(persona.id);

        const esLider =
            Number(persona.beneficio_lider) === 1;

        // Validar edad mínima.
        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(
                persona.fecha_nacimiento ?? ""
            ) ||
            persona.fecha_nacimiento >
                FECHA_LIMITE_NACIMIENTO
        ) {
            continue;
        }

        // Validar líderes autorizados.
        if (
            esLider &&
            !LIDERES_VOTANTES.includes(id)
        ) {
            continue;
        }

        // En modalidad de prueba, únicamente
        // las personas expresamente autorizadas.
        if (
            modo === "PRUEBA" &&
            (
                persona.tipo !== "participante" ||
                !VOTANTES_PRUEBA.includes(id)
            )
        ) {
            continue;
        }

        // Comprobar si la persona ya emitió su voto.
        const registro = await env.DB.prepare(`
            SELECT id
            FROM premios_votantes
            WHERE modalidad = ?
                AND tipo_votante = ?
                AND votante_id = ?
            LIMIT 1
        `).bind(
            modo,
            persona.tipo,
            id
        ).first();

        votantes.push({
            id: `${persona.tipo}-${id}`,
            nombreCompleto: persona.nombre_completo,
            tipo: persona.tipo,
            esLider,
            yaVoto: Boolean(registro)
        });
    }

    return {
        modo,
        abierta,
        votantes
    };
}


// ==================================================
// API - ESTADO DE LA VOTACIÓN
// ==================================================

export async function manejarPremiosEstado(
    request,
    env,
    { usuarioDeSesion, ORIGENES_PERMITIDOS }
) {

    if (request.method !== "GET") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    const origen = request.headers.get("Origin");

    if (
        !origen ||
        !ORIGENES_PERMITIDOS.includes(origen)
    ) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        const usuario = await usuarioDeSesion(
            request,
            env
        );

        if (!usuario) {
            return responder({
                mensaje: "Debes iniciar sesión."
            }, 401);
        }

        if (
            usuario.rol !== "PARTICIPANTE" &&
            usuario.rol !== "ADMINISTRADOR"
        ) {
            return responder({
                mensaje: "No tienes permiso."
            }, 403);
        }

        const estado = await consultarVotantesPremios(
            env,
            usuario
        );

        return responder({
            estado: "OK",
            ...estado
        });

    } catch (error) {

        console.error(
            "Error al consultar estado de premios:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible consultar la votación."
        }, 500);
    }
}

// ==================================================
// API - REGISTRAR VOTACIÓN
// ==================================================

export async function manejarPremiosVotar(
    request,
    env,
    { usuarioDeSesion, ORIGENES_PERMITIDOS }
) {

    if (request.method !== "POST") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    const origen = request.headers.get("Origin");

    if (!origen || !ORIGENES_PERMITIDOS.includes(origen)) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        // Validar sesión y permisos.
        const usuario = await usuarioDeSesion(request, env);

        if (!usuario) {
            return responder({
                mensaje: "Debes iniciar sesión."
            }, 401);
        }

        if (
            usuario.rol !== "PARTICIPANTE" &&
            usuario.rol !== "ADMINISTRADOR"
        ) {
            return responder({
                mensaje: "No tienes permiso."
            }, 403);
        }

        // Recibir las respuestas.
        let datos;

        try {
            datos = await request.json();
        } catch {
            return responder({
                mensaje: "Solicitud inválida."
            }, 400);
        }

        if (
            !datos ||
            typeof datos.votanteId !== "string" ||
            !Array.isArray(datos.votos) ||
            datos.votos.length !== CATEGORIAS_PREMIOS.length
        ) {
            return responder({
                mensaje: "Debes completar las diez categorías."
            }, 400);
        }

        // Consultar permisos desde el servidor.
        const estado = await consultarVotantesPremios(
            env,
            usuario
        );

        if (!estado.abierta) {
            return responder({
                mensaje: "La votación está cerrada."
            }, 403);
        }

        if (datos.modo !== estado.modo) {
            return responder({
                mensaje: "La modalidad cambió. Recarga la página."
            }, 409);
        }

        const votante = estado.votantes.find(
            persona => persona.id === datos.votanteId
        );

        if (!votante) {
            return responder({
                mensaje: "No estás autorizado para votar."
            }, 403);
        }

        if (votante.yaVoto) {
            return responder({
                mensaje: "Esta persona ya completó su votación."
            }, 409);
        }

        // Consultar los nominados válidos.
        const respuestaNominados =
            await manejarPremiosNominados(
                new Request(request.url, {
                    method: "GET",
                    headers: request.headers
                }),
                env,
                {
                    usuarioDeSesion,
                    ORIGENES_PERMITIDOS
                }
            );

        if (!respuestaNominados.ok) {
            return responder({
                mensaje: "No fue posible validar los nominados."
            }, 503);
        }

        const datosNominados =
            await respuestaNominados.json();

        const nominadosValidos = new Set(
            datosNominados.nominados.map(
                persona => persona.id
            )
        );

        const respuestasValidadas = [];

        // Validar las diez respuestas.
        for (
            let i = 0;
            i < CATEGORIAS_PREMIOS.length;
            i++
        ) {

            const nominado = datos.votos[i];
            // Impedir que una persona vote por sí misma.
if (nominado === votante.id) {
    return responder({
        mensaje:
            `No puedes votar por ti mismo en la categoría ${i + 1}.`
    }, 400);
}

            if (
                typeof nominado !== "string" ||
                !nominadosValidos.has(nominado)
            ) {
                return responder({
                    mensaje:
                        `Nominado inválido en la categoría ${i + 1}.`
                }, 400);
            }

            const [tipo, id] = nominado.split("-");

            respuestasValidadas.push({
                categoriaId: CATEGORIAS_PREMIOS[i].id,
                tipo,
                id: Number(id)
            });
        }

        const [tipoVotante, idVotante] =
            votante.id.split("-");

        // Registrar al votante y comprobar nuevamente
        // la modalidad y apertura de la votación.
        const operaciones = [

            env.DB.prepare(`
                INSERT INTO premios_votantes (
                    modalidad,
                    tipo_votante,
                    votante_id
                )
                VALUES (
                    (
                        SELECT modo
                        FROM premios_configuracion
                        WHERE id = 1
                            AND modo = ?
                            AND (
                                (
                                    modo = 'PRUEBA'
                                    AND prueba_abierta = 1
                                )
                                OR
                                (
                                    modo = 'OFICIAL'
                                    AND oficial_abierta = 1
                                )
                            )
                    ),
                    ?,
                    ?
                )
            `).bind(
                estado.modo,
                tipoVotante,
                Number(idVotante)
            )

        ];

        // Preparar las diez respuestas.
        for (const voto of respuestasValidadas) {

            operaciones.push(

                env.DB.prepare(`
                    INSERT INTO premios_votos (
                        modalidad,
                        categoria_id,
                        tipo_nominado,
                        nominado_id
                    )
                    VALUES (?, ?, ?, ?)
                `).bind(
                    estado.modo,
                    voto.categoriaId,
                    voto.tipo,
                    voto.id
                )

            );
        }

        // Guardar todos los registros en un lote atómico.
        try {

            await env.DB.batch(operaciones);

        } catch (error) {

            const estadoActual =
                await consultarVotantesPremios(
                    env,
                    usuario
                );

            if (
                !estadoActual.abierta ||
                estadoActual.modo !== estado.modo
            ) {
                return responder({
                    mensaje:
                        "La votación se cerró o cambió de modalidad."
                }, 409);
            }

            const registroActual =
                estadoActual.votantes.find(
                    persona => persona.id === votante.id
                );

            if (registroActual?.yaVoto) {
                return responder({
                    mensaje:
                        "Esta persona ya completó su votación."
                }, 409);
            }

            throw error;
        }

        return responder({
            estado: "OK",
            mensaje: "Tus votos fueron registrados correctamente.",
            modo: estado.modo,
            cantidadVotos: respuestasValidadas.length
        }, 201);

    } catch (error) {

        console.error(
            "Error al registrar votación:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible registrar la votación."
        }, 500);
    }
}
// ==================================================
// API - RESULTADOS ADMINISTRATIVOS DE GLOBOS DE ORO
// ==================================================

export async function manejarPremiosResultadosAdmin(
    request,
    env,
    { usuarioDeSesion, ORIGENES_PERMITIDOS }
) {

    if (request.method !== "GET") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    const origen = request.headers.get("Origin");

    if (!ORIGENES_PERMITIDOS.includes(origen)) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        // Validar sesión y rol administrativo.
        const usuario = await usuarioDeSesion(request, env);

        if (!usuario) {
            return responder({
                mensaje: "Debes iniciar sesión."
            }, 401);
        }

        if (usuario.rol !== "ADMINISTRADOR") {
            return responder({
                mensaje: "Acceso exclusivo para administradores."
            }, 403);
        }

        // Determinar la modalidad que se desea consultar.
        const url = new URL(request.url);

        const modalidad =
            url.searchParams.get("modalidad") || "OFICIAL";

        if (!["PRUEBA", "OFICIAL"].includes(modalidad)) {
            return responder({
                mensaje: "Modalidad no válida."
            }, 400);
        }

        // Consultar configuración, participación y resultados.
        const [
            configuraciones,
            personas,
            resultados,
            registros
        ] = await env.DB.batch([

            // CONFIGURACIÓN
            env.DB.prepare(`
                SELECT
                    modo,
                    prueba_abierta,
                    oficial_abierta
                FROM premios_configuracion
                WHERE id = 1
            `),

            // PARTICIPANTES Y ACOMPAÑANTES
            env.DB.prepare(`

                WITH inscripciones AS (

                    SELECT
                        p.id,
                        p.nombre_completo,
                        p.fecha_nacimiento,
                        p.beneficio_lider

                    FROM participantes p

                    INNER JOIN usuarios u
                        ON u.id = p.usuario_id

                    WHERE p.cancelada = 0
                        AND u.activo = 1
                        AND LOWER(TRIM(u.correo)) <> ?

                        AND EXISTS (
                            SELECT 1
                            FROM pagos pg
                            WHERE pg.participante_id = p.id
                                AND pg.estado = 'APROBADO'
                        )
                ),

                personas AS (

                    SELECT
                        id,
                        nombre_completo,
                        fecha_nacimiento,
                        beneficio_lider,
                        'participante' AS tipo

                    FROM inscripciones

                    UNION ALL

                    SELECT
                        a.id,
                        a.nombre_completo,
                        a.fecha_nacimiento,
                        0 AS beneficio_lider,
                        'acompanante' AS tipo

                    FROM acompanantes a

                    INNER JOIN inscripciones i
                        ON i.id = a.participante_id
                )

                SELECT
                    personas.*,

                    CASE
                        WHEN pv.id IS NOT NULL THEN 1
                        ELSE 0
                    END AS ya_voto

                FROM personas

                LEFT JOIN premios_votantes pv
                    ON pv.votante_id = personas.id
                    AND pv.tipo_votante = personas.tipo
                    AND pv.modalidad = ?

                ORDER BY personas.nombre_completo COLLATE NOCASE

            `).bind(
                CORREO_EXCLUIDO,
                modalidad
            ),

            // RESULTADOS AGRUPADOS POR NOMINADO
            env.DB.prepare(`

                SELECT
                    v.categoria_id,
                    v.tipo_nominado,
                    v.nominado_id,

                    COALESCE(
                        p.nombre_completo,
                        a.nombre_completo,
                        'Nominado no disponible'
                    ) AS nombre_completo,

                    COUNT(*) AS cantidad_votos

                FROM premios_votos v

                LEFT JOIN participantes p
                    ON v.tipo_nominado = 'participante'
                    AND p.id = v.nominado_id

                LEFT JOIN acompanantes a
                    ON v.tipo_nominado = 'acompanante'
                    AND a.id = v.nominado_id

                WHERE v.modalidad = ?

                GROUP BY
                    v.categoria_id,
                    v.tipo_nominado,
                    v.nominado_id

                ORDER BY
                    v.categoria_id,
                    cantidad_votos DESC,
                    nombre_completo COLLATE NOCASE

            `).bind(modalidad),

            // TOTAL HISTÓRICO DE VOTACIONES
            env.DB.prepare(`
                SELECT COUNT(*) AS total
                FROM premios_votantes
                WHERE modalidad = ?
            `).bind(modalidad)

        ]);

        const configuracion =
            configuraciones.results?.[0];

        if (!configuracion) {
            throw new Error("Configuración no disponible.");
        }

        // Aplicar las mismas condiciones de elegibilidad
        // utilizadas durante la votación.
        const votantes = [];

        for (const persona of personas.results || []) {

            const id = Number(persona.id);

            const esLider =
                Number(persona.beneficio_lider) === 1;

            if (
                !/^\d{4}-\d{2}-\d{2}$/.test(
                    persona.fecha_nacimiento ?? ""
                ) ||
                persona.fecha_nacimiento >
                    FECHA_LIMITE_NACIMIENTO
            ) {
                continue;
            }

            if (
                esLider &&
                !LIDERES_VOTANTES.includes(id)
            ) {
                continue;
            }

            if (
                modalidad === "PRUEBA" &&
                (
                    persona.tipo !== "participante" ||
                    !VOTANTES_PRUEBA.includes(id)
                )
            ) {
                continue;
            }

            votantes.push({
                id: `${persona.tipo}-${id}`,
                nombreCompleto: persona.nombre_completo,
                tipo: persona.tipo,
                esLider,
                yaVoto: Number(persona.ya_voto) === 1
            });
        }

        // Calcular indicadores generales.
        const habilitados = votantes.length;

        const completados = votantes.filter(
            persona => persona.yaVoto
        ).length;

        const pendientes = habilitados - completados;

        const porcentaje = habilitados > 0
            ? Number(
                ((completados / habilitados) * 100).toFixed(2)
            )
            : 0;

        // Organizar resultados por categoría.
        const categorias = CATEGORIAS_PREMIOS.map(categoria => {

            const filas = (resultados.results || []).filter(
                fila => Number(fila.categoria_id) === categoria.id
            );

            const totalVotos = filas.reduce(
                (total, fila) =>
                    total + Number(fila.cantidad_votos),
                0
            );

            let posicion = 0;
            let votosAnteriores = null;

            const ranking = filas.map((fila, indice) => {

                const votos = Number(fila.cantidad_votos);

                if (votos !== votosAnteriores) {
                    posicion = indice + 1;
                }

                votosAnteriores = votos;

                return {
                    id: `${fila.tipo_nominado}-${fila.nominado_id}`,
                    nombreCompleto: fila.nombre_completo,
                    posicion,
                    votos,

                    porcentaje: totalVotos > 0
                        ? Number(
                            ((votos / totalVotos) * 100).toFixed(2)
                        )
                        : 0
                };
            });

            const empate =
                ranking.filter(persona => persona.posicion === 1)
                    .length > 1;

            return {
                id: categoria.id,
                nombre: categoria.nombre,
                totalVotos,
                empate,
                ranking
            };
        });

        // Entregar resultados sin vincular votos con votantes.
        return responder({

            estado: "OK",
            modalidad,
            configuracion,

            resumen: {
                habilitados,
                completados,
                pendientes,
                porcentaje,

                totalRegistrado:
                    Number(registros.results?.[0]?.total || 0),

                totalVotos: categorias.reduce(
                    (total, categoria) =>
                        total + categoria.totalVotos,
                    0
                )
            },

            categorias,
            votantes

        });

    } catch (error) {

        console.error(
            "Error al consultar resultados de premios:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible consultar los resultados."
        }, 500);
    }
}

// ==================================================
// API - CONTROL ADMINISTRATIVO DE LA VOTACIÓN
// ==================================================

export async function manejarPremiosConfiguracionAdmin(
    request,
    env,
    { usuarioDeSesion, ORIGENES_PERMITIDOS }
) {

    if (request.method !== "POST") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    const origen = request.headers.get("Origin");

    if (
        !ORIGENES_PERMITIDOS.includes(origen) ||
        request.headers.get("X-ICEC-Solicitud") !== "web"
    ) {
        return responder({
            mensaje: "Solicitud no autorizada."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        const usuario = await usuarioDeSesion(request, env);

        if (!usuario) {
            return responder({
                mensaje: "Debes iniciar sesión."
            }, 401);
        }

        if (usuario.rol !== "ADMINISTRADOR") {
            return responder({
                mensaje: "Acceso exclusivo para administradores."
            }, 403);
        }

        let datos;

        try {
            datos = await request.json();
        } catch {
            return responder({
                mensaje: "Solicitud inválida."
            }, 400);
        }

        const accion = datos?.accion;

        let operacion;

        if (accion === "ABRIR_OFICIAL") {

            // Cerrar las pruebas y habilitar la votación oficial.
            operacion = env.DB.prepare(`
                UPDATE premios_configuracion

                SET modo = 'OFICIAL',
                    prueba_abierta = 0,
                    oficial_abierta = 1,
                    fecha_actualizacion = CURRENT_TIMESTAMP

                WHERE id = 1
            `);

        } else if (accion === "CERRAR") {

            // Cerrar ambas modalidades sin eliminar votos.
            operacion = env.DB.prepare(`
                UPDATE premios_configuracion

                SET prueba_abierta = 0,
                    oficial_abierta = 0,
                    fecha_actualizacion = CURRENT_TIMESTAMP

                WHERE id = 1
            `);

        } else {

            return responder({
                mensaje: "Acción no válida."
            }, 400);

        }

        const resultado = await operacion.run();

        if (resultado.meta?.changes !== 1) {
            throw new Error(
                "No fue posible actualizar la configuración."
            );
        }

        return responder({
            estado: "OK",

            mensaje: accion === "ABRIR_OFICIAL"
                ? "La votación oficial está abierta."
                : "La votación ha sido cerrada."
        });

    } catch (error) {

        console.error(
            "Error al modificar configuración de premios:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible modificar la votación."
        }, 500);
    }
}
// ==================================================
// API - ESTADO PÚBLICO DE GLOBOS DE ORO
// ==================================================

export async function manejarPremiosEstadoPublico(
    request,
    env,
    { ORIGENES_PERMITIDOS }
) {

    if (request.method !== "GET") {
        return responder({
            mensaje: "Método no permitido."
        }, 405);
    }

    const origen = request.headers.get("Origin");

    if (!ORIGENES_PERMITIDOS.includes(origen)) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

    try {

        const configuracion = await env.DB.prepare(`
            SELECT
                modo,
                oficial_abierta
            FROM premios_configuracion
            WHERE id = 1
        `).first();

        const abierta = Boolean(
            configuracion &&
            configuracion.modo === "OFICIAL" &&
            Number(configuracion.oficial_abierta) === 1
        );

        return responder({
            estado: "OK",
            abierta
        });

    } catch (error) {

        console.error(
            "Error al consultar estado público de premios:",
            error?.message
        );

        return responder({
            mensaje: "No fue posible consultar la votación."
        }, 500);
    }
}