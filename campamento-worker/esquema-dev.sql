CREATE TABLE acompanantes (     id INTEGER PRIMARY KEY AUTOINCREMENT,     participante_id INTEGER NOT NULL,     nombre_completo TEXT NOT NULL,     rut TEXT NOT NULL UNIQUE,     fecha_nacimiento TEXT NOT NULL,     genero TEXT NOT NULL         CHECK (genero IN ('MASCULINO', 'FEMENINO')),     telefono TEXT,     correo TEXT,     valor_acreditacion INTEGER NOT NULL DEFAULT 0,     fecha_inscripcion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,     FOREIGN KEY (participante_id)         REFERENCES participantes(id) );

CREATE TABLE asignaciones_habitaciones (     id INTEGER PRIMARY KEY AUTOINCREMENT,      habitacion_id INTEGER NOT NULL,      participante_id INTEGER,     acompanante_id INTEGER,      asignado_por INTEGER,      fecha_asignacion TEXT NOT NULL         DEFAULT CURRENT_TIMESTAMP,      FOREIGN KEY (habitacion_id)         REFERENCES habitaciones(id),      FOREIGN KEY (participante_id)         REFERENCES participantes(id),      FOREIGN KEY (acompanante_id)         REFERENCES acompanantes(id),      FOREIGN KEY (asignado_por)         REFERENCES usuarios(id),      CHECK (         (participante_id IS NOT NULL          AND acompanante_id IS NULL)         OR         (participante_id IS NULL          AND acompanante_id IS NOT NULL)     ) );

CREATE TABLE contactos_emergencia (     id INTEGER PRIMARY KEY AUTOINCREMENT,      participante_id INTEGER,     acompanante_id INTEGER,      nombre_completo TEXT NOT NULL,     parentesco TEXT NOT NULL,     telefono_principal TEXT NOT NULL,     telefono_alternativo TEXT,      FOREIGN KEY (participante_id)         REFERENCES participantes(id),      FOREIGN KEY (acompanante_id)         REFERENCES acompanantes(id),      CHECK (         (participante_id IS NOT NULL          AND acompanante_id IS NULL)         OR         (participante_id IS NULL          AND acompanante_id IS NOT NULL)     ) );

CREATE TABLE habitaciones (     id INTEGER PRIMARY KEY AUTOINCREMENT,      nombre TEXT NOT NULL UNIQUE,      genero TEXT NOT NULL         CHECK (genero IN ('MASCULINO', 'FEMENINO')),      capacidad INTEGER NOT NULL         CHECK (capacidad > 0),      activa INTEGER NOT NULL DEFAULT 1         CHECK (activa IN (0, 1)),      observaciones TEXT,      fecha_creacion TEXT NOT NULL         DEFAULT CURRENT_TIMESTAMP );

CREATE TABLE informacion_medica (     id INTEGER PRIMARY KEY AUTOINCREMENT,      participante_id INTEGER,     acompanante_id INTEGER,      tiene_alergias INTEGER NOT NULL DEFAULT 0         CHECK (tiene_alergias IN (0, 1)),     detalle_alergias TEXT,      tiene_enfermedad INTEGER NOT NULL DEFAULT 0         CHECK (tiene_enfermedad IN (0, 1)),     detalle_enfermedad TEXT,      toma_medicamentos INTEGER NOT NULL DEFAULT 0         CHECK (toma_medicamentos IN (0, 1)),     detalle_medicamentos TEXT,      restriccion_alimentaria INTEGER NOT NULL DEFAULT 0         CHECK (restriccion_alimentaria IN (0, 1)),     detalle_alimentacion TEXT,      FOREIGN KEY (participante_id)         REFERENCES participantes(id),      FOREIGN KEY (acompanante_id)         REFERENCES acompanantes(id),      CHECK (         (participante_id IS NOT NULL          AND acompanante_id IS NULL)         OR         (participante_id IS NULL          AND acompanante_id IS NOT NULL)     ) );

CREATE TABLE intentos_clave_lider (usuario_id INTEGER PRIMARY KEY, intentos INTEGER NOT NULL DEFAULT 0, inicio_ventana INTEGER NOT NULL, bloqueado_hasta INTEGER NOT NULL DEFAULT 0, FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE);

