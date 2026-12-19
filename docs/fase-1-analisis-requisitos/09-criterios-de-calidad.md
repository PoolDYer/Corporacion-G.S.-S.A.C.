# 09 — Criterios de Calidad, Quality Gates y Definición de Hecho

Este documento establece los **criterios objetivos de calidad** que debe cumplir la Plataforma Multi-Socio de **Corporación G.S. S.A.C.** tanto en sus especificaciones (Fase 1 y SDD) como en el producto software entregado (Fase 3), tomando como referencia **ISO/IEC 25010** e **ISO/IEC/IEEE 29148**.

---

## 1. Criterios de calidad de los requisitos (ISO/IEC/IEEE 29148)

Antes de aprobar una especificación (`spec.md`) o pasar a diseño/código, cada requisito debe cumplir los 7 atributos obligatorios:

| Criterio | Qué exige | Cómo se verifica |
|---|---|---|
| **Correctitud** | Refleja fielmente las decisiones del cliente (privacidad total, 2 áreas, catálogo vacío, sin facturación). | Revisión contra [01-vision-y-alcance.md](./01-vision-y-alcance.md) y aprobación del cliente. |
| **No ambigüedad** | Tiene una única interpretación posible (ej. "≥ 4.5:1 WCAG AA" en lugar de "colores bonitos"). | Revisión en `/speckit.clarify` y eliminación de términos subjetivos. |
| **Completitud** | Cubre flujo principal, flujos alternos, excepciones, concurrencia y estado `SUSPENDIDO`. | Revisión de `Given/When/Then` en [05-historias-de-usuario.md](./05-historias-de-usuario.md) y [06-casos-de-uso.md](./06-casos-de-uso.md). |
| **Consistencia** | Ningún requisito contradice a otro ni a la Constitución SDD. | Ejecución de `/speckit.analyze` y validación cruzada en [08-glosario-y-matriz-trazabilidad.md](./08-glosario-y-matriz-trazabilidad.md). |
| **Verificabilidad** | Cada requisito tiene un método de prueba concreto (unitario, RLS, E2E o carga). | Todo `RF`, `RNF` y `RN` debe mapear al menos a un caso de prueba automatizable. |
| **Trazabilidad** | Vinculado hacia atrás (objetivo de negocio) y hacia adelante (módulo, Spec SDD, código, test). | Matriz de trazabilidad actualizada al 100 %. |
| **Factibilidad económica** | Implementable 100 % con software gratuito/open source en un VPS económico. | Auditoría de licencias y costos antes de aceptar nuevas dependencias. |

---

## 2. Matriz de Calidad del Producto (ISO/IEC 25010)

