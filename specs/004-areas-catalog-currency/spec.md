# Spec 004 — Áreas Independientes, Catálogo Vacío, Stock, Alertas y Multi-Moneda PEN/USD (BCRP)

- **Sprint:** Sprint 4 (Fase 3 + Fase 4)
- **Módulos:** `areas-catalog`, `currency`
- **Requisitos:** `RF-026` a `RF-037`, `RNF-011`, `RNF-019`, `RNF-028`
- **Historias:** `HU-013` a `HU-020` · **Caso de uso:** `CU-09`
- **Métricas:** `MQ-01`, `MQ-06`, `MQ-08`, `MQ-15`

## Criterios de aceptación
1. Cada socio ve sus 2 áreas (`COMUN`, `PROPIO`) y puede renombrarlas y editar `proveedor_defecto` e `interes_credito_bps` de su área `COMUN` sin afectar a ningún otro socio.
2. Catálogo inicia **vacío** en ambas áreas; CRUD de productos calcula `CAPITAL`, `INVERSION` y `GANANCIA proyectada` (parcial si falta costo); editar precios nunca altera stock ni históricos.
3. Ajuste manual de stock exige motivo obligatorio, valida concurrencia optimista (`expectedStock` → HTTP `409` si cambió) y registra trazabilidad en `stock_ajuste`.
4. Alertas de stock mínimo se crean automáticamente cuando `stock <= stock_minimo` y se resuelven al superar el umbral.
5. `currency` sincroniza tipo de cambio oficial del BCRP (con fallback al último día hábil) y congela `moneda_original`, `monto_original`, `tipo_cambio` y `monto_pen` en céntimos enteros.
