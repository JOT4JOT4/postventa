# Interfaz de cambios

Presenta el reemplazo, la recepción del producto original y la disponibilidad de Inventario. Todas las llamadas conservan la sesión; el backend vuelve a validar permisos y datos.

| Archivo | Responsabilidad y conexiones |
|---|---|
| `ExchangeSection.tsx` | `ExchangeSection(props)` recibe caso, estado, permisos y rótulo; coordina consulta, resumen y formulario. |
| `ExchangeSummary.tsx` | `ExchangeSummary({record})` presenta referencias, cantidades, justificación y evidencia informativa. No altera el estado del caso. |
| `ExchangeForm.tsx` | `ExchangeForm({form,canManage,busy,onStockBusy})` presenta devolución, recepción y registro; delega eventos al hook y consulta al componente de disponibilidad. |
| `use-exchange.ts` | `useExchange(caseId,status,canManage)` administra carga, errores, selección y envío. Retorna datos, acciones y habilitación; evita envíos simultáneos. Evalúa `availableQuantity` directamente porque las reservas ya están descontadas. |
| `AvailabilitySection.tsx` | Consulta producto por ID con estados de carga/error y comunica selección y actividad al padre. |
| `AvailabilityResult.tsx` | Presenta el producto y stock por bodega sin estado ni consultas propias. |
| `exchange-api.ts` | Tipos y funciones `listExchanges`, `createExchange` y `getProductAvailability`; reciben IDs/datos y retornan promesas con el contrato del backend. |
| `exchange.css` | Estilos generales, formularios y mensajes; importa los estilos de tabla. |
| `exchange-table.css` | Tabla adaptable de stock y desplazamiento horizontal. |

La disponibilidad no reserva existencias. La evidencia de egreso no se presenta como confirmación automática de entrega ni de cierre. El backend puede rechazar una operación si cambió el stock, la recepción o el estado.
