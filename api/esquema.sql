-- Espacio de Experiencias · Divergency IA
-- Respuestas por voz de los visitantes (sin datos personales).
-- La API ejecuta este archivo al arrancar: es seguro correrlo varias veces.

CREATE TABLE IF NOT EXISTS respuestas (
  id             BIGSERIAL PRIMARY KEY,
  id_cliente     UUID UNIQUE,                      -- lo genera el celular: evita duplicados si se reintenta el envío
  recibido_en    TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_en  TIMESTAMPTZ,                      -- hora del celular al terminar
  robot          TEXT NOT NULL,
  pregunta_1     TEXT,
  respuesta_1    TEXT,
  pregunta_2     TEXT,
  respuesta_2    TEXT,
  pregunta_3     TEXT,
  respuesta_3    TEXT,
  compraria      TEXT CHECK (compraria IN ('Sí', 'No', 'Depende', '')),
  origen         TEXT CHECK (origen IN ('voz', 'texto'))
);

CREATE INDEX IF NOT EXISTS respuestas_robot_idx ON respuestas (robot);
CREATE INDEX IF NOT EXISTS respuestas_recibido_idx ON respuestas (recibido_en);

-- Resumen rápido: SELECT * FROM resumen_por_robot;
CREATE OR REPLACE VIEW resumen_por_robot AS
SELECT
  robot,
  count(*)                                          AS respuestas,
  count(*) FILTER (WHERE compraria = 'Sí')          AS compraria_si,
  count(*) FILTER (WHERE compraria = 'No')          AS compraria_no,
  count(*) FILTER (WHERE compraria = 'Depende')     AS compraria_depende,
  count(*) FILTER (WHERE origen = 'voz')            AS por_voz,
  min(recibido_en)                                  AS primera,
  max(recibido_en)                                  AS ultima
FROM respuestas
GROUP BY robot;
