# Plan Técnico — Spec 007 (`budgets-analytics`: Consolidado y Reportes)
- `ConsolidatedDashboardUseCase`: agrega resultados del Negocio Común y Negocio Propio de un solo `socio_id` con conversión de visualización `PEN/USD`.
- Strategy `IReportExporter`: `SpreadsheetReportExporter` (CSV/Excel con neutralización Formula Injection) + `BrandedPdfReportExporter` (HTML imprimible/PDF con logo y paleta del socio).
- `AesGcmTokenCipher` (`AES-256-GCM`) para `google_conexion` individual por socio.
- Endpoints `/api/generic/*`, `/api/budgets`, `/api/consolidated`, `/api/reports/export` + UI `/dashboard`.
