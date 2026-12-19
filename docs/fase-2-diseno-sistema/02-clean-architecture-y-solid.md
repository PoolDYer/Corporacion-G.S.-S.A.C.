# 02 — Clean Architecture y Principios SOLID

## 1. Clean Architecture y la Regla de Dependencia

Cada módulo del monolito implementa las **4 capas concéntricas de Clean Architecture**. La regla inviolable es que **las dependencias de código siempre apuntan hacia adentro** (hacia el Dominio); el núcleo de negocio desconoce por completo qué base de datos, framework web o formato de exportación existe afuera.

```mermaid
flowchart TB
    subgraph L4["Capa 4: Interface / Delivery (Next.js App Router, Zod, React, Caddy Endpoint)"]
        direction LR
        R["Route Handlers / Server Actions"]
        UI["Componentes React modulares"]
    end

    subgraph L3["Capa 3: Infrastructure (PostgreSQL RLS, BCRP API, DNS, Sharp, ExcelJS/PDF)"]
        direction LR
        PG["Repositorios pg + withSocio()"]
        EXT["Adaptadores externos"]
    end

    subgraph L2["Capa 2: Application (Casos de Uso, DTOs, Puertos de Salida)"]
        direction LR
        UC["Use Cases: 1 clase = 1 operación"]
        PORTS["Interfaces: IRepository, IUnitOfWork, IEventBus"]
    end

    subgraph L1["Capa 1: Domain (0 dependencias externas)"]
        direction LR
        ENT["Entidades y Agregados"]
        VO["Value Objects: MoneyCents, HexColor..."]
        DS["Servicios de Dominio: Fórmulas exactas"]
        EV["Eventos de Dominio"]
    end

    L4 --> L2
    L3 --> L2
    L2 --> L1
```

### Responsabilidades estrictas por capa

| Capa | Contiene | Prohibido en esta capa |
|---|---|---|
| **Domain** | Entidades, Agregados, Value Objects, Servicios de Dominio (cálculos financieros en céntimos), Eventos de Dominio, Tipos de Error de dominio. | `pg`, `next/*`, `react`, `zod`, `fetch`, `fs`, acceso a `process.env`, SQL. |
| **Application** | Casos de Uso (`Execute`), DTOs de entrada/salida, Interfaces (Puertos) de repositorios y servicios externos, coordinación transaccional vía `IUnitOfWork`. | Sentencias SQL directas, objetos `Request/Response` de Next.js, JSX. |
| **Infrastructure** | Implementaciones PostgreSQL (`withSocio`), clientes HTTP (BCRP, Google Sheets), `DnsCnameVerifier`, `SharpLogoProcessor`, `ExcelJsExporter`, `PgAdvisoryLockManager`. | Reglas de negocio o fórmulas financieras embebidas en SQL no reflejadas en dominio. |
| **Interface** | Esquemas Zod para validar HTTP, adaptación de `Result<T, E>` a códigos HTTP (200/201/400/403/409/422), componentes UI delgados por módulo. | Llamar directamente a `pg`, contener cálculos financieros en componentes React. |

---

## 2. Composition Root (Inyección de Dependencias explícita)

En lugar de contenedores DI mágicos con decoradores en tiempo de ejecución, usamos un **Composition Root tipado** (`src/composition/container.ts`) donde se ensamblan adaptadores e interfaces de forma explícita y verificable en compilación:

```typescript
// Ejemplo conceptual de src/composition/commerce-common.factory.ts
export function createRegisterSaleUseCase(ctx: SocioExecutionContext): RegisterSaleUseCase {
  const unitOfWork = new PostgresSocioUnitOfWork(appPool, ctx.socioId);
  const productRepo = new PgProductRepository();
  const saleRepo = new PgSaleRepository();
  const exchangeRateReader = new PgExchangeRateReader();
  const eventBus = getInProcessEventBus();

  return new RegisterSaleUseCase(
    unitOfWork,
    productRepo,
    saleRepo,
    exchangeRateReader,
    eventBus,
    limaClock,
  );
}
```

