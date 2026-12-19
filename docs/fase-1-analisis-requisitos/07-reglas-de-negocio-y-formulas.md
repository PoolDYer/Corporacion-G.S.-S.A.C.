# 07 — Reglas de Negocio y Fórmulas Financieras

Todas las reglas de negocio (`RN-XXX`) y fórmulas matemáticas aquí documentadas constituyen el **contrato exacto de la capa de Dominio (`domain/`)** y deben contar con pruebas unitarias deterministas al 100 %.

---

## 1. Reglas fundamentales de precisión, tiempo y aislamiento

| ID | Regla de Negocio |
|---|---|
| **RN-001** | **Aritmética en céntimos enteros:** Todo importe monetario se almacena y calcula como entero (`bigint`) en céntimos: $\text{céntimos} = \text{round}(\text{monto} \times 100)$. Nunca se suman ni multiplican decimales de punto flotante (`float`). |
| **RN-002** | **Zona horaria oficial:** Todas las fechas de negocio, cortes diarios y límites de caja usan `America/Lima` (UTC-5). |
| **RN-003** | **Definición de períodos:** Diario = fecha elegida; Semanal = lunes a domingo completos; Mensual = mes calendario completo. |
| **RN-004** | **Privacidad absoluta:** Ninguna fórmula, consulta o reporte puede sumar, comparar ni exponer cifras de más de un socio. |
| **RN-005** | **Catálogo vacío al inicio:** Ningún socio recibe productos precargados al crearse; cada socio construye su propio catálogo en cada área. |
| **RN-006** | **Parámetros independientes:** En el Negocio Común los valores iniciales son `proveedor = "CORP. G.S. S.A."` e `interés de crédito = 2 % (200 bps)`. Cada socio puede modificarlos sin afectar a ningún otro socio ni alterar pedidos históricos ya registrados. |
| **RN-007** | **Inmutabilidad histórica:** Los registros operativos (ventas, entradas, gastos, entregas, abonos) son históricos. Editar precios del catálogo o el tipo de cambio del día **nunca** recalcula operaciones pasadas. |

---

## 2. Fórmulas de Catálogo e Inventario (Negocio Común)

```mermaid
flowchart LR
    ENT["Control de Entrada (+cantidad)"] -->|"SUMA"| STK["STOCK"]
    STK -->|"RESTA"| VEN["Productos Vendidos + Pérdidas"]
    AJU["Ajuste Manual con Motivo"] -.->|"Reemplaza con trazabilidad"| STK
    PRE["Edición de Precios"] -.->|"NO altera"| STK
    GAS["Gastos Operativos / Fijos"] -.->|"NO altera"| STK
```

| Métrica | Fórmula exacta | Regla |
|---|---|---|
| **Stock tras entrada** | $\text{STOCK}_{\text{nuevo}} = \text{STOCK}_{\text{actual}} + \text{cantidad\_ingresante}$ | **RN-008** |
| **Stock tras venta y pérdida** | $\text{STOCK}_{\text{nuevo}} = \text{STOCK}_{\text{actual}} - (\text{vendido} + \text{perdido})$, exigiendo $\text{STOCK}_{\text{nuevo}} \ge 0$ | **RN-009** |
| **CAPITAL por producto** | $\text{CAPITAL}_i = \text{STOCK}_i \times \text{PRECIO\_VENTA}_i$ | **RN-010** |
| **INVERSION por producto** | $\text{INVERSION}_i = \text{STOCK}_i \times \text{PRECIO\_COMPRA}_i$ *(si costo conocido)* | **RN-011** |
| **GANANCIA proyectada** | $\text{GANANCIA}_i = \text{CAPITAL}_i - \text{INVERSION}_i$ | **RN-012** |
| **Totales de catálogo** | $\text{CAPITAL\_TOTAL} = \sum \text{CAPITAL}_i$, $\text{INVERSION\_TOTAL} = \sum \text{INVERSION}_i$, $\text{GANANCIA\_TOTAL} = \text{CAPITAL\_TOTAL} - \text{INVERSION\_TOTAL}$ *(marcada parcial si algún producto carece de costo)* | **RN-013** |

