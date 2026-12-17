-- ==================================================
-- PREMIOS GLOBOS DE ORO - CAMPAMENTO ICEC 2027
-- ==================================================

PRAGMA foreign_keys = ON;

-- 1. Configuración general de la votación.

CREATE TABLE IF NOT EXISTS premios_configuracion (
    id INTEGER PRIMARY KEY CHECK (id = 1),

    modo TEXT NOT NULL DEFAULT 'PRUEBA'
        CHECK (modo IN ('PRUEBA', 'OFICIAL')),

    prueba_abierta INTEGER NOT NULL DEFAULT 1
        CHECK (prueba_abierta IN (0, 1)),

    oficial_abierta INTEGER NOT NULL DEFAULT 0
        CHECK (oficial_abierta IN (0, 1)),

    fecha_actualizacion TEXT NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO premios_configuracion (
    id,
    modo,
    prueba_abierta,
    oficial_abierta
)
VALUES (1, 'PRUEBA', 1, 0);


-- 2. Registro de personas que completaron su votación.

CREATE TABLE IF NOT EXISTS premios_votantes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    modalidad TEXT NOT NULL
        CHECK (modalidad IN ('PRUEBA', 'OFICIAL')),

    tipo_votante TEXT NOT NULL
        CHECK (tipo_votante IN (
            'participante',
            'acompanante'
        )),

    votante_id INTEGER NOT NULL
        CHECK (votante_id > 0),

    fecha_votacion TEXT NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (
        modalidad,
        tipo_votante,
        votante_id
    )
);


-- 3. Respuestas por categoría.
-- No se almacena la identidad del votante en esta tabla.

CREATE TABLE IF NOT EXISTS premios_votos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    modalidad TEXT NOT NULL
        CHECK (modalidad IN ('PRUEBA', 'OFICIAL')),

    categoria_id INTEGER NOT NULL
        CHECK (categoria_id BETWEEN 1 AND 10),

    tipo_nominado TEXT NOT NULL
        CHECK (tipo_nominado IN (
            'participante',
            'acompanante'
        )),

    nominado_id INTEGER NOT NULL
        CHECK (nominado_id > 0)
);


-- 4. Índice para consultar resultados rápidamente.

CREATE INDEX IF NOT EXISTS idx_premios_resultados
ON premios_votos (
    modalidad,
    categoria_id,
    tipo_nominado,
    nominado_id
);