# Spec 000 — Bootstrap del Proyecto, Constitución SDD, Monolito Modular y Shared Kernel

- **Sprint:** Sprint 1 (Fase 3 + Fase 4)
- **Módulos afectados:** `shared-kernel`, esqueleto de los 8 módulos, infraestructura base Docker/CI
- **Requisitos cubiertos:** `RNF-023`, `RNF-024`, `RNF-025`, `RNF-026`, `RNF-027`, `RNF-028`
- **Métricas objetivo:** `MQ-04`, `MQ-06`, `MQ-08`, `MQ-13`, `MQ-15`, `MQ-18`

---

## 1. Objetivo

Establecer la base técnica limpia y verificable sobre la cual se construirán todos los Sprints posteriores, garantizando desde el día 1:
1. Flujo **SDD con GitHub Spec Kit** activo y Constitución ratificada.
2. Aplicación **Next.js 16 + TypeScript estricto** lista para compilar y servir.
3. Estructura física del **Monolito Modular (8 módulos + `shared-kernel` + `composition`)** con fronteras protegidas automáticamente por **`dependency-cruiser` (`npm run arch:check`)**.
4. Implementación completa y probada del **`src/shared-kernel/`** (Value Objects, `Result<T, E>`, `DomainError`, `InProcessEventBus`, `LimaClock`, puertos `IUnitOfWork` y `TenantContext`).
5. Infraestructura local reproducible (**Docker Compose con PostgreSQL 17**) y pipeline **GitHub Actions CI**.

---

## 2. Criterios de aceptación (Given / When / Then)

1. **Fronteras del Monolito Modular (`MQ-15`):**
   - **Dado** el proyecto configurado con `.dependency-cruiser.cjs`, **cuando** ejecuto `npm run arch:check`, **entonces** termina con código `0` y `0` violaciones; si un archivo en `domain/` importa `pg`/`next` o un módulo importa internos de otro módulo, `arch:check` falla con error explícito.
2. **Value Objects del Shared Kernel (`MQ-06`, `MQ-13`):**
   - **Dado** `MoneyCents`, **cuando** convierto montos en soles/dólares, sumo, resto, multiplico por cantidad o aplico `InterestBps` (`200 bps = 2 %`), **entonces** todas las operaciones se ejecutan en `bigint` con precisión exacta de céntimos y rechazan mezcla de monedas o montos inválidos.
   - **Dado** `HexColor`, **cuando** calculo la relación de contraste WCAG 2.1 entre color de fondo y color de texto, **entonces** identifica con exactitud cumplimiento AA (`≥ 4.5:1` texto, `≥ 3.0:1` UI).
   - **Dado** `TenantSlug` y `DomainHost`, **cuando** valido entradas con subdominios reservados (`admin`, `api`, `www`) o caracteres inválidos, **entonces** retorna `Err(ValidationError)`.
3. **Eventos y Reloj `America/Lima`:**
   - **Dado** `InProcessEventBus`, **cuando** publico un `DomainEvent`, **entonces** se invocan los suscriptores registrados en orden determinista.
   - **Dado** `LimaClock`, **cuando** calculo el inicio y fin de semana de cualquier fecha, **entonces** la semana corre exactamente de **lunes a domingo** en zona horaria `America/Lima`.
4. **Build y CI (`MQ-04`, `MQ-08`):**
   - **Dado** el repositorio inicializado, **cuando** ejecuto `npm run typecheck`, `npm run arch:check`, `npm test` y `npm run build`, **entonces** todos pasan con código `0` y cobertura del `shared-kernel` ≥ 90 %.