---

## 3. Fórmulas de Ventas y Pérdidas

| Métrica | Fórmula exacta | Regla |
|---|---|---|
| **Facturación por línea** | $\text{facturacion}_i = \text{cantidad\_vendida}_i \times \text{precio\_unitario}_i$ | **RN-014** |
| **Subtotal facturación** | $\text{subtotal\_facturacion} = \sum \text{facturacion}_i$ | **RN-015** |
| **Equilibrio de medios de pago** | $\text{subtotal\_facturacion} = \text{efectivo} + \text{pago\_digital (Yape/transf.)} + \text{deuda\_venta}$ | **RN-016** |
| **Valor informativo de pérdidas** | $\text{valor\_perdida} = \sum (\text{cantidad\_perdida}_j \times \text{precio\_venta\_catalogo}_j)$. **No** se cobra al cliente ni reduce el efectivo por cobrar. | **RN-017** |
| **Costo histórico de pérdidas** | $\text{costo\_perdida} = \sum (\text{cantidad\_perdida}_j \times \text{precio\_compra\_historico}_j)$. Se descuenta **una sola vez** en Ganancias. | **RN-018** |

---

## 4. Fórmulas de Control de Entrada y Financiamiento

| Regla | Definición matemática |
|---|---|
| **RN-019 — Costo del pedido** | $\text{costo\_pedido} = \sum (\text{cantidad}_i \times \text{precio\_compra}_i)$ |
| **RN-020 — Modalidad al contado** | Obligatoriamente $\text{monto\_pagado} = \text{costo\_pedido}$ y $\text{saldo} = 0$. |
| **RN-021 — Modalidad a crédito** | Se aplica una sola vez el interés configurado del área del socio (`interest_bps`, por defecto `200` = `2 %`): $$\text{deuda\_inicial} = \text{costo\_pedido} + \text{round}\!\left(\frac{\text{costo\_pedido} \times \text{interest\_bps}}{10000}\right)$$ *(Ejemplo con 2 %: pedido de S/ 200.00 → deuda de S/ 204.00).* |
| **RN-022 — Saldo de financiamiento** | $\text{saldo\_actual} = \text{deuda\_inicial} - \text{pago\_inicial} - \sum \text{abonos}$. Todo abono exige $\text{fecha\_abono} \ge \text{fecha\_credito}$ y $0 < \text{monto\_abono} \le \text{saldo\_actual}$. |
| **RN-023 — Separación de caja** | Los pagos de financiamiento no descuentan caja física automáticamente (pueden pagarse desde cuenta bancaria); si salen de efectivo de caja, se registra el movimiento correspondiente. |

---

## 5. Fórmulas de Caja, Entregas al Dueño y Cuenta Corriente

```mermaid
flowchart TD
    SF["subtotal facturacion"] -->|"− pagos digitales (Yape/transf.) − gastos operativos (− deudas en diario)"| TC["total de caja"]
    TC -->|"− gastos fijos (− deudas en semanal/mensual)"| CN["Caja neta"]
    CN -->|"+ aperturas − depósitos − entregas físicas"| DC["Disponible en caja"]
```

### 5.1 Caja del período (diario, semanal, mensual)
- **RN-024 — `total de caja` diario:**
  $$\text{total\_caja\_diario} = \text{subtotal\_facturacion} - \text{pagos\_digitales} - \text{gastos\_operativos} - \text{deudas}$$
- **RN-025 — `total de caja` semanal / mensual:**
  $$\text{total\_caja\_periodo} = \text{subtotal\_facturacion} - \text{pagos\_digitales} - \text{gastos\_operativos}$$
- **RN-026 — `Caja neta` (ganancia líquida de caja):**
  $$\text{caja\_neta} = \text{subtotal\_facturacion} - \text{pagos\_digitales} - \text{gastos\_operativos} - \text{deudas} - \text{gastos\_fijos}$$
