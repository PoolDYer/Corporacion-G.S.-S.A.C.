# 03 — Patrones Arquitectónicos y de Diseño

Se adoptan únicamente patrones que resuelven problemas concretos del dominio de Corporación G.S., evitando sobre-ingeniería innecesaria.

---

## 1. Catálogo de patrones aplicados

| Categoría | Patrón | Ubicación | Problema real que resuelve |
|---|---|---|---|
| **Dominio (DDD)** | **Value Object** | `shared-kernel/value-objects/` | Elimina bugs de decimales flotantes, monedas mezcladas, colores ilegibles o slugs inválidos. |
| **Dominio (DDD)** | **Aggregate Root** | `domain/entities/` | Protege invariantes de negocio (ej. `Sale` exige `total === cash + digital + debt`; `CreditReceipt` exige `abono <= saldo`). |
| **Persistencia** | **Repository + Unit of Work** | `application/ports/` + `infrastructure/pg/` | Garantiza transacciones atómicas ligadas obligatoriamente a `SET LOCAL app.socio_id` (RLS). |
| **Comportamiento** | **Strategy** | `areas-catalog`, `budgets-analytics`, `currency` | Intercambia motores de área, exportadores (Excel/PDF/Sheets) y fuentes de tipo de cambio sin condicionales gigantes. |
| **Creacional** | **Factory / Provisioner** | `platform-admin/application/` | Crea de forma consistente y atómica un socio completo (socio + marca + subdominio + 2 áreas + usuario dueño). |
| **Eventos** | **Domain Events + In-Process Event Bus** | `shared-kernel/events/` | Desacopla efectos secundarios: alertas de stock mínimo, alertas de presupuesto 80/100 %, revocación de sesiones al suspender y auditoría. |
| **Flujo HTTP** | **Chain of Responsibility (Guards)** | `interface/http/guards/` | Aplica el pipeline de seguridad en orden estricto en cada petición antes de tocar un caso de uso. |
| **Reglas** | **Specification / Policy** | `identity-access`, `branding-domains` | Encapsula reglas combinables: permisos por módulo (`ModulePermissionPolicy`) y contraste (`WcagContrastPolicy`). |
| **Errores** | **Result (`Ok / Err`)** | `shared-kernel/result.ts` | Hace explícitos los errores de negocio en el sistema de tipos sin usar excepciones como flujo de control. |
| **Integración** | **Anti-Corruption Layer (ACL)** | `currency/infrastructure/`, `budgets-analytics/infrastructure/` | Aísla nuestro dominio de cambios en la API externa del BCRP o Google Sheets API. |

---

## 2. Diseño detallado de los patrones clave

### 2.1 Value Objects (`shared-kernel`)

```typescript
export class MoneyCents {
  private constructor(
    public readonly cents: bigint,
    public readonly currency: "PEN" | "USD",
  ) {}

  static fromMajor(amount: number, currency: "PEN" | "USD"): Result<MoneyCents, InvalidMoneyError> {
    if (!Number.isFinite(amount)) return Err(new InvalidMoneyError("Monto no finito"));
    return Ok(new MoneyCents(BigInt(Math.round(amount * 100)), currency));
  }

  add(other: MoneyCents): MoneyCents {
    if (this.currency !== other.currency) throw new CurrencyMismatchError();
    return new MoneyCents(this.cents + other.cents, this.currency);
  }
}
```

Otros Value Objects clave:
- `InterestBps`: entero entre `0` y `10000` (por defecto `200` = `2 %`).
- `StockQuantity`: entero $\ge 0$ (`0..1_000_000`).
- `HexColor`: formato `#RRGGBB` normalizado + cálculo de luminancia relativa WCAG 2.1.
- `TenantSlug`: regex `^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$` con lista negra de subdominios reservados (`admin`, `api`, `www`, `app`, `mail`, `status`).
- `DomainHost`: normalización en minúsculas y validación RFC 1123 sin puerto ni esquema.

---

### 2.2 Unit of Work con Contexto RLS (`PostgresSocioUnitOfWork`)

Garantiza que **ninguna escritura o lectura de negocio** pueda ejecutarse sin abrir transacción y fijar el contexto del socio:

```mermaid
sequenceDiagram
    participant UC as Use Case
    participant UoW as PostgresSocioUnitOfWork
    participant PG as PostgreSQL (rol app_user)

    UC->>UoW: run(async (tx) => { ... })
    UoW->>PG: BEGIN
    UoW->>PG: SELECT set_config('app.socio_id', $socioId, true)
    alt Requiere lock de caja por área
        UoW->>PG: SELECT pg_advisory_xact_lock(hashtext($areaId))
    end
    UoW->>UC: Ejecuta repositorios sobre tx
    alt Ok
        UoW->>PG: COMMIT
    else Error / Rollback
        UoW->>PG: ROLLBACK
    end
```

---

### 2.3 Domain Events e In-Process Event Bus

```mermaid
flowchart LR
    UC1["RegisterSaleUseCase"] -->|"publica"| E1["SaleRegistered\nStockChanged"]
    UC2["RecordExpenseUseCase"] -->|"publica"| E2["ExpenseRecorded"]
    UC3["SuspendSocioUseCase"] -->|"publica"| E3["SocioSuspended"]

    E1 & E2 & E3 --> BUS["InProcessEventBus"]

    BUS --> H1["StockAlertHandler\n(areas-catalog)"]
    BUS --> H2["BudgetThresholdHandler\n(budgets-analytics)"]
    BUS --> H3["SessionRevocationHandler\n(identity-access)"]
    BUS --> H4["TenantCacheInvalidator\n(branding-domains)"]
    BUS --> H5["AuditLogHandler\n(shared audit)"]
```

- Los eventos críticos de consistencia (como revocación de sesiones en suspensión o auditoría transaccional) se ejecutan **dentro de la misma transacción** o como manejadores síncronos verificados; los eventos secundarios (como invalidación de caché o alertas) corren inmediatamente tras el `COMMIT`.

---

### 2.4 Chain of Responsibility (Pipeline de Guards HTTP)

Toda petición dirigida al panel de un socio atraviesa una cadena ordenada e ineludible:

```mermaid
flowchart LR
    REQ["HTTP Request"] --> G1["1. OriginGuard\nVerifica CSRF Origin/Host"]
    G1 --> G2["2. HostTenantResolver\nResuelve Host → Socio + Marca"]
    G2 --> G3["3. SocioStatusGuard\nRechaza si SUSPENDIDO"]
    G3 --> G4["4. SessionAuthGuard\nValida cookie HttpOnly + socio_id"]
    G4 --> G5["5. PasswordChangeGuard\nFuerza cambio si temporal"]
    G5 --> G6["6. ModulePolicyGuard\nValida rol y permisos del módulo"]
    G6 --> HANDLER["Use Case con SocioExecutionContext"]
```

Si cualquier guard falla, la cadena se corta de inmediato devolviendo una respuesta uniforme (`401`, `403`, `429` o vista de `Servicio Suspendido`).

---

### 2.5 Anti-Corruption Layer (ACL) para integraciones externas

- **`BcrpExchangeRateAcl`:** traduce las respuestas JSON de las series del BCRP (PD04637PD / PD04638PD), limpia textos `"n.d."`, aplica fallback al último día hábil y entrega nuestro Value Object `ExchangeRate` limpio al módulo `currency`.
- **`GoogleSheetsAcl`:** encapsula OAuth2, PKCE, cifrado `AES-256-GCM` del `refresh_token` por socio y formateo de celdas con protección contra inyección de fórmulas.