| Característica ISO 25010 | Criterio de calidad para Corporación G.S. | Métrica / Umbral obligatorio | Método de verificación |
|---|---|---|---|
| **Adecuación Funcional** | Exactitud contable en inventario, ventas, pérdidas, financiamiento, caja, Yape, cuenta corriente, presupuestos y PEN/USD. | **0 errores de redondeo** (`MoneyCents` en `bigint`); 100 % coincidencia con [07-reglas-de-negocio-y-formulas.md](./07-reglas-de-negocio-y-formulas.md). | Suite unitaria de dominio (`tsx --test`) con casos deterministas. |
| **Seguridad y Privacidad** | Aislamiento multi-tenant absoluto entre socios y frente al `PLATFORM_ADMIN`. | **0 filas filtradas** entre socios; **0 tablas financieras legibles** por `platform_admin_db`; **0 CVE críticos/altos** en dependencias. | Pruebas RLS contra PostgreSQL 17 real en CI + `npm audit --omit=dev`. |
| **Confiabilidad** | Operaciones atómicas, sin ventas duplicadas ni sobregiros de caja/stock por concurrencia; recuperación garantizada. | **0 stock negativo** y **0 sobregiros** bajo 10+ solicitudes simultáneas; Uptime ≥ **99.5 %**; **RPO ≤ 24 h**; **RTO ≤ 60 min**. | Pruebas de concurrencia transaccional + simulación de `pg_restore` + Uptime Kuma. |
| **Eficiencia de Desempeño** | Respuesta ágil para ~21 usuarios iniciales con holgura hasta 50+ socios en el mismo VPS. | **P95 ≤ 350 ms** (lectura/dashboards), **P95 ≤ 500 ms** (escritura), **0 bloqueos** de caja entre socios distintos. | Script de prueba de carga (`load-test`) contra despliegue real. |
| **Usabilidad, Accesibilidad y PWA** | Panel comprensible en español (Perú), instalable como **PWA por socio** (Android, iOS, escritorio) y personalizable sin romper legibilidad. | Contraste **WCAG AA ≥ 4.5:1** (texto) y **≥ 3.0:1** (botones); operable desde **360 px**; controles táctiles **≥ 44 px**; manifest dinámico + Service Worker válidos; **`Network-Only`** en APIs financieras; **0 flash** de marca ajena. | `WcagContrastPolicy` automatizada + validación PWA + pruebas E2E Playwright móvil/desktop. |
| **Mantenibilidad** | Código modular, desacoplado y preparado para crecer sin archivos monolíticos. | **0 violaciones** en `dependency-cruiser` (Monolito Modular + Clean Architecture); **0 errores** TypeScript estricto; cobertura dominio ≥ **90 %**. | `npm run arch:check`, `npm run typecheck`, reporte de cobertura en CI. |
| **Portabilidad** | Independencia de proveedores SaaS y migración sencilla entre VPS. | **100 %** desplegable con `docker compose up` en Linux estándar; **0** servicios pagos obligatorios aparte del VPS y dominio. | Prueba de levantamiento limpio en entorno Docker virgen. |

---

## 3. Pipeline de Quality Gates (Compuertas Go / No-Go)

Ninguna especificación, módulo ni versión pasa a la siguiente etapa si falla cualquiera de las **5 compuertas automáticas**:

```mermaid
flowchart LR
    G1["Gate 1: Spec SDD\nspec.md + plan.md\n+ /speckit.analyze"] --> G2["Gate 2: Estático y Arquitectura\ntypecheck + lint + arch:check\n+ npm audit"]
    G2 --> G3["Gate 3: Dominio y RLS\nFórmulas céntimos + concurrencia\n+ PostgreSQL 17 RLS real"]
    G3 --> G4["Gate 4: E2E y Marca Blanca\nPlaywright + WCAG AA\n+ PWA + Caddy ask"]
    G4 --> G5["Gate 5: Producción\nCarga 21+ usuarios\n+ Restore backup + Kuma"]
    G5 --> REL["Release Aprobado"]
```

### Detalle de bloqueo por compuerta

| Gate | Criterio de paso (`PASS`) | Acción ante fallo (`FAIL`) |
|---|---|---|
| **Gate 1 — Especificación** | `spec.md`, `plan.md`, `tasks.md` completos, sin ambigüedades pendientes y 100 % conformes a `.specify/memory/constitution.md`. | Se bloquea `/speckit.implement` hasta resolver en `/speckit.clarify`. |
| **Gate 2 — Estático y Fronteras** | `tsc --noEmit` = 0 errores; `dependency-cruiser` = 0 violaciones; `npm audit --omit=dev` = 0 críticas/altas. | CI rechaza el PR/merge automáticamente. |
| **Gate 3 — Lógica y Aislamiento** | 100 % de tests de dominio y 100 % de tests de aislamiento RLS (Socio A vs B, `platform_admin_db`, suspensión inmediata) en verde. | Bloqueo absoluto de despliegue; considerado defecto **Severidad Crítica (P0)**. |
| **Gate 4 — E2E, Marca y PWA** | Flujos críticos en Playwright pasan en desktop y móvil; contraste WCAG AA validado; **PWA instalable** (manifest dinámico por socio, íconos 180/192/512, Service Worker sin cachear `/api/*`, pantalla sin conexión); `/api/caddy/ask` rechaza dominios no verificados. | No se promueve la imagen Docker a producción. |
| **Gate 5 — Operación VPS** | Prueba de carga dentro de SLA (`P95 ≤ 500 ms`, 0 errores 5xx) y restauración verificada de backup en contenedor limpio. | No se autoriza el alta de los 7 socios en producción. |

