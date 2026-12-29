
/*
 * ICEC JUVENIL 2027
 * Exportación administrativa
 * Datos recuperados desde Cloudflare D1
 */

function responder(datos, estado = 200) {
    return Response.json(datos, {
        status: estado,
        headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

export async function manejarExportacion(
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

    if (!origen ||
        !ORIGENES_PERMITIDOS.includes(origen)) {
        return responder({
            mensaje: "Origen no autorizado."
        }, 403);
    }

    const usuario = await usuarioDeSesion(request, env);

    if (!usuario || usuario.rol !== "ADMINISTRADOR") {
        return responder({
            mensaje: "Acceso exclusivo para administradores."
        }, 403);
    }

    if (!env.DB) {
        return responder({
            mensaje: "Base de datos no disponible."
        }, 503);
    }

   try {
    // Consultar asignaciones normales y reservas especiales.
    const habitacionSQL = (alias) => `
        COALESCE(
            h.nombre,
            (
                SELECT GROUP_CONCAT(DISTINCT he.nombre)
                FROM reservas_especiales re
                INNER JOIN habitaciones he
                    ON he.id = re.habitacion_id
                WHERE he.activa = 1
                    AND LOWER(TRIM(re.nombre_completo)) =
                        LOWER(TRIM(${alias}.nombre_completo))
            ),
            'Sin asignar'
        )
    `;

    const resultado = await env.DB.prepare(`
        SELECT
            p.id AS inscripcion_id,
            CASE
                WHEN p.beneficio_lider = 1 THEN 'LÍDER'
                ELSE 'PARTICIPANTE'
            END AS tipo,
            p.nombre_completo AS nombre,
            p.telefono,
            u.correo,
            ${habitacionSQL("p")} AS habitacion,

            pg.estado AS estado_pago,
            pg.metodo_pago AS metodo_pago,
            pg.monto_total,

            CASE
                WHEN p.cancelada = 1 THEN 'CANCELADA'
                ELSE 'ACTIVA'
            END AS estado_inscripcion,

            p.fecha_cancelacion,
            p.motivo_cancelacion,
            p.estado_devolucion

        FROM participantes p

        INNER JOIN usuarios u
            ON u.id = p.usuario_id

        LEFT JOIN pagos pg
            ON pg.participante_id = p.id

        LEFT JOIN asignaciones_habitaciones ah
            ON ah.participante_id = p.id

        LEFT JOIN habitaciones h
            ON h.id = ah.habitacion_id
            AND h.activa = 1

        WHERE LOWER(TRIM(u.correo)) <> 'brantemarcoantonio@gmail.com'

        UNION ALL

        SELECT
            a.participante_id AS inscripcion_id,
            'Acompañante de: ' || p.nombre_completo AS tipo,
            a.nombre_completo AS nombre,
            a.telefono,
            a.correo,
            ${habitacionSQL("a")} AS habitacion,

            pg.estado AS estado_pago,
            pg.metodo_pago AS metodo_pago,
            NULL AS monto_total,

            CASE
                WHEN p.cancelada = 1 THEN 'CANCELADA'
                ELSE 'ACTIVA'
            END AS estado_inscripcion,

            p.fecha_cancelacion,
            p.motivo_cancelacion,
            p.estado_devolucion

        FROM acompanantes a

        INNER JOIN participantes p
            ON p.id = a.participante_id

        INNER JOIN usuarios u
            ON u.id = p.usuario_id

        LEFT JOIN pagos pg
            ON pg.participante_id = a.participante_id

        LEFT JOIN asignaciones_habitaciones ah
            ON ah.acompanante_id = a.id

        LEFT JOIN habitaciones h
            ON h.id = ah.habitacion_id
            AND h.activa = 1

        WHERE LOWER(TRIM(u.correo)) <> 'brantemarcoantonio@gmail.com'

        ORDER BY inscripcion_id, tipo DESC
    `).all();


    // ==========================================
    // INFORMACIÓN DE SALUD
    // ==========================================

    const resultadoSalud = await env.DB.prepare(`
        SELECT
            CASE
                WHEN p.beneficio_lider = 1 THEN 'LÍDER'
                ELSE 'PARTICIPANTE'
            END AS tipo,

            p.nombre_completo AS nombre,
            p.nombre_completo AS responsable,
            ${habitacionSQL("p")} AS habitacion,

            im.tiene_alergias,
            im.detalle_alergias,
            im.tiene_enfermedad,
            im.detalle_enfermedad,
            im.toma_medicamentos,
            im.detalle_medicamentos,
            im.restriccion_alimentaria,
            im.detalle_alimentacion

        FROM participantes p

        INNER JOIN usuarios u
            ON u.id = p.usuario_id

        LEFT JOIN informacion_medica im
            ON im.participante_id = p.id

        LEFT JOIN asignaciones_habitaciones ah
            ON ah.participante_id = p.id

        LEFT JOIN habitaciones h
            ON h.id = ah.habitacion_id
            AND h.activa = 1

        WHERE LOWER(TRIM(u.correo)) <> 'brantemarcoantonio@gmail.com'

        UNION ALL

        SELECT
            'ACOMPAÑANTE' AS tipo,
            a.nombre_completo AS nombre,
            p.nombre_completo AS responsable,
            ${habitacionSQL("a")} AS habitacion,

            im.tiene_alergias,
            im.detalle_alergias,
            im.tiene_enfermedad,
            im.detalle_enfermedad,
            im.toma_medicamentos,
            im.detalle_medicamentos,
            im.restriccion_alimentaria,
            im.detalle_alimentacion

        FROM acompanantes a

        INNER JOIN participantes p
            ON p.id = a.participante_id

        INNER JOIN usuarios u
            ON u.id = p.usuario_id

        LEFT JOIN informacion_medica im
            ON im.acompanante_id = a.id

        LEFT JOIN asignaciones_habitaciones ah
            ON ah.acompanante_id = a.id

        LEFT JOIN habitaciones h
            ON h.id = ah.habitacion_id
            AND h.activa = 1

        WHERE LOWER(TRIM(u.correo)) <> 'brantemarcoantonio@gmail.com'

        ORDER BY responsable, tipo, nombre
    `).all();


    return responder({
        estado: "OK",
        fechaExportacion: new Date().toISOString(),
        registros: resultado.results || [],
        salud: resultadoSalud.results || []
    });

} catch (error) {
        console.error(
            "Error de exportación:",
            error?.message
        );

        return responder({
            mensaje: "No se pudieron recuperar los registros."
        }, 500);
    }
}
