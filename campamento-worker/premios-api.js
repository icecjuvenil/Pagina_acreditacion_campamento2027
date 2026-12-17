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
    27  // Natalia Avello Arancibia
];

// Líderes autorizados para votar.
const LIDERES_VOTANTES = [
    ...LIDERES_NOMINADOS,
    22, // Carlos Moises Miranda Arriagada
    35  // Yanina Stephanie Salinas Andreus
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