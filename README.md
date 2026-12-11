# Módulo de Postventa

Aplicación React y TypeScript con API NestJS, TypeORM y PostgreSQL. Implementa el registro y clasificación inicial de solicitudes, consulta de casos, gestión de reclamos, evaluación mediante estados, historial y resolución final. Incluye el MVP del Sprint 2, el registro de solicitudes de reembolso HU-10 y el registro de devoluciones HU-06.

El registro local consulta `venta → pedido → cliente` y `detalle_pedido → inv_producto`. Deriva el cliente desde la compra y verifica que los productos seleccionados pertenezcan a ella. Guarda el caso en `reclamo`, su tipo y fecha en `postventa_registro`, y sus productos en `postventa_registro_producto`. El historial inicial se guarda en la misma transacción. Los tipos son Reclamo, Cambio, Devolución y Reembolso; el estado inicial es Abierto.

## Inicio local con Docker

1. Define en el entorno privado de Compose `JWT_SECRET` (secreto de al menos 32
   bytes compartido con RRHH) y `POSTVENTA_RRHH_MODULE_API_KEY`. Configura esta
   última también en RRHH como `MODULE_API_KEYS.postventa`; no guardes valores
   reales en plantillas ni en Git.
2. Ejecutar `docker compose up --build -d`.
3. Abrir `http://localhost:5173`. La API está en `http://localhost:3001`.
4. Consultar una venta de demostración entre **10 y 19**, seleccionar productos, tipo y motivo, y registrar.
5. Abrir **Solicitudes**, entrar al detalle y probar descripción, revisión, evaluación, historial y resolución final.

Docker prepara maestros mínimos ficticios, aplica las migraciones y carga casos ficticios. No depende de recibir una conexión remota de otros grupos para esta demostración. El adaptador de la aplicación sí consulta PostgreSQL y valida las relaciones; no fabrica compras ante una consulta fallida.

La secuencia también se ejecuta con el volumen existente. **No es necesario ejecutar `docker compose down -v`.** La carga conserva filas existentes y no duplica casos. Para detener los servicios conservando los datos, usar `docker compose down`.

`POSTVENTA_API_PORT` y `POSTVENTA_WEB_PORT` permiten cambiar puertos desde `.env`. Se publican solo en la interfaz local; PostgreSQL no expone puerto al equipo. Docker utiliza una base llamada `postventa` y el modelo local de las migraciones. Las entidades no fijan el esquema `postventa` del ERP. No acredita conexión con Neon.

## Acceso desde el login unificado

Postventa recibe el JWT HS256 del portal RRHH en `#token=<JWT>`, lo almacena en la
sesión del navegador y elimina el fragmento inmediatamente. Toda llamada API usa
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
| postventa_registro | 40 |
| postventa_registro_producto | 40 |
| postventa_historial | 109 |
| postventa_resolucion | 10 |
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

Para preparar una base **local de demostración** desde backend: configurar `DATABASE_*` y `POSTVENTA_DEMO_DATA=true`, ejecutar `npm run demo:prepare`, `npm run migration:run`, `npm run demo:seed`, y luego `npm run start:dev`. La adaptación al esquema compartido sigue pendiente. Estas migraciones describen el MVP local: no aplicarlas al ERP real sin revisar y acordar antes las referencias y la migración objetivo. `synchronize` permanece desactivado.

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
- `compose.yaml`: entorno local reproducible; `backend/Dockerfile` incluye el ejecutor y SQL demo; el frontend conserva su entorno Vite.
- `shared-schema.sql`: maestros mínimos ficticios, inserciones repetibles sin sobrescribir filas existentes.

Cada carpeta incluye documentación de sus archivos y conexiones.

## Comprobación para la demostración

Se dispone de formulario de registro, listado de consulta y formularios de gestión conectados a la API. Para mostrar el flujo parcial: registrar un caso, abrirlo en Solicitudes, pasar a En revisión, aprobar o rechazar con motivo, consultar el historial y registrar la resolución en un estado terminal.

La exposición del flujo en clase es una actividad del equipo; no se considera realizada por disponer del código. La integración remota con el ERP del curso debe validarse con los demás grupos. Autenticación/permisos, recepción física y movimientos de stock, ejecución de cambios o pagos, indicadores y dashboards mantienen su alcance separado de HU-06 y HU-10.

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

En el detalle de un caso, abrir Consultar reembolso. Si está Aprobado y no tiene solicitud, ingresar un monto positivo sin separador de miles y registrar. Se guardan el importe, el vínculo con el caso y el estado Pendiente; compra y cliente se obtienen del caso. Se permite una solicitud por caso, conforme al modelo ER.

Los casos ficticios 100013 y 100017 están aprobados y permiten probar un registro nuevo. Los casos 200001–200010 permiten consultar ejemplos ya registrados. Finanzas puede informar su decisión final mediante `POST /api/postventa/reembolsos/:id_reembolso/notificacion-finanzas`, autenticado con `FINANCE_CALLBACK_TOKEN`, usando `aprobado` o `rechazado`; el callback no confirma un desembolso ni altera el estado del caso.