- En **pruebas unitarias**, se inyectan repositorios en memoria (`InMemorySaleRepository`) → ejecución en < 5 ms sin BD.
- En **pruebas de integración/RLS**, se inyectan adaptadores sobre PostgreSQL real en Docker verificando RLS, bloqueos y transacciones.

---

## 3. Principios SOLID aplicados concretamente

### S — Single Responsibility Principle (Responsabilidad Única)
Cada clase o módulo tiene **una única razón de cambio**:
- `CashFormulaService` (Dominio) solo calcula `total de caja`, `Caja neta` y `Disponible en caja`. Cambia únicamente si cambian las fórmulas contables.
- `PgSaleRepository` (Infraestructura) solo persiste y lee ventas en PostgreSQL. Cambia únicamente si cambia el esquema SQL.
- `RegisterSaleUseCase` (Aplicación) solo orquesta el flujo de registrar una venta.
- `RecordCashHandoffUseCase` es una clase distinta a `RecordCashOpeningUseCase`.

### O — Open / Closed Principle (Abierto a extensión, cerrado a modificación)
El sistema permite agregar nuevos comportamientos sin modificar lógica probada:

```typescript
// Puerto estable en budgets-analytics/application/ports/report-exporter.port.ts
export interface IReportExporter {
  readonly format: "xlsx" | "pdf" | "google-sheets";
  export(report: SocioReportModel, branding: SocioBrandingDto): Promise<ExportedArtifact>;
}

// Extensiones sin tocar GenerateReportUseCase:
// - ExcelJsReportExporter
// - PdfReactReportExporter
// - GoogleSheetsReportExporter
```

Lo mismo aplica para `IAreaEngine` (`CommercializerAreaEngine`, `GenericBusinessAreaEngine`, y en el futuro `RestaurantAreaEngine` o `ServicesAreaEngine`) y `IExchangeRateProvider` (`BcrpApiRateProvider`, `ManualOverrideRateProvider`).

### L — Liskov Substitution Principle (Sustitución de Liskov)
Todo subtipo/implementación respeta las precondiciones, postcondiciones e invariantes de su interfaz:
- Tanto `PgProductRepository` (PostgreSQL real) como `PgliteProductRepository` (pruebas locales) garantizan:
  - Bloqueo atómico de stock en `lockForUpdate()`.
  - Devolver exactamente `Result<Product, ProductNotFoundError>` sin lanzar excepciones inesperadas de driver hacia la capa de Aplicación.
- Cualquier `IReportExporter` neutraliza caracteres peligrosos (`=`, `+`, `-`, `@`) antes de emitir celdas, cumpliendo `RNF-009`.

### I — Interface Segregation Principle (Segregación de Interfaces)
Los clientes no dependen de métodos que no usan — esto es además un **control de seguridad estructural**:

```typescript
// Puerto exclusivo para platform-admin (NO expone ningún dato de negocio)
export interface ISocioLifecycleRepository {
  createSocio(input: ProvisionSocioRecord): Promise<SocioSummary>;
  updateStatus(socioId: TenantId, status: SocioStatus, reason: string): Promise<void>;
  findById(socioId: TenantId): Promise<SocioSummary | null>;
}

// Puertos segregados para módulos de negocio
export interface IStockReader {
  getCurrentStock(areaId: AreaId, productId: ProductId): Promise<StockQuantity>;
}
export interface IStockWriter {
  adjustStockOptimistic(cmd: OptimisticStockUpdate): Promise<Result<void, ConcurrencyConflictError>>;
}
```

Un caso de uso de reportes solo recibe puertos de lectura (`Reader`); `platform-admin` jamás recibe ningún puerto financiero.

### D — Dependency Inversion Principle (Inversión de Dependencias)
Las políticas de alto nivel (`domain/`, `application/`) definen las interfaces; los detalles de bajo nivel (`infrastructure/`) las implementan:

```mermaid
flowchart TD
    UC["SyncDailyExchangeRateUseCase (Application)"] -->|"depende de interfaz"| PORT["IExchangeRateProvider (Port)"]
    BCRP["BcrpHttpExchangeRateProvider (Infrastructure)"] -. "implementa" .-> PORT
    FAKE["StubExchangeRateProvider (Tests)"] -. "implementa" .-> PORT
```
