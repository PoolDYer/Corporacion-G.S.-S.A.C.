# Spec 006 — Motor Negocio Propio (Categorías, Ingresos/Gastos, Kárdex CPP) y Presupuestos 80/100 %

- **Sprint:** Sprint 6 (Fase 3 + Fase 4)
- **Módulos:** `generic-business`, `budgets-analytics`
- **Requisitos:** `RF-051` a `RF-059`, `RN-029`, `RN-030`
- **Historias:** `HU-029` a `HU-032`

## Criterios de aceptación
1. Cada socio elige una plantilla de categorías de rubro (copiada a su espacio, nunca compartida) o crea categorías propias.
2. Registro de ingresos y gastos en PEN/USD congelado + soporte de movimientos recurrentes mensuales.
3. Kárdex general con valoración por **costo promedio ponderado (`CPP`)** en céntimos enteros (`RN-029`), vinculando opcionalmente gasto/ingreso.
4. Presupuestos mensuales por categoría (`AAAA-MM`) en ambas áreas con alertas automáticas `WARNING_80` (≥ 80 %) y `EXCEEDED_100` (≥ 100 %).