CREATE TABLE login_intentos (clave TEXT PRIMARY KEY NOT NULL, intentos INTEGER NOT NULL DEFAULT 0, vence INTEGER NOT NULL);

CREATE TABLE pagos (     id INTEGER PRIMARY KEY AUTOINCREMENT,      participante_id INTEGER NOT NULL,      monto_total INTEGER NOT NULL         CHECK (monto_total >= 0),      monto_pagado INTEGER NOT NULL DEFAULT 0         CHECK (monto_pagado >= 0),      titular_transferencia TEXT,     fecha_transferencia TEXT,     comprobante_key TEXT,      estado TEXT NOT NULL DEFAULT 'PENDIENTE'         CHECK (estado IN (             'PENDIENTE',             'EN_REVISION',             'APROBADO',             'RECHAZADO'         )),      revisado_por INTEGER,     fecha_revision TEXT,     observaciones TEXT,      fecha_registro TEXT NOT NULL         DEFAULT CURRENT_TIMESTAMP, metodo_pago TEXT CHECK (metodo_pago IN ('TRANSFERENCIA', 'EFECTIVO')), comprobante_efectivo_key TEXT,      FOREIGN KEY (participante_id)         REFERENCES participantes(id),      FOREIGN KEY (revisado_por)         REFERENCES usuarios(id) );

CREATE TABLE participantes (     id INTEGER PRIMARY KEY AUTOINCREMENT,     usuario_id INTEGER NOT NULL UNIQUE,     nombre_completo TEXT NOT NULL,     rut TEXT NOT NULL UNIQUE,     fecha_nacimiento TEXT NOT NULL,     genero TEXT NOT NULL         CHECK (genero IN ('MASCULINO', 'FEMENINO')),     telefono TEXT NOT NULL,     valor_acreditacion INTEGER NOT NULL DEFAULT 0,     fecha_inscripcion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, alias TEXT, cancelada INTEGER NOT NULL DEFAULT 0 CHECK (cancelada IN (0, 1)), fecha_cancelacion TEXT, estado_devolucion TEXT NOT NULL DEFAULT 'NO_CORRESPONDE' CHECK (estado_devolucion IN ('NO_CORRESPONDE', 'PENDIENTE', 'DEVUELTO')), motivo_cancelacion TEXT, beneficio_lider INTEGER NOT NULL DEFAULT 0 CHECK (beneficio_lider IN (0, 1)),     FOREIGN KEY (usuario_id) REFERENCES usuarios(id) );

CREATE TABLE recuperaciones_contrasena (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, token_hash TEXT NOT NULL UNIQUE, expira_en INTEGER NOT NULL, utilizado_en INTEGER, creado_en INTEGER NOT NULL DEFAULT (unixepoch()), FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE);

CREATE TABLE usuarios (     id INTEGER PRIMARY KEY AUTOINCREMENT,     correo TEXT NOT NULL UNIQUE,     contrasena_hash TEXT NOT NULL,     rol TEXT NOT NULL DEFAULT 'PARTICIPANTE'         CHECK (rol IN ('PARTICIPANTE', 'ADMINISTRADOR')),     genero TEXT NOT NULL         CHECK (genero IN ('MASCULINO', 'FEMENINO')),     activo INTEGER NOT NULL DEFAULT 1         CHECK (activo IN (0, 1)),     fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP );

CREATE UNIQUE INDEX idx_medica_participante ON informacion_medica(participante_id);

CREATE UNIQUE INDEX idx_medica_acompanante ON informacion_medica(acompanante_id);

CREATE UNIQUE INDEX idx_contacto_participante ON contactos_emergencia(participante_id);

CREATE UNIQUE INDEX idx_contacto_acompanante ON contactos_emergencia(acompanante_id);

CREATE UNIQUE INDEX idx_asignacion_participante ON asignaciones_habitaciones(participante_id);

CREATE UNIQUE INDEX idx_asignacion_acompanante ON asignaciones_habitaciones(acompanante_id);

CREATE INDEX idx_login_intentos_vence ON login_intentos (vence);

CREATE TABLE reservas_especiales (
    id INTEGER PRIMARY KEY,
    habitacion_id INTEGER NOT NULL REFERENCES habitaciones(id),
    nombre_completo TEXT NOT NULL
);