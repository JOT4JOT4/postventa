# Pruebas de datos iniciales

`demo.database.spec.ts` valida destinos locales, mínimos de diez registros por tabla funcional, cuarenta casos, diez resoluciones, repetición concurrente sin duplicados, conservación de cambios y correspondencia venta-cliente-producto. `counts()` devuelve los recuentos de las tablas de una base aislada; recibe indirectamente el `DataSource` creado por `database-fixture.ts`.

Ejecutar `npm test -- --runInBand test/database` desde backend, configurando `POSTVENTA_TEST_DATABASE_URL` como indica `../requests/README.md`. No se usa una base compartida del curso.

`history-migration.database.spec.ts` verifica recuperación repetible de entradas iniciales, preservación de estado/fecha/notas y tratamiento explícito de casos antiguos sin metadatos.

## Configuración de conexión

`database-options.spec.ts` comprueba `databaseOptions(read)` con variables ficticias: SSL local/remoto, certificado verificado, valores obligatorios, puerto y mensajes sin secretos. No abre conexiones. Complementa las pruebas con PostgreSQL que verifican las migraciones y la carga real.

`demo.database.spec.ts` comprueba también diez devoluciones ficticias, repetición sin duplicados, conservación del motivo y cantidades acumuladas dentro de lo comprado. La preparación añade la columna de cantidad únicamente al esquema ficticio local.

`history-migration.database.spec.ts` ejecuta migraciones hasta
`1793088000000` para reproducir el esquema que recibe el relleno histórico.

`erp-schema-names.database.spec.ts` usa el fixture compartido y todas las
migraciones para comprobar los nombres de las tablas y el contenido de las vistas
ERP. `relations(view)` devuelve los nombres de las tablas o vistas de interés en
el esquema temporal. La prueba de reversión restaura los nombres históricos,
elimina las vistas ERP, verifica que se conserven los datos y la fuente KPI, y
vuelve a aplicar la migración.
