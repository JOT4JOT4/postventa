# Pruebas de interfaz

- `setup.ts`: carga comparadores DOM y limpia el documento después de cada prueba.
- `registration.test.tsx`: comprueba compra obligatoria, datos compartidos no disponibles,
  selección de productos, POST correcto, confirmación de ID/estado, invalidación
  de datos al cambiar compra y fallos de red. Las compras son ficticias y `fetch`
  se reemplaza solo dentro de las pruebas.
- `case-management.test.tsx`: consulta general, descripción y cambio de estado.
- `case-resolution.test.tsx`: terminalidad, resolución única en pantalla, errores, tipo ausente y navegación de regreso.
- `case-evaluation.test.tsx`: rechazo con motivo obligatorio, bloqueo de envío inválido y nota enviada al servidor y mostrada en el historial.
- `case-fixtures.ts`: exporta caso/historial ficticios, `fetchMock` y `response(body, ok)` para reutilizar respuestas de API solo en las pruebas.
- `case-list.test.tsx` (HU-12): listado con ID, tipo y estado obtenidos de `fetch`,
  tipo y fecha ausentes sin valores inventados, enlace al detalle, badges sin región
  viva, lista vacía, error con Reintentar y fallo de red.
- `case-search.test.tsx` (HU-13): búsqueda por ID (incluido `#101`), tipo y estado
  combinados en una sola consulta, mensaje de sin resultados distinto de lista vacía,
  Ver todos los casos, Limpiar filtros, validación del ID sin llamar al servidor,
  error 400 del servidor y reglas de `normalizeCaseFilters`.
- `case-history-user.test.tsx` (HU-15): cada evento del historial muestra fecha y
  "Registrado por: {nombre}"; los registros sin usuario muestran "Usuario no registrado".
- `app-navigation.test.tsx` (HU-12): el formulario como inicio, enlaces de la `<nav>`,
  listado → detalle → volver, acceso directo a `#/casos/:id`, redirección desde
  `?caseId=` y "Página no encontrada" para rutas o IDs inválidos.

Ejecutar `npm test` desde frontend. No necesita un backend ni una base de datos.

- `refunds.test.tsx`: interfaz de HU-10; comprueba envío del monto normalizado, consulta de referencias/estado, bloqueo del registro sin aprobación, validación, duplicados y reintento tras fallo de conexión.

- `returns.test.tsx`: formulario HU-06; envío de línea/cantidad/fecha/motivo, aprobación, consulta posterior, cantidad inválida/excesiva, motivo vacío, falta de unidades, duplicados y conexión.
- `return-validation.test.ts`: fechas calendario válidas/inválidas, años bisiestos y valor inicial con día local.

- `module-header.test.tsx`: verifica marca con destino al inicio, enlaces existentes, sección activa/inactiva y salto al contenido con teclado sin alterar la ruta por hash. Complementa las pruebas de navegación de la aplicación.

`exchange-stock.test.ts` verifica mediante `useExchange` que 8 unidades disponibles y 3 reservadas permiten solicitar 6, sin restar las reservas dos veces. Los servicios de consulta están simulados y los datos son ficticios.
