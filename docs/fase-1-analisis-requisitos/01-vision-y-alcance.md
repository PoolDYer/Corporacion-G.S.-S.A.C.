# 01 — Visión y Alcance

## 1. Contexto y planteamiento del problema

Un grupo de socios vinculados a **Corporación G.S. S.A.C.** (7 socios iniciales con proyección a 15 o más, cada uno apoyado por ~2 colaboradores, sumando inicialmente ~21 usuarios) necesita una plataforma de gestión empresarial que resuelva cuatro tensiones simultáneas:

1. **Identidad propia (marca blanca):** cada socio desea operar un panel con su propio nombre comercial, logotipo, paleta de colores, tipografía, aplicación móvil instalable (PWA) y subdominio —e incluso dominio propio—, percibiéndolo como *su* sistema.
2. **Un solo sistema centralizado:** mantener instalaciones independientes por socio multiplicaría el costo de mantenimiento, actualizaciones y servidores. Se requiere **una sola base de código y un único despliegue** compartido.
3. **Dos áreas de negocio distintas por socio:**
   - **Negocio Común:** todos los socios operan bajo el mismo rubro de comercializadora (compra a proveedor como `CORP. G.S. S.A.` y reventa), con reglas homogéneas de stock, ventas, pérdidas, financiamiento, caja, Yape, cuenta corriente y ganancias, pero con **catálogo, inventario y datos 100 % independientes**.
   - **Negocio Propio:** cada socio administra además un negocio particular de **rubro libre y heterogéneo** (comercio, servicios, restaurante, transporte, etc.) donde necesita controlar ingresos, gastos, inventario general y presupuestos.
4. **Privacidad absoluta y costo mínimo:** ningún socio (ni siquiera el Administrador de la plataforma) puede ver cifras, ventas, inventario ni ganancias de otro socio. No existen rankings, totales del grupo ni gastos compartidos dentro del sistema. Todo el stack de software debe ser **100 % gratuito / open source**, pagando únicamente un VPS compartido y el dominio principal.

---

## 2. Declaración de visión

> Proveer a **Corporación G.S. S.A.C.** de una plataforma web multi-socio de marca blanca, segura, modular y económica, donde cada socio personaliza su entorno y controla de forma privada y exacta las finanzas, inventarios y presupuestos de sus dos áreas de negocio en PEN y USD, con crecimiento ilimitado de socios sin intervención técnica en el código.

---

## 3. Objetivos del proyecto

| ID | Objetivo | Indicador de éxito |
|---|---|---|
| **OBJ-01** | Unificar la operación en una sola plataforma escalable. | Alta de un socio nuevo en < 3 minutos sin tocar código ni reiniciar el servidor. |
| **OBJ-02** | Garantizar aislamiento total entre socios y frente al Administrador de plataforma. | 0 filtraciones entre socios y 0 filas visibles para el Administrador de plataforma en pruebas automáticas sobre PostgreSQL RLS. |
| **OBJ-03** | Permitir personalización completa de identidad visual y dominio. | 100 % de los socios con logo, paleta accesible (WCAG AA), PWA propia y subdominio o dominio propio con HTTPS automático. |
| **OBJ-04** | Medir rentabilidad exacta de ambas áreas y su consolidado individual. | 0 errores de redondeo (aritmética en céntimos enteros) y reportes consistentes en PEN y USD. |
| **OBJ-05** | Operar con presupuesto mínimo de infraestructura. | Costo operativo total ≤ US$ 12/mes (VPS + dominio) para los 7 socios iniciales (~US$ 1.40/socio/mes), sin licencias pagas. |
| **OBJ-06** | Preparar el sistema para crecer funcional y estructuralmente. | Monolito modular con Clean Architecture y SDD (Spec Kit) verificado automáticamente en CI. |

---

## 4. Alcance del sistema

### 4.1 Dentro del alcance (In-Scope)

