# Aplicación

- `main.ts`: `bootstrap(): Promise<void>` crea Nest, restringe CORS con
  `FRONTEND_ORIGIN`, configura validación global y escucha `PORT` (3000 por defecto).
- `app.module.ts`: `AppModule` conecta TypeORM con PostgreSQL mediante variables
  `DATABASE_*` e importa autenticación, solicitudes, casos, reembolsos y
  devoluciones. No crea tablas automáticamente.
- `auth/`: valida JWT HS256 emitidos por RRHH, consulta las asignaciones vigentes
  del empleado y protege rutas por rol; requiere `JWT_SECRET`, `RRHH_API_URL` y
  `RRHH_MODULE_API_KEY`.
- `database/`: fuente de datos para las migraciones.
- `requests/`: API y lógica de registro HU-01.

Las entradas pasan del controlador al servicio, que consulta el puerto de Ventas
y persiste RECLAMO, metadatos y productos dentro de una transacción, volviendo a
verificar la venta en la misma conexión antes de guardar.

- `positive-id.pipe.ts`: `PositiveIdPipe.transform(value)` recibe un parámetro de ruta de texto o numérico y devuelve un entero entre 1 y 2147483647. Rechaza valores fuera de rango con 400 antes de invocar los servicios. Lo comparten los controladores de compras y casos; depende de las interfaces y excepciones de NestJS.

- `refunds/`: registro y consulta de solicitudes de reembolso HU-10, importado por `AppModule`; documentación de API, reglas y archivos en su README.

- `returns/`: registro y consulta de devoluciones HU-06, importado por `AppModule`; contiene validaciones, lectura de productos y control transaccional de cantidades. Ver su README.
