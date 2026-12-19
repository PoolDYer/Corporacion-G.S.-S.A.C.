# 02 — Actores, Roles y Permisos

## 1. Catálogo de actores

El sistema distingue **tres actores humanos** y **dos actores de sistema**, con una separación estricta de responsabilidades para evitar conflictos entre la administración técnica de la plataforma y la gestión privada de cada negocio.

```mermaid
flowchart TD
    subgraph HUMANOS["Actores humanos"]
        AP["Administrador de la Plataforma (PLATFORM_ADMIN)"]
        SO["Socio - Dueño del Panel (SOCIO_OWNER)"]
        CO["Colaborador del Socio (SOCIO_COLLABORATOR)"]
    end
    subgraph SISTEMAS["Actores externos / automatizados"]
        BCRP["API Pública BCRP - Tipo de Cambio"]
        CADDY["Caddy Proxy - Verificación TLS On-Demand"]
        GS["Google Sheets API - Exportación opcional por socio"]
    end

    AP -->|"Crea, suspende, reactiva socios"| PLAT["Consola de Plataforma"]
    SO -->|"Control total de sus 2 áreas y marca"| PANEL["Panel del Socio"]
    CO -->|"Operación delegada - permisos por módulo"| PANEL
    BCRP -->|"Tipo de cambio diario PEN/USD"| PANEL
    CADDY -->|"GET /api/caddy/ask?domain=..."| PLAT
    PANEL -->|"OAuth individual por socio"| GS
```

---

## 2. Definición detallada de roles

### 2.1 Administrador de la Plataforma (`PLATFORM_ADMIN`)
- **Naturaleza:** gestor técnico y operativo del servicio multi-socio.
- **Facultades exclusivas:**
  - Crear nuevos socios (nombre comercial, slug de subdominio, usuario dueño inicial con contraseña temporal).
  - **Desactivar (suspender)** socios registrando un motivo obligatorio.
  - **Reactivar** socios suspendidos.
  - Restablecer la contraseña temporal del usuario dueño de un socio cuando este pierda acceso.
  - Consultar estado de verificación de subdominios y dominios propios.
  - Consultar métricas técnicas del VPS (uso de disco, último backup, estado de servicios).
- **Prohibición absoluta (reforzada en base de datos):**
  - **NO puede** consultar, listar, crear, modificar ni eliminar productos, ventas, entradas, financiamiento, gastos, caja, cuenta corriente, presupuestos ni ganancias de ningún socio.
  - No existe ningún reporte agregado o ranking del grupo en su consola.
- **Separación de cuentas:** si la persona que administra la plataforma también participa como socio, utilizará **dos cuentas completamente independientes** (una en la consola de plataforma y otra dentro de su subdominio de socio).

### 2.2 Socio — Dueño de su Negocio (`SOCIO_OWNER`)
- **Naturaleza:** propietario de su espacio privado (`tenant`), equivalente al titular/administrador completo de su propio negocio.
- **Facultades:**
  - Personalizar identidad visual (nombre del panel, logos claro/oscuro, ícono PWA, colores, tipografía, modo claro/oscuro, nombres visibles de sus 2 áreas).
  - Configurar su dominio propio (`CNAME`) y verificar su estado SSL.
  - Gestionar parámetros independientes de sus áreas (por ejemplo, modificar proveedor por defecto `CORP. G.S. S.A.` o tasa de interés de crédito `2 %` en su Negocio Común sin afectar a ningún otro socio).
  - Control total sobre su **Negocio Común** y su **Negocio Propio**: catálogo de productos (creado desde cero), stock, ajustes de inventario, ventas, pérdidas, entradas, financiamiento, pagos, gastos, caja, entregas, cuenta corriente, presupuestos, ganancias y consolidado individual.
  - Exportar sus reportes en Excel, PDF y conectar su propia cuenta de Google Sheets.
  - Gestionar a sus colaboradores (alta, desactivación, cambio de contraseña, asignación de permisos por módulo).
- **Restricción absoluta:** imposibilidad técnica (RLS) de ver o tocar cualquier registro de otro socio.