---

## 4. Definition of Ready (DoR) y Definition of Done (DoD)

### 4.1 Definition of Ready (DoR) — Antes de implementar una Spec / Historia
Una historia o Spec está **lista para desarrollo** únicamente cuando:
- [ ] Tiene criterios de aceptación verificables (`Given / When / Then`) sin dudas abiertas.
- [ ] Se han identificado el módulo dueño, sus tablas/políticas RLS y los eventos de dominio afectados.
- [ ] Las reglas matemáticas y casos borde (moneda USD, stock 0, socio suspendido, concurrencia) están documentados.
- [ ] No depende de ningún recurso externo pago ni de datos de `TRIUNFO ENSIDER GROUP`.

### 4.2 Definition of Done (DoD) — Para considerar terminada una Spec / Historia
Una historia o Spec está **terminada** únicamente cuando:
- [ ] El código respeta las 4 capas de Clean Architecture y pasa `npm run arch:check` con 0 violaciones.
- [ ] Toda nueva tabla de negocio incluye `socio_id NOT NULL`, `FORCE ROW LEVEL SECURITY` y políticas para `app_user` (y cero `GRANT` para `platform_admin_db`).
- [ ] Existen pruebas unitarias de dominio y pruebas de integración/RLS en PostgreSQL real, todas en verde.
- [ ] La interfaz funciona en español, respeta variables CSS de marca blanca, cumple WCAG AA, es responsiva desde 360 px y mantiene la funcionalidad **PWA** (`standalone`, Service Worker seguro sin cachear datos financieros).
- [ ] Los commits son atómicos y claros, la documentación/Spec afectada está actualizada y el CI en GitHub está en verde.

---

## 5. Clasificación de defectos y criterios de salida de fase

### Severidad de defectos
| Nivel | Definición | Política de liberación |
|---|---|---|
| **P0 — Bloqueante** | Fuga de datos entre socios, acceso del Admin a finanzas, error de cálculo monetario, corrupción de stock o caída del sistema. | **0 permitidos.** Detiene cualquier pase a producción y exige corrección inmediata con prueba de regresión. |
| **P1 — Crítico** | Falla un flujo operativo principal (venta, entrada, entrega de caja, suspensión, dominio verificado) sin alternativa viable. | **0 permitidos** en release. |
| **P2 — Mayor** | Defecto funcional con alternativa temporal o fallo visual que dificulta lectura. | Máximo 2 documentados con fecha de corrección antes de salida general. |
| **P3 — Menor** | Ajustes cosméticos o mejoras de conveniencia sin impacto operativo. | Se registran en backlog de la siguiente iteración. |

### Criterios de salida por fase (Exit Criteria)
- **Salida de Fase 1 (Análisis):** todos los documentos `01` a `09` revisados, matriz de trazabilidad al 100 % y 0 ambigüedades bloqueantes.
- **Salida de Fase 2 (Diseño):** arquitectura modular, Clean Architecture, RLS, ERD, marca blanca, despliegue VPS, ADRs y diagramas Archify validados y publicados.
- **Salida de Fase 3 (MVP — Specs `000`–`005`):** Gates 1–4 aprobados, 0 defectos P0/P1, piloto exitoso con 2 socios operando su Negocio Común con marca propia.
- **Salida a Producción (Spec `008`):** Gates 1–5 aprobados, backup restaurado con éxito, monitoreo activo y alta operativa de los 7 socios iniciales.