```mermaid
flowchart TB
    subgraph INSCOPE["Dentro del alcance del sistema"]
        P["Gestión de Plataforma: alta, suspensión y reactivación de socios"]
        M["Marca Blanca y Dominios: colores, logos, PWA, subdominios y dominios propios"]
        NC["Área 1 - Negocio Común: catálogo propio, ventas, pérdidas, entradas, financiamiento, caja, Yape, cuenta corriente, presupuestos, ganancias"]
        NP["Área 2 - Negocio Propio: rubro libre, ingresos/gastos, categorías, inventario kárdex, presupuestos, ganancias"]
        CO["Consolidado Individual: suma de ambas áreas por socio en PEN o USD"]
        RE["Reportes y Exportación: Excel, PDF con marca del socio y Google Sheets opcional"]
        IN["Infraestructura Autoalojada: VPS + Docker + Caddy SSL + Backups + Monitoreo"]
    end
```

### 4.2 Fuera del alcance (Out-of-Scope)

| Elemento excluido | Motivo |
|---|---|
| Facturación electrónica (SUNAT / boletas / facturas) y cálculo de impuestos (IGV, Renta) | Confirmado por el cliente: control interno de inventario, presupuestos, gastos y ganancias. |
| Totales consolidados del grupo, rankings o comparativos entre socios | Confirmado por el cliente: privacidad absoluta entre socios. |
| Reparto de gastos compartidos (alquileres, publicidad, VPS) dentro del sistema | El único gasto común es el VPS y se gestiona fuera del sistema. |
| Catálogo compartido o precargado de productos | Cada socio crea y administra su propio catálogo desde cero. |
| Migración o modificación del sistema/datos de `TRIUNFO ENSIDER GROUP` | Prohibido expresamente en esta etapa; solo se replica su lógica y fórmulas validadas. |
| Pasarelas de pago online o integración bancaria automática | Los pagos (efectivo, Yape, transferencias, abonos) se registran operativamente. |
| App móvil nativa (Android/iOS en tiendas) | Cubierto mediante PWA instalable y dinámica por socio sin costo de tiendas. |

---

## 5. Interesados (Stakeholders)

| Interesado | Rol en el proyecto | Expectativa principal |
|---|---|---|
| **Administrador de la plataforma** | Propietario operativo del servicio | Dar de alta, suspender y reactivar socios con control inmediato y cero mantenimiento complejo. |
| **Socios (7 iniciales → 15+)** | Usuarios principales y dueños de sus negocios | Sentir el panel como propio, privacidad absoluta, claridad sobre sus ganancias reales y control de caja/stock. |
| **Colaboradores de cada socio (~2 por socio)** | Usuarios operativos delegados | Registrar operaciones diarias con rapidez desde PC o celular (permisos detallados por definir). |
| **Equipo de desarrollo / mantenimiento** | Construcción y evolución | Arquitectura limpia, modular, testeable, desplegable vía Docker sin costos ocultos. |

---

## 6. Restricciones y supuestos

### Restricciones
- **Económica:** todo el software (framework, base de datos, proxy, autenticación, backups, monitoreo, CI/CD) debe ser open source o plan gratuito sin restricciones comerciales. Único costo recurrente: VPS y dominio.
- **Privacidad estructural:** el aislamiento no puede depender solo de filtros `WHERE` en el código de aplicación; debe estar reforzado a nivel de base de datos (PostgreSQL RLS y roles separados).
- **Horaria y monetaria:** zona horaria oficial `America/Lima` (UTC-5), semana calendario de lunes a domingo, monedas `PEN` (base) y `USD`.
- **Metodológica:** desarrollo guiado por especificaciones (**SDD con GitHub Spec Kit**), arquitectura **Monolito Modular + Clean Architecture + SOLID**.

### Supuestos y puntos pendientes para fases posteriores
1. **Dominio principal:** nombre y registrador (Cloudflare o Hostinger) se definirán antes del despliegue en producción (Spec `008`).
2. **Permisos detallados y límite máximo de colaboradores por socio:** se implementará un motor de permisos granulares por módulo y un campo `max_colaboradores` configurable para activarlos cuando el grupo los defina.
3. **Incorporación futura de `TRIUNFO ENSIDER GROUP`:** será un socio más en el futuro solo cuando los interesados lo autoricen; su repositorio y base de datos actuales permanecen intactos.