### 2.3 Colaborador del Socio (`SOCIO_COLLABORATOR`)
- **Naturaleza:** personal operativo que trabaja para un socio específico (~2 colaboradores por socio inicialmente).
- **Alcance:** opera exclusivamente dentro del espacio del socio al que pertenece.
- **Estado de definición de permisos:** ⏳ **Pendiente de definición final por el cliente.**
  - El diseño implementa una arquitectura de **permisos granulares por módulo y área** (`usuario_permiso`), de modo que cada socio podrá habilitar o restringir módulos específicos sin modificar código.
  - El límite máximo de colaboradores por socio (`socio.max_colaboradores`) queda también como parámetro configurable para el futuro.
- **Dependencia del estado del socio:** si el Administrador de la plataforma desactiva al socio, **todos sus colaboradores pierden acceso inmediatamente** y recuperan acceso automáticamente si el socio es reactivado.

---

## 3. Matriz de permisos (RBAC + Políticas por Módulo)

| Capacidad / Módulo | `PLATFORM_ADMIN` | `SOCIO_OWNER` | `SOCIO_COLLABORATOR` |
|---|:---:|:---:|:---:|
| Crear / suspender / reactivar socios | ✅ | ❌ | ❌ |
| Ver salud técnica del servidor y backups | ✅ | ❌ | ❌ |
| Restablecer contraseña del dueño del socio | ✅ | ❌ | ❌ |
| Personalizar marca (colores, logos, PWA) | ❌ | ✅ | ❌ |
| Configurar dominio propio (`CNAME`) | 👁️ Estado | ✅ | ❌ |
| Configurar proveedor e interés del área | ❌ | ✅ | ❌ |
| Gestionar colaboradores y sus permisos | ❌ | ✅ | ❌ |
| Catálogo de productos y precios de compra | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Ajuste manual de stock | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Ventas y registro de pérdidas | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Control de entrada y financiamiento | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Gastos, caja y entregas al dueño | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Cuenta corriente bancaria | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Negocio Propio (ingresos, gastos, kárdex) | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Presupuestos mensuales | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Ganancias y consolidado individual | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |
| Exportación Excel / PDF / Google Sheets | ❌ *(bloqueado en BD)* | ✅ | ⏳ Configurable |

> **Leyenda:** ✅ Permitido · ❌ Prohibido · 👁️ Solo estado técnico (sin datos de negocio) · ⏳ Pendiente de perfil por defecto; controlado por `ModulePermissionPolicy`.

---

## 4. Ciclo de vida de acceso del socio y sus colaboradores

```mermaid
stateDiagram-v2
    [*] --> ACTIVO: PLATFORM_ADMIN crea socio + dueño temporal
    ACTIVO --> SUSPENDIDO: PLATFORM_ADMIN desactiva con motivo
    SUSPENDIDO --> ACTIVO: PLATFORM_ADMIN reactiva

    state ACTIVO {
        [*] --> Operando
        Operando: Socio y colaboradores pueden iniciar sesión
        Operando: Subdominio y dominio propio sirven el panel con su marca
        Operando: Cambios de contraseña y operaciones normales habilitados
    }

    state SUSPENDIDO {
        [*] --> Bloqueado
        Bloqueado: Sesiones del socio y colaboradores revocadas al instante
        Bloqueado: Login rechazado con mensaje de cuenta suspendida
        Bloqueado: Dominio muestra pantalla de servicio suspendido
        Bloqueado: Datos, marca y contraseñas conservados intactos
    }
```

### Reglas estrictas de suspensión y reactivación
1. La suspensión se ejecuta en **una sola transacción atómica**: actualiza `socio.estado = 'SUSPENDIDO'`, inserta el registro de auditoría en `socio_evento` y elimina todas las filas de `sesion` pertenecientes a usuarios de ese socio.
2. Ninguna petición API ni página SSR de un socio suspendido puede responder con datos de negocio, incluso si un navegador conserva cookies previas.
3. La reactivación restaura únicamente `socio.estado = 'ACTIVO'` y registra el evento en `socio_evento`. Todos los usuarios vuelven a iniciar sesión con sus credenciales previas sin pérdida de información.
