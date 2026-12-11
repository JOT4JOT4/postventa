# Módulo de Postventa

Aplicación React y TypeScript con API NestJS, TypeORM y PostgreSQL. Implementa el registro y clasificación inicial de solicitudes, consulta de casos, gestión de reclamos, evaluación mediante estados, historial y resolución final. Incluye el MVP del Sprint 2, el registro de solicitudes de reembolso HU-10 y el registro de devoluciones HU-06.

El registro consulta `erp_compra` y `erp_compra_linea`. Deriva el cliente desde la compra y verifica que los productos seleccionados pertenezcan a ella. Guarda el caso en `reclamo`, su tipo y fecha en `registro`, y sus productos en `registro_producto`. El historial inicial se guarda en la misma transacción. Los tipos son Reclamo, Cambio, Devolución y Reembolso; el estado inicial es Abierto.

## Inicio con Docker en el ERP

Configura `JWT_SECRET` y `POSTVENTA_RRHH_MODULE_API_KEY` en coordinación con RRHH y prepara la conexión según la [guía de Neon](backend/src/database/README.md#neon). Ejecuta `docker compose up -d --build` desde el directorio del Compose central, con los repositorios hermanos disponibles. Ingresa por RRHH en `http://localhost:8081`. Postventa usa `http://localhost:5181` y su API `http://localhost:3005`.

El Compose central desactiva la carga ficticia de Postventa. Para una demostración aislada, sigue «Desarrollo y pruebas».

## Acceso desde el login unificado

Postventa recibe el JWT HS256 del portal RRHH en `#token=<JWT>`, lo almacena en la
sesión del navegador y elimina el fragmento inmediatamente. El frontend usa
`Authorization: Bearer <JWT>` y valida la sesión mediante `GET /auth/me`.
Postventa verifica firma, `exp`, `iat`, `source: "db"` y que el `sub` entero
positivo coincida con `employeeId`. No autoriza usando `role`/`roles` del token:
consulta las asignaciones vigentes al endpoint interno de RRHH
`GET /hr/modules/postventa/users`, que solo incluye empleados y cuentas activos.
Esta consulta backend usa `X-Caller-Module: postventa` y una clave privada de
módulo; no se expone al frontend.

El backend de RRHH y Postventa deben tener el mismo `JWT_SECRET` de al menos 32
bytes. Postventa además requiere `RRHH_API_URL` y `RRHH_MODULE_API_KEY`; configura
la clave en RRHH dentro de `MODULE_API_KEYS` para `postventa` y la misma clave en
el entorno privado del backend Postventa. En el Compose central estas variables
son obligatorias. No copies secretos en README, `.env.example`, frontend ni Git.
El token dura ocho horas; cuando vence o RRHH revoca el acceso, Postventa limpia
la sesión local y muestra el enlace al portal `http://localhost:8081`. El usuario
debe volver a RRHH e ingresar nuevamente al módulo.

Roles vigentes del módulo: `JEFE_POSTVENTA`, `ANALISTA_POSTVENTA` y
`ASISTENTE_POSTVENTA`. Jefatura puede aprobar/rechazar/cerrar casos, registrar
resoluciones y solicitar reembolsos; Analista puede derivar casos a revisión y
realizar tareas operativas; Asistente puede consultar, registrar solicitudes y
capturar devoluciones. Los cambios de producto quedan reservados a Jefatura.
La visualización de informes está disponible para los tres roles.

## Datos iniciales locales

| Tabla funcional | Registros en una instalación nueva |
| --- | ---: |
| cliente | 10 |
| pedido | 10 |
| venta | 10 |
| inv_producto | 10 |
| detalle_pedido | 20 |
| reclamo | 40 |
| registro | 40 |
| registro_producto | 40 |
| historial | 109 |
| resolucion | 10 |
| reembolso | 10 |
| devolucion | 10 |

Son datos ficticios identificados como tales. Los casos de demostración usan IDs `100001–100020`, los cuatro tipos y los cinco estados. Los primeros diez están cerrados y tienen resolución. HU-10 agrega diez casos aprobados 200001–200010 con solicitudes de reembolso ficticias. HU-06 agrega diez casos aprobados 300001–300010 con devoluciones ficticias. Las líneas locales tienen cantidad ficticia 3; cada devolución de semilla contiene una unidad. Los recuentos pueden aumentar con la utilización de los formularios. Los archivos históricos `peticion`/`detalle_peticion` y la tabla interna de migraciones quedan fuera del modelo funcional activo; se conservan sin duplicar registros.

`shared-schema.sql` es una representación mínima para la prueba local, no la implementación completa de Ventas, CRM ni Inventario. La conexión real del ERP requiere sus estructuras y configuración acordadas. La semilla está restringida a destinos locales y requiere `POSTVENTA_DEMO_DATA=true`; Docker activa ese modo de demostración explícitamente.

## Reglas y respuestas

- Registro: compra existente, uno a cien detalles distintos pertenecientes a ella, identificadores enteros positivos, tipo definido y motivo obligatorio de hasta 2000 caracteres. Cliente, ID y estado no los impone el navegador.
- Clasificación: el tipo se selecciona al registrar, se almacena y se consulta en listado/detalle. No se requiere una funcionalidad adicional de reclasificación.
- Estados: Abierto → En revisión o Rechazado; En revisión → Aprobado, Rechazado o Cerrado; Aprobado → Cerrado. Rechazado y Cerrado son terminales.
- Evaluación: aprobar o rechazar persiste el resultado en el caso y en su historial. Rechazar exige una nota con el motivo. Un rechazo impide volver a revisión, aprobar o avanzar el caso.
- Resolución: texto obligatorio de hasta 4000 caracteres, una sola vez, cuando el caso esté Cerrado o Rechazado. La resolución documenta la atención; no procesa pagos ni movimientos de inventario.
- Escrituras: las operaciones sobre un mismo caso se serializan en PostgreSQL; los errores revierten la transacción.
- HTTP: 400 ante datos o transiciones inválidos; 404 para referencias inexistentes; 409 si ya existe resolución; 503 ante indisponibilidad de persistencia. Los mensajes se muestran en español sin detalles internos del motor.

El registro inicial del caso selecciona líneas compradas (mínimo una, máximo cien, sin duplicados). La cantidad y los antecedentes específicos de la devolución se ingresan después de aprobar el caso, mediante HU-06.

## Desarrollo y pruebas

Requisitos fuera de Docker: Node.js 20 o superior, npm 10 o superior y PostgreSQL 15 o superior. Instalar con `npm ci --prefix backend` y `npm ci --prefix frontend`. Configurar los `.env` de ambas aplicaciones según sus ejemplos; no versionar secretos.

Para preparar una base **local de demostración** desde backend: configurar `DATABASE_*` y `POSTVENTA_DEMO_DATA=true`, ejecutar `npm run demo:prepare`, `npm run migration:run`, `npm run demo:seed`, y luego `npm run start:dev`. En Neon se usa el script de integración de la guía de persistencia. `synchronize` permanece desactivado.

```sh
npm run build --prefix backend
npm run build --prefix frontend
npm run lint:check --prefix backend
npm run lint --prefix frontend
npm test --prefix backend -- --runInBand
npm test --prefix frontend -- --run
```

Las pruebas de PostgreSQL requieren `POSTVENTA_TEST_DATABASE_URL` apuntando a una base exclusiva cuyo nombre termine en `_test`. Sin ella se omiten; una ejecución sin fallos con pruebas omitidas no acredita persistencia. Las suites crean y eliminan únicamente sus esquemas temporales. El script original `lint` del backend modifica archivos: para comprobar usar `lint:check`.

## Organización

- `backend/src/requests/`: registro y adaptador de lectura de compras.
- `backend/src/cases/`: consultas, reglas de evaluación, cambios de estado, historial y resolución.
- `backend/src/returns/`: registro y consulta de devoluciones HU-06.
- `backend/src/database/`: conexión y migraciones versionadas; ejecutor protegido de datos demo.
- `backend/database/demo/`: SQL de casos ficticios.
- `backend/test/`: pruebas HTTP, transaccionales, concurrencia y datos iniciales.
- `frontend/src/requests/`: formulario de registro.
- `frontend/src/cases/`: listado, detalle y formularios de gestión.
- `frontend/src/returns/`: formulario y consulta de devoluciones HU-06.
- `backend/src/powerbi/`: endpoint protegido de configuración de Power BI Embedded.
- `frontend/src/modules/postventa/pages/IndicadoresPostventa.tsx`: pestaña del informe de Postventa.
- `frontend/test/`: pruebas de interacción y navegación.
- `compose.yaml`: servicios del ERP. El target `app` del backend inicia el servidor compilado.
- `shared-schema.sql`: maestros mínimos ficticios, inserciones repetibles sin sobrescribir filas existentes.

Cada carpeta incluye documentación de sus archivos y conexiones.

## Comprobación para la demostración

Se dispone de formulario de registro, listado de consulta y formularios de gestión conectados a la API. Para mostrar el flujo parcial: registrar un caso, abrirlo en Solicitudes, pasar a En revisión, aprobar o rechazar con motivo, consultar el historial y registrar la resolución en un estado terminal.

La exposición del flujo en clase es una actividad del equipo; no se considera realizada por disponer del código. La integración remota con el ERP del curso debe validarse con los demás grupos. Para la demostración se requiere una sesión de RRHH. Inventario registra la recepción física y Finanzas informa su decisión sobre el reembolso.

## Pruebas reproducibles con Docker

Con el `.env` local preparado:

```sh
npm run test:docker:backend
npm run test:docker:frontend
npm run test:docker:down
```

`compose.test.yaml` utiliza una red interna y PostgreSQL efímero sin puertos ni volumen persistente. No modifica el volumen de desarrollo. El comando de cierre elimina únicamente los contenedores y red del proyecto de pruebas `postventa-tests`.

## Archivos de entorno y preparación

- `backend/.env.example` y `frontend/.env.example`: plantillas por servicio; completar copias privadas y no versionarlas.
- `compose.yaml`: Compose central del ERP. Requiere los repositorios hermanos y los secretos `JWT_SECRET` y `POSTVENTA_RRHH_MODULE_API_KEY` en el entorno privado de Compose.
- `compose.test.yaml`: servicios de prueba de backend/frontend y base exclusiva con almacenamiento temporal.
- `backend/src/database/database-options.ts`: configuración común para servidor y migraciones; `DATABASE_SSL=false` para Docker local. El certificado se verifica cuando se activa SSL.
- `backend/Dockerfile` y `frontend/Dockerfile`: target `app` para desarrollo y target `test` para verificación. Sus `.dockerignore` excluyen secretos y resultados locales.

`npm run lint` en la raíz es una comprobación sin modificación automática. El comando original `backend/npm run lint` conserva `--fix`; para comprobar backend directamente usar `npm run lint:check`.

## Solicitud de reembolso — HU-10

En el detalle de un caso, abrir Consultar reembolso. Si está Aprobado y no tiene solicitud, ingresar un monto entero positivo en CLP y registrar. Se guardan el importe, el vínculo con el caso y el estado Pendiente; compra y cliente se obtienen del caso. Se permite una solicitud por caso, conforme al modelo ER.

Los casos ficticios 100013 y 100017 están aprobados y permiten probar un registro nuevo. Los casos 200001–200010 permiten consultar ejemplos ya registrados. Finanzas puede informar su decisión final mediante `POST /api/postventa/reembolsos/:id_reembolso/notificacion-finanzas`, autenticado con `FINANCE_CALLBACK_TOKEN`, usando `aprobado` o `rechazado`; el callback no confirma un desembolso ni altera el estado del caso.

API: GET/POST `/postventa/solicitudes/:id/reembolsos`, POST con `{"amount":"1500"}`. Las respuestas contienen ID de solicitud, caso, compra, cliente, monto como texto, estado y fecha. No se admiten referencias ni estado impuestos por el navegador.

- `backend/src/refunds/`: servicio, entidad, DTO, lectura y controlador; documentación de errores y reglas en su README.
- `backend/test/refunds/`: pruebas HTTP, PostgreSQL, concurrencia y errores.
- `frontend/src/refunds/`: sección, estado de formulario, cliente HTTP y estilos.
- `backend/database/demo/refunds.sql`: diez solicitudes ficticias y sus antecedentes.

Después de guardar la solicitud, Postventa publica `postventa/reembolso.solicitado` v1. La respuesta incluye `envioFinanzas` (`enviado`, `pendiente` o `no_configurado`). Un fallo de envío conserva el registro. Jefatura puede reenviarlo por `POST /postventa/solicitudes/:id/reembolsos/enviar-finanzas` mientras el reembolso esté Pendiente. El puente de Finanzas consulta `GET /api/postventa/reembolsos/:id_reembolso` sin credenciales. Consulta la [guía de reembolsos](backend/src/refunds/README.md).


## Registro de devolución — HU-06

En el detalle de un caso, abrir **Consultar devolución**. Si está Aprobado y no tiene devolución, seleccionar una línea asociada al caso, ingresar cantidad positiva, fecha y motivo, y registrar. Para una prueba manual se puede usar el caso ficticio aprobado **100013**; consultar los productos y sus unidades restantes antes de registrar. Los casos **300001–300010** permiten consultar devoluciones ya guardadas.

Se permite una devolución de un producto por caso, conforme al diagrama ER. El producto se deriva de la línea original. La cantidad acumulada de devoluciones de esa línea, incluso desde casos distintos, no puede superar lo comprado. La fecha se guarda sin zona horaria y el motivo es obligatorio. La consulta sigue disponible tras cerrar el caso. Registrar no modifica el estado del caso, no ejecuta un reembolso ni actualiza stock.

API GET/POST `/postventa/solicitudes/:id/devoluciones`. POST: `{"purchaseItemId":30,"quantity":1,"returnDate":"2026-11-14","reason":"Piezas faltantes"}`. GET devuelve `{returns, products, warehouse, reception}`; ver contratos, funciones y límites en `backend/src/returns/README.md` y `frontend/src/returns/README.md`.

Postventa consulta la recepción mediante los movimientos `DEVOLUCION` y `AJUSTE` asociados a `id_devolucion`. Inventario registra esos movimientos.

Pruebas específicas: `npm test --prefix backend -- --runInBand test/returns` y `npm test --prefix frontend -- --run test/returns.test.tsx test/return-validation.test.ts`. Las pruebas de base requieren el destino local exclusivo descrito anteriormente.

## Identidad visual

La interfaz de Postventa utiliza la marca LesGo, cabecera roja con remate de bloques, logotipo amarillo, fuentes y controles coherentes con E-commerce y Compras. Incluye registro, listado, gestión de casos, devoluciones y reembolsos. La navegación y las funciones existentes se conservan. Ver `frontend/src/layout/README.md` y `frontend/src/styles/README.md` para componentes, tokens y comportamiento adaptable.

## Indicadores Power BI

La pestaña `#/indicadores` permite a Jefatura, Analista y Asistente consultar el informe mediante Power BI Embedded (App owns data). El endpoint autenticado `GET /powerbi/postventa/embed-config` usa un service principal en el backend para consultar el informe y generar un embed token de solo lectura; el secreto de cliente nunca se expone al frontend. Configurar `POWERBI_TENANT_ID`, `POWERBI_CLIENT_ID`, `POWERBI_CLIENT_SECRET`, `POWERBI_WORKSPACE_ID` y `POWERBI_REPORT_ID` en el entorno privado del backend. La aplicación de Microsoft Entra debe estar autorizada en el tenant de Power BI y tener acceso al workspace e informe; la configuración del tenant debe permitir que service principals usen las API de Power BI. Sin esa configuración la página presenta el error del servicio, no datos ficticios.

## Información para indicadores — HU-18

Las migraciones locales y el script de integración de Neon preparan `postventa_datos_kpi`, una fuente de lectura con una fila por caso: tipo, estados, fechas de registro/revisión/decisión/término, resultado final y antecedentes de devolución/reembolso. Separa cierre de fecha de documentación de la resolución y muestra observaciones cuando faltan datos históricos, sin inventarlos. Los instantes nuevos del historial y de la resolución se registran con el reloj de PostgreSQL.

Aplicar con `npm run migration:run` en local o con el script de integración en Neon. Consultar `SELECT * FROM public.postventa_datos_kpi ORDER BY id_reclamo;` en local. En Neon, usar `postventa.postventa_datos_kpi`. Una resolución guardada desde el formulario existente se refleja automáticamente en la vista. Para revisar incompletos: `SELECT id_reclamo, observaciones_datos FROM public.postventa_datos_kpi WHERE NOT datos_completos;`.

Diccionario y semántica de fechas: `backend/src/database/KPI_SOURCE.md`. Pruebas: `npm test --prefix backend -- --runInBand test/metrics`, con PostgreSQL local exclusivo de pruebas. La vista no es un dashboard ni calcula tasas o promedios: eso pertenece a HU-19.

## Validación de cambios e integraciones

El cierre de un cambio requiere reemplazo registrado y evidencia asociada al pedido original, sin igualar su ID con el de venta. `POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED` permanece desactivada por defecto hasta confirmar el contrato con Inventario. La disponibilidad reportada ya excluye reservas; no se descuentan nuevamente.

Las pruebas locales no acreditan por sí solas la adaptación de nombres a la base compartida, el despacho real, un pago ejecutado ni el contenido del informe Power BI. Consulta la guía de Neon para preparar el ERP.
