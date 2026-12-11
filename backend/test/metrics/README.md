# Pruebas de datos para indicadores — HU-18

Estas pruebas usan exclusivamente PostgreSQL local desechable. La vista se consulta después de persistir datos mediante los servicios y controladores reales de Postventa, sin sustituir la lectura de compras por datos en memoria.

| Archivo | Responsabilidad y conexiones |
|---|---|
| `kpi-fixture.ts` | `prepareKpiDatabase(prefix)` crea el esquema aislado y sus migraciones; devuelve DataSource. `kpiView(db)` obtiene el nombre calificado de la vista; `readKpiCase(db, caseId)` devuelve su fila. `registerKpiCase(db, type)` crea un caso de dos líneas desde RequestsService y DatabasePurchaseGateway. Usa solo datos ficticios del fixture común. |
| `kpi-flow.integration.spec.ts` | Registro HTTP, revisión, aprobación, acciones existentes por tipo, cierre y resolución para los cuatro tipos. Comprueba fechas, coincidencia exacta de ingreso/historial inicial, estados, resultado final, precisión del monto y una fila por caso. Rechazo con fecha distinta de cierre y recuperación tras reconectar. |
| `kpi-quality.database.spec.ts` | Casos históricos sin metadatos, cierre sin evento, ausencia de historial, fechas anteriores al ingreso, cadena discontinua, resultado sin estado terminal y varias solicitudes de la misma venta. Verifica observaciones y ausencia de fechas inventadas. |
| `kpi-migration.database.spec.ts` | Esquema configurado, reversa de la vista sin pérdida de casos, recreación, repetición mediante historial TypeORM y bloqueo de escrituras desde la fuente. |
| `kpi-source.spec.ts` | Validación del identificador de esquema, normalización y rechazo de entradas no permitidas antes de generar SQL. |

Ejecutar desde backend `npm test -- --runInBand test/metrics`. Para las suites de base debe estar definida `POSTVENTA_TEST_DATABASE_URL`, local y con nombre terminado en `_test`. El fixture elimina únicamente su esquema temporal. La suite Docker existente incluye estas pruebas y una base PostgreSQL efímera en red interna, sin conectarse a Neon.

`exchange-completion.fixture.ts`: `prepareCompletedExchange(db,caseId)` prepara reemplazo y evidencia de despacho ficticios en el esquema aislado de pruebas para verificar las fechas KPI de un cambio realmente cerrado. La prueba confirma temporalmente el contrato solo en su proceso y restaura la configuración anterior; no acredita un acuerdo real entre módulos.
