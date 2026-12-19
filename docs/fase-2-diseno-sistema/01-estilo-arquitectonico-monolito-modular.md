# 01 — Estilo Arquitectónico: Monolito Modular

## 1. Elección del estilo arquitectónico

Se selecciona un **Monolito Modular orientado al Dominio (Modular Monolith + DDD)** desplegado como una única aplicación y respaldado por una única instancia de PostgreSQL 17 con Row Level Security.

### ¿Por qué Monolito Modular y no Microservicios ni Monolito Clásico?

| Criterio | Monolito Clásico (acoplado) | Microservicios | **Monolito Modular (Elegido)** |
|---|---|---|---|
| Costo de infraestructura (VPS ~US$ 9/mes) | Bajo | Alto (múltiples runtimes, broker, service mesh) | **Bajo** (un solo contenedor App + Postgres) |
| Transacciones ACID (venta + stock + auditoría) | Simples | Complejas (Sagas, consistencia eventual) | **Simples y atómicas** en PostgreSQL |
| Mantenibilidad al crecer módulos y equipo | Se degrada rápido (archivos gigantes) | Alta complejidad operativa | **Alta**: módulos desacoplados con fronteras verificadas |
| Velocidad de entrega (1–2 desarrolladores) | Rápida al inicio, lenta después | Muy lenta al inicio | **Rápida y sostenible** |
| Ruta de escalado futuro | Difícil de dividir | Nativo | **Natural**: cualquier módulo puede extraerse a servicio independiente porque ya conversa por `public-api` y eventos |

---

## 2. Mapa de Contextos Delimitados (Bounded Contexts)

El sistema se particiona en **8 módulos de negocio** más un **`shared-kernel`** mínimo y puro:

```mermaid
flowchart TB
    subgraph PRESENTATION["src/app - Next.js App Router: enrutamiento delgado"]
        PA_UI["Consola Plataforma"]
        SO_UI["Panel del Socio - Marca Blanca"]
        API_R["Route Handlers & Server Actions"]
    end

    subgraph COMP["src/composition - Composition Root: DI explícita"]
        WIRE["Cableado de Puertos, Repositorios y EventBus"]
    end

    subgraph MODULES["src/modules - Monolito Modular"]
        M1["1. platform-admin\nCiclo de vida de socios"]
        M2["2. identity-access\nAuth, sesiones, permisos"]
        M3["3. branding-domains\nTemas CSS, PWA, CNAME, Caddy"]
        M4["4. areas-catalog\n2 áreas, parámetros, productos, stock"]
        M5["5. commerce-common\nVentas, entradas, financiamiento, caja, banco"]
        M6["6. generic-business\nNegocio propio, categorías, kárdex"]
        M7["7. budgets-analytics\nPresupuestos, consolidado, reportes"]
        M8["8. currency\nBCRP, PEN/USD congelado"]
    end

    SK["src/shared-kernel\nMoneyCents, TenantId, AreaId, Result, EventBus, UnitOfWork, Clock"]

    PRESENTATION --> COMP
    COMP --> MODULES
    M1 & M2 & M3 & M4 & M5 & M6 & M7 & M8 --> SK
```

---

## 3. Contrato de interacción entre módulos

### 3.1 Matriz de dependencias permitidas (`public-api.ts`)

| Módulo consumidor | Módulos que puede consultar vía `public-api.ts` | Comunicación asíncrona (Eventos) |
|---|---|---|
| `platform-admin` | `branding-domains` (crear marca/subdominio), `areas-catalog` (crear 2 áreas), `identity-access` (crear dueño / revocar sesiones) | Publica `SocioCreated`, `SocioSuspended`, `SocioReactivated` |
| `identity-access` | `platform-admin` (consultar estado `ACTIVO/SUSPENDIDO`) | Escucha `SocioSuspended` (revoca sesiones) |
| `branding-domains` | `platform-admin` (verificar estado del socio para Caddy `ask`) | Escucha `SocioSuspended` (invalida caché de host) |
| `areas-catalog` | `currency` (conversión opcional para vistas) | Publica `StockChanged`, `StockDroppedBelowMin` |
| `commerce-common` | `areas-catalog` (leer/bloquear producto y parámetros del área), `currency` (congelar tipo de cambio) | Publica `SaleRegistered`, `ReceiptRegistered`, `ExpenseRecorded`, `CashHandoffRecorded` |
| `generic-business` | `areas-catalog` (validar pertenencia de área), `currency` (congelar tipo de cambio) | Publica `ExpenseRecorded`, `GenericIncomeRecorded`, `KardexMoved` |
| `budgets-analytics` | `areas-catalog`, `commerce-common`, `generic-business`, `branding-domains`, `currency` (solo puertos de lectura) | Escucha `ExpenseRecorded` → evalúa umbrales 80 % y 100 % |
| `currency` | Ninguno (módulo hoja) | Publica `ExchangeRateSynced` |

> **Regla crítica de seguridad:** `platform-admin` **nunca** importa puertos de lectura financiera de `commerce-common`, `generic-business` ni `budgets-analytics`. Su acceso solo se limita al aprovisionamiento inicial y estado del ciclo de vida.

### 3.2 Anatomía estándar de cada módulo

```text
src/modules/<modulo>/
├── domain/                 # Entidades, Value Objects, Servicios de Dominio, Eventos, Puertos (0 imports externos)
├── application/            # Casos de Uso (Commands & Queries), DTOs, Puertos de Aplicación
├── infrastructure/         # Repositorios PostgreSQL (RLS), clientes HTTP, generadores de archivos
├── interface/              # Validadores Zod, Presentadores, Controladores HTTP y Componentes React del módulo
├── tests/                  # Pruebas unitarias de dominio y pruebas de integración del módulo
└── public-api.ts           # ÚNICO punto de entrada visible para otros módulos
```

---

## 4. Gobernanza automática de fronteras (`dependency-cruiser`)

Las fronteras del monolito modular no dependen de disciplina manual; se validan en cada build mediante `.dependency-cruiser.cjs` (`npm run arch:check`):

| Regla automática | Qué prohíbe |
|---|---|
| `no-cross-module-internals` | Importar cualquier ruta dentro de `src/modules/<otro>/(domain|application|infrastructure|interface)/`. Solo se permite `src/modules/<otro>/public-api.ts`. |
| `domain-is-pure` | Cualquier import desde `domain/` hacia `application/`, `infrastructure/`, `interface/`, `next/*`, `pg`, `zod` o librerías de I/O. |
| `application-no-infra` | Imports desde `application/` hacia `infrastructure/` o `interface/`. |
| `no-platform-admin-finance` | Imports desde `platform-admin/` hacia `commerce-common/`, `generic-business/` o `budgets-analytics/`. |
| `no-circular-modules` | Dependencias circulares entre módulos (el grafo de módulos es un DAG acíclico). |

---

## 5. Ruta de evolución y escalado futuro

```mermaid
flowchart LR
    E1["Etapa 1: 7–50 socios\nMonolito Modular en 1 VPS\nHostinger KVM 2"] --> E2["Etapa 2: 50–200 socios\nEscalar VPS + Réplica lectura\nPostgres + Redis caché de marca"]
    E2 --> E3["Etapa 3: 200+ socios\nExtraer módulos pesados\nej. budgets-analytics o exports\na workers independientes"]
```

Gracias a que cada módulo ya posee su propia frontera (`public-api.ts`), sus propias tablas y comunicación por eventos de dominio, pasar de Etapa 1 a Etapa 2 o 3 no requiere reescribir lógica de negocio: solo cambiar el adaptador de transporte en `infrastructure/`.
