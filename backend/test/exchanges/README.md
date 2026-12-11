# Pruebas de cambios

Esta carpeta verifica reglas, HTTP, permisos y persistencia local del reemplazo. Los dobles de Inventario son explícitos; no demuestran operaciones reales de otros módulos.

- `exchange-service.fixture.ts`: `exchangeServiceFixture()` crea servicio, transacción y consultas simuladas. Separa venta 25 de pedido 125 y proporciona datos ficticios.
- `exchange-registration.spec.ts`: creación, bloqueo, validación de recepción, duplicados, producto y errores internos.
- `exchange-consultation.spec.ts`: lectura sin escrituras, referencias de pedido diferentes de venta y evidencia de despacho.
- `exchange-rules.spec.ts`: disponibilidad neta, cantidades inválidas, producto inactivo y stock por bodega.
- `exchange-case-rules.spec.ts`: tipo, aprobación y vínculo con la devolución.
- `exchange-closure.database.spec.ts`: sobre PostgreSQL aislado, verifica creación del reemplazo, rechazo de un egreso de otra referencia y cierre condicionado al contrato confirmado; comprueba que los intentos fallidos no cambien el estado.
- `exchange-closure.rules.spec.ts`, `exchange-dispatch.rules.spec.ts`: casos límite del cierre y agregación de evidencia.
- `exchange-dispatch.spec.ts`: SQL de lectura de egresos completados.
- `exchange-registration.http.spec.ts`, `exchanges.http.spec.ts`: contratos de registro/consulta y validación de disponibilidad mediante servicios simulados.
- `exchange-auth.http.spec.ts`: acceso por sesión y permisos de lectura/escritura.
- `inventory-stock.spec.ts`: mapeo del producto y stock devueltos por SQL.

Ejecutar `npm test -- --runInBand test/exchanges` desde backend. Las pruebas de base requieren `POSTVENTA_TEST_DATABASE_URL` hacia PostgreSQL local exclusivo terminado en `_test`; sin él se omiten. Docker utiliza una red interna y una base efímera.