API: GET/POST `/postventa/solicitudes/:id/reembolsos`, POST con `{"amount":"1500.25"}`. Las respuestas contienen ID de solicitud, caso, compra, cliente, monto decimal como texto, estado y fecha. No se admiten referencias ni estado impuestos por el navegador.

- `backend/src/refunds/`: servicio, entidad, DTO, lectura y controlador; documentación de errores y reglas en su README.
- `backend/test/refunds/`: pruebas HTTP, PostgreSQL, concurrencia y errores.
- `frontend/src/refunds/`: sección, estado de formulario, cliente HTTP y estilos.
- `backend/database/demo/refunds.sql`: diez solicitudes ficticias y sus antecedentes.

Las migraciones de reembolsos crean y extienden únicamente tablas locales. No se llama desde Postventa a una API de Finanzas; su respuesta llega al callback autenticado descrito arriba.


## Registro de devolución — HU-06

En el detalle de un caso, abrir **Consultar devolución**. Si está Aprobado y no tiene devolución, seleccionar una línea asociada al caso, ingresar cantidad positiva, fecha y motivo, y registrar. Para una prueba manual se puede usar el caso ficticio aprobado **100013**; consultar los productos y sus unidades restantes antes de registrar. Los casos **300001–300010** permiten consultar devoluciones ya guardadas.

Se permite una devolución de un producto por caso, conforme al diagrama ER. El producto se deriva de la línea original. La cantidad acumulada de devoluciones de esa línea, incluso desde casos distintos, no puede superar lo comprado. La fecha se guarda sin zona horaria y el motivo es obligatorio. La consulta sigue disponible tras cerrar el caso. Registrar no modifica el estado del caso, no ejecuta un reembolso ni actualiza stock.

API GET/POST `/postventa/solicitudes/:id/devoluciones`. POST: `{"purchaseItemId":30,"quantity":1,"returnDate":"2026-11-14","reason":"Piezas faltantes"}`. GET devuelve `{returns, products}`; ver contratos, funciones y límites en `backend/src/returns/README.md` y `frontend/src/returns/README.md`.

La nueva migración crea solo `devolucion` y debe aplicarse antes de usar la API. La fuente local de compras añade cantidades ficticias para probar la validación. No se migró la base oficial ni se implementaron contratos de recepción física, bodega o movimientos con Inventario/Logística.

Pruebas específicas: `npm test --prefix backend -- --runInBand test/returns` y `npm test --prefix frontend -- --run test/returns.test.tsx test/return-validation.test.ts`. Las pruebas de base requieren el destino local exclusivo descrito anteriormente.

## Identidad visual

La interfaz de Postventa utiliza la marca LesGo, cabecera roja con remate de bloques, logotipo amarillo, fuentes y controles coherentes con E-commerce y Compras. Incluye registro, listado, gestión de casos, devoluciones y reembolsos. La navegación y las funciones existentes se conservan. Ver `frontend/src/layout/README.md` y `frontend/src/styles/README.md` para componentes, tokens y comportamiento adaptable.

## Indicadores Power BI

La pestaña `#/indicadores` permite a Jefatura, Analista y Asistente consultar el informe mediante Power BI Embedded (App owns data). El endpoint autenticado `GET /powerbi/postventa/embed-config` usa un service principal en el backend para consultar el informe y generar un embed token de solo lectura; el secreto de cliente nunca se expone al frontend. Configurar `POWERBI_TENANT_ID`, `POWERBI_CLIENT_ID`, `POWERBI_CLIENT_SECRET`, `POWERBI_WORKSPACE_ID` y `POWERBI_REPORT_ID` en el entorno privado del backend. La aplicación de Microsoft Entra debe estar autorizada en el tenant de Power BI y tener acceso al workspace e informe; la configuración del tenant debe permitir que service principals usen las API de Power BI. Sin esa configuración la página presenta el error del servicio, no datos ficticios.

## Información para indicadores — HU-18

La migración nueva `1796688000000-CreateKpiSource.ts` prepara `postventa_datos_kpi`, una fuente de lectura con una fila por caso: tipo, estados, fechas de registro/revisión/decisión/término, resultado final y antecedentes de devolución/reembolso. Separa cierre de fecha de documentación de la resolución y muestra observaciones cuando faltan datos históricos, sin inventarlos. Los instantes nuevos del historial y de la resolución se registran con el reloj de PostgreSQL.

Aplicar con `npm run migration:run` desde backend en el entorno local configurado; Docker lo hace al iniciar. Consultar `SELECT * FROM public.postventa_datos_kpi ORDER BY id_reclamo;` usando el esquema correspondiente. Una resolución guardada desde el formulario existente se refleja automáticamente en la vista. Para revisar incompletos: `SELECT id_reclamo, observaciones_datos FROM public.postventa_datos_kpi WHERE NOT datos_completos;`.

Diccionario y semántica de fechas: `backend/src/database/KPI_SOURCE.md`. Pruebas: `npm test --prefix backend -- --runInBand test/metrics`, con PostgreSQL local exclusivo de pruebas. La vista no es un dashboard ni calcula tasas o promedios: eso pertenece a HU-19. No se modificaron otros módulos ni se aplicaron scripts a Neon; la adaptación del esquema compartido debe validarse antes de usar ese entorno.
