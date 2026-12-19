# Spec 007 — Consolidado Individual y Exportadores con Marca Blanca (Strategy)

- **Sprint:** Sprint 6 (Fase 3 + Fase 4)
- **Módulo:** `budgets-analytics`
- **Requisitos:** `RF-060` a `RF-064`, `RNF-008`, `RNF-009`
- **Historias:** `HU-033`, `HU-034`, `HU-035` · **Caso de uso:** `CU-10`

## Criterios de aceptación
1. Consolidado individual suma `Ganancia_Comun + Ganancia_Propio` exclusivamente para el `socio_id` autenticado (en PEN o USD).
2. Exportadores Strategy (`IReportExporter`) generan Excel/CSV (neutralizando `=`, `+`, `-`, `@` contra Formula Injection) y PDF/HTML con logo, nombre y color primario del socio.
3. Cifrado `AES-256-GCM` individual para `refresh_token` de Google Sheets por socio (`google_conexion`).
