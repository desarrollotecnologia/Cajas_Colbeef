-- Empaque por documento SIMED: activo + cantidad de cajas, canastillas y bultos.
ALTER TABLE documento
  ADD COLUMN cajas_activo TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN cajas_cantidad INT NULL,
  ADD COLUMN canastillas_activo TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN canastillas_cantidad INT NULL,
  ADD COLUMN bultos_activo TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN bultos_cantidad INT NULL;