- **RN-027 — `Disponible en caja` (efectivo físico):**
  $$\text{disponible\_caja} = \text{aperturas} + \text{caja\_neta} - \text{depositos} - \text{entregas\_fisicas}$$

### 5.2 Límites acumulados para entregas al dueño (hasta fecha actual de Lima)
- **Efectivo físico entregable:**
  $$\text{limite\_efectivo} = \sum\text{aperturas} + \sum\text{cobros\_efectivo} - \sum\text{gastos\_operativos} - \sum\text{gastos\_fijos} - \sum\text{deudas\_manuales} - \sum\text{depositos} - \sum\text{entregas\_fisicas\_previas}$$
- **Yape entregable:**
  $$\text{limite\_yape} = \sum\text{cobros\_yape\_hasta\_hoy} - \sum\text{yape\_entregado\_previo}$$
  *(Las transferencias bancarias y ventas con fecha futura no se suman al Yape entregable. Entregar Yape no resta caja física ni ganancias).*

### 5.3 Cuenta Corriente bancaria
- **Subtotal semanal ingresos:** $\sum \text{ingresos\_bancarios}_{\text{lun–dom}}$
- **Subtotal semanal retiros:** $\sum \text{retiros\_bancarios}_{\text{lun–dom}}$
- **`TOTAL SEMANAL`:** $\text{subtotal\_ingresos} - \text{subtotal\_retiros}$
- **`TOTAL ACUMULADO`:** suma progresiva histórica de todos los `TOTAL SEMANAL` hasta el cierre de cada semana.

---

## 6. Fórmulas de Ganancias, Negocio Propio, Multi-Moneda y Presupuestos

### 6.1 Ganancia Real (Negocio Común) — **RN-028**
$$\text{Ganancia\_Comun} = \text{Ventas} - \text{Costo\_Historico\_Vendido} - \text{Gastos\_Operativos} - \text{Gastos\_Fijos} - \text{Costo\_Historico\_Perdidas}$$
$$\text{Margen\_Bruto} = \text{Ventas} - \text{Costo\_Historico\_Vendido}, \qquad \text{Margen\_Neto (\%)} = \frac{\text{Ganancia\_Comun}}{\text{Ventas}} \times 100$$
*Si alguna línea vendida o perdida carece de costo histórico de compra, la ganancia definitiva se marca como **pendiente de verificación** manteniendo visible el desglose conocido.*

### 6.2 Negocio Propio (Kárdex y Ganancia) — **RN-029**
- **Costo promedio ponderado tras una entrada:**
  $$\text{CPP}_{\text{nuevo}} = \text{round}\!\left(\frac{\text{stock\_actual} \times \text{CPP}_{\text{actual}} + \text{cantidad\_entrada} \times \text{costo\_unitario\_pen}}{\text{stock\_actual} + \text{cantidad\_entrada}}\right)$$
- **Ganancia neta del Negocio Propio:**
  $$\text{Ganancia\_Propio} = \sum \text{Ingresos\_PEN} - \sum \text{Gastos\_PEN}$$
- **Consolidado Individual del Socio:**
  $$\text{Ganancia\_Consolidada\_Socio} = \text{Ganancia\_Comun} + \text{Ganancia\_Propio}$$

### 6.3 Multi-Moneda PEN / USD y Presupuestos — **RN-030**
- **Conversión congelada al registrar en USD:**
  $$\text{monto\_pen\_centimos} = \text{round}\!\left(\text{monto\_usd\_centimos} \times \text{tipo\_cambio}\right)$$
- **Ejecución presupuestaria por categoría y mes (`AAAA-MM`):**
  $$\text{Ejecucion (\%)} = \frac{\sum \text{Gastos\_Categoria\_Mes\_PEN}}{\text{Presupuesto\_Mes\_PEN}} \times 100$$
  - Si $\text{Ejecucion} \ge 80\%$ y $< 100\%$: emitir alerta nivel `WARNING_80`.
  - Si $\text{Ejecucion} \ge 100\%$: emitir alerta nivel `EXCEEDED_100`.
