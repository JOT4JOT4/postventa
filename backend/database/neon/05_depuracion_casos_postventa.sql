-- Depura casos de Postventa, corrige motivos de devolución y completa la carga de reclamos.
-- Antes de ejecutar, respalda el esquema con pg_dump -n postventa.
-- Ejecuta con psql -v ON_ERROR_STOP=1 -f backend/database/neon/05_depuracion_casos_postventa.sql.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL search_path = postventa, public;
SET LOCAL TIME ZONE INTERVAL '-03:00' HOUR TO MINUTE;

LOCK TABLE postventa.reclamo, postventa.cambio_producto, postventa.reembolso,
  postventa.devolucion, postventa.resolucion, postventa.historial,
  postventa.registro_producto, postventa.registro IN SHARE ROW EXCLUSIVE MODE;

DO $depuracion$
DECLARE
  casos integer[] := ARRAY[1,2,3,5,6,7,8,9,10,25,26,27,28,29,30,31];
  tabla text;
  eliminadas bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM postventa.devolucion d
    JOIN inventario.inv_movimiento m USING (id_devolucion) WHERE d.id_reclamo=ANY(casos)) THEN
    RAISE EXCEPTION 'Inventario referencia una devolución de los casos que se deben eliminar.';
  END IF;
  FOREACH tabla IN ARRAY ARRAY['cambio_producto','reembolso','devolucion','resolucion',
    'historial','registro_producto','registro','reclamo'] LOOP
    EXECUTE format('DELETE FROM postventa.%I WHERE id_reclamo=ANY($1)',tabla) USING casos;
    GET DIAGNOSTICS eliminadas = ROW_COUNT;
    RAISE NOTICE 'Postventa.%, filas eliminadas: %',tabla,eliminadas;
  END LOOP;
END; $depuracion$;

UPDATE postventa.reclamo r SET motivo=revision.motivo
FROM (VALUES
  (12,'Al armar el Downtown me faltaron las piezas que sostienen el toldo del local.'),
  (13,'La caja de The City Tower llegó con la tapa rajada y un costado aplastado.'),
  (14,'Conté las piezas con el listado de Main Square y faltan varias losetas de la plaza.'),
  (15,'Abrí la bolsa sellada de The City Tower y los conectores de la escalera venían deformados.'),
  (16,'Pedí The City Tower, pero en el paquete venía un set de un auto.'),
  (17,'No venían las ruedas chicas de uno de los vagones del Explorer Train.'),
  (18,'Recibí el Explorer Train con el cartón abierto en la esquina y la caja hundida.'),
  (19,'Al revisar el listado del Freight Train vi que faltaban las placas para armar un contenedor.'),
  (20,'Las bisagras del Heartlake City Community Center venían partidas dentro de una bolsa que seguía sellada.'),
  (21,'Compré la Avengers Tower y al abrir el despacho encontré una caja del Quinjet.'),
  (22,'El Helicarrier venía sin las piezas angostas que forman el borde de la cubierta.'),
  (23,'La caja del Republic Gunship llegó con el fondo abierto y el cartón rasgado.'),
  (24,'Revisé el listado de Main Square y no están todas las piezas del puesto de comida.')
) AS revision(id_reclamo,motivo)
WHERE r.id_reclamo=revision.id_reclamo AND r.motivo LIKE 'Solicitud de devolución #%';

UPDATE postventa.reclamo r SET descripcion=revision.descripcion
FROM (VALUES
  (12,'El cliente adjuntó foto del local armado sin el toldo.'),
  (13,'El daño se informó al momento de recibir el despacho.'),
  (14,'Faltantes confirmados contra el listado de piezas del manual.'),
  (15,'La bolsa venía cerrada, por lo que se descarta pérdida durante el armado.'),
  (16,'El set recibido no corresponde al pedido.'),
  (17,'El vagón no se puede armar completo sin las ruedas.'),
  (18,'La caja presenta golpe en una esquina y hundimiento lateral.'),
  (19,'El cliente revisó todas las bolsas antes de informar el faltante.'),
  (20,'Las piezas quebradas impiden montar las puertas del centro comunitario.'),
  (21,'Se recibió otro producto de la misma línea en lugar del comprado.'),
  (22,'Faltan las piezas del borde de la cubierta según el manual.'),
  (23,'El embalaje exterior no protegió la caja durante el traslado.'),
  (24,'Faltantes concentrados en la bolsa del puesto de comida.')
) AS revision(id_reclamo,descripcion)
WHERE r.id_reclamo=revision.id_reclamo AND r.descripcion LIKE 'Caso aprobado de prueba%';

UPDATE postventa.historial SET nota='Registro inicial de solicitud'
WHERE nota='Registro inicial de prueba';
UPDATE postventa.historial SET nota='No se aceptan devoluciones por cambio de opinión una vez abierto el set.'
WHERE nota='no aceptamos devoluciones (prueba de nota)';

DO $carga$
DECLARE
  caso record;
  reclamo_id integer;
  cliente_id integer;
  empleado_id text;
  empleado_nombre text;
  inicio timestamptz;
  tope numeric;
BEGIN
  IF (SELECT count(*) FROM postventa.reclamo)>=100 THEN RETURN; END IF;
  SELECT id_empleado::text, nombre || ' ' || apellido INTO STRICT empleado_id,empleado_nombre
  FROM rrhh.empleado WHERE id_empleado=645;

  FOR caso IN SELECT * FROM (VALUES
    (1,1,'2026-10-20 09:25-03','Reclamo','Cerrado','Las mesas del Downtown quedaron cojas','Las dos mesas de la terraza se ladean aunque sus piezas se ven enteras.','Con una foto del armado se ubicaron los soportes cruzados y las mesas quedaron firmes.',NULL),
    (2,3,'2026-10-23 10:05-03','Reclamo','Abierto','El reloj de la plaza no sujeta las manecillas','Las manecillas se salen del eje al levantar el letrero del reloj.',NULL,NULL),
    (3,4,'2026-10-27 09:50-03','Cambio','En revisión','Consulta por cambiar la torre por un edificio más bajo','Compré The City Tower para una vitrina y el techo queda muy cerca del vidrio. La caja está sellada.',NULL,NULL),
    (4,5,'2026-11-03 10:40-03','Reembolso','Aprobado','Faltó el abono por la diferencia de precio de la torre','La sucursal confirmó que correspondía devolver parte del valor porque en caja se aplicó un precio distinto al ofrecido.',NULL,7500),
    (5,7,'2026-11-06 09:45-03','Devolución','En revisión','Quiero devolver el tren porque la caja se humedeció en el traslado','El cartón quedó blando por debajo. Mandé fotos de cómo llegó y dejé las bolsas cerradas.',NULL,NULL),
    (6,8,'2026-11-12 10:30-03','Reembolso','Aprobado','El descuento por pagar con débito quedó a medias','La tienda revisó la boleta del Freight Train y confirmó cuánto faltó descontar.',NULL,5200),
    (7,9,'2026-11-16 09:10-03','Reclamo','Cerrado','La puerta de la azotea topa con una jardinera','En el centro comunitario la puerta abre poquito y queda trabada contra una maceta.','Se compartió una foto de la terraza armada y el cliente pudo mover la jardinera a su encaje.',NULL),
    (7,10,'2026-11-18 10:25-03','Cambio','Rechazado','Pide canjear la Avengers Tower por un castillo sin llevar la caja','El cliente presentó la boleta y fotos del set. Indicó que ya lo había vendido armado.','No se autorizó el cambio porque el cliente ya no tenía el set para entregarlo.',NULL),
    (8,11,'2026-11-24 09:35-03','Reclamo','En revisión','La cubierta del Helicarrier se levanta al moverlo','El panel queda agarrado de un solo lado. El cliente enviará una foto de la unión por debajo.',NULL,NULL),
    (9,12,'2026-11-26 10:55-03','Reembolso','Rechazado','Pide recuperar el costo del flete de la vitrina','El cliente adjuntó un recibo de transporte para la vitrina donde exhibirá el Republic Gunship.','El flete reclamado corresponde a la vitrina y fue contratado aparte de la compra del set.',NULL),
    (10,13,'2026-12-01 09:15-03','Devolución','Abierto','Necesito devolver la plaza que quedó en el local','Compré Main Square por internet y todavía no la retiro. Quisiera saber cómo cancelar esa compra.',NULL,NULL),
    (1,2,'2026-12-03 10:15-03','Cambio','Aprobado','Prefiere cambiar la torre por un set de vehículos','El regalo sigue envuelto. Se autorizó que lleve la caja al mesón para revisar el cambio.',NULL,NULL),
    (4,6,'2026-12-07 09:55-03','Reclamo','Cerrado','El remolque del Explorer Train roza con la rampa','Al pasar por el cruce, el remolque se queda pegado en el borde de la subida.','El cliente ajustó la altura de la rampa con la guía de armado y el remolque pasó sin rozar.',NULL),
    (9,12,'2026-12-09 10:10-03','Devolución','Abierto','Quedó sin destinatario el Republic Gunship','Era un regalo de curso y se cambió el acuerdo de compra. Tengo la nave con los sellos puestos.',NULL,NULL)
  ) AS lista(compra,linea,fecha,tipo,estado,motivo,descripcion,resultado,monto)
  ORDER BY lista.fecha LOOP
    inicio := caso.fecha::timestamptz;
    SELECT c.id_cliente,d.precio_unitario*d.cantidad INTO STRICT cliente_id,tope
    FROM postventa.erp_compra c
    JOIN ecommerce_ventas.ecom_pedido p ON p.id_pedido=c.id_compra
    JOIN ecommerce_ventas.ecom_detalle_pedido d ON d.id_pedido=c.id_compra
    WHERE c.id_compra=caso.compra AND d.id_detalle_ped=caso.linea AND inicio::date>p.fecha_pedido;
    IF caso.monto IS NOT NULL AND (tope IS NULL OR caso.monto<=0 OR caso.monto>tope) THEN
      RAISE EXCEPTION 'Monto fuera del tope para la línea %.',caso.linea;
    END IF;
    IF EXISTS (SELECT 1 FROM postventa.reclamo WHERE motivo=caso.motivo) THEN
      RAISE EXCEPTION 'Ya existe un reclamo con el motivo de la carga: %',caso.motivo;
    END IF;
    INSERT INTO postventa.reclamo (id_venta,id_cliente,motivo,estado,descripcion)
    VALUES (caso.compra,cliente_id,caso.motivo,caso.estado,caso.descripcion) RETURNING id_reclamo INTO reclamo_id;
    INSERT INTO postventa.registro (id_reclamo,tipo,fecha_registro) VALUES (reclamo_id,caso.tipo,inicio);
    INSERT INTO postventa.registro_producto (id_reclamo,id_detalle_ped) VALUES (reclamo_id,caso.linea);
    INSERT INTO postventa.historial (id_reclamo,estado_anterior,estado_nuevo,fecha_cambio,nota,usuario_id,usuario_nombre)
    SELECT reclamo_id,anterior,nuevo,fecha,nota,empleado_id,empleado_nombre FROM (VALUES
      (1,NULL,'Abierto',inicio,NULL,true),
      (2,'Abierto','En revisión',inicio+interval '2 hours',NULL,caso.estado<>'Abierto'),
      (3,'En revisión',caso.estado,inicio+interval '5 hours',CASE WHEN caso.estado='Rechazado' THEN caso.resultado END,
        caso.estado IN ('Aprobado','Cerrado','Rechazado'))
    ) AS eventos(orden,anterior,nuevo,fecha,nota,aplica) WHERE aplica ORDER BY orden;
    IF caso.resultado IS NOT NULL THEN
      INSERT INTO postventa.resolucion (id_reclamo,resolucion,fecha_resolucion)
      VALUES (reclamo_id,caso.resultado,inicio+interval '5 hours 25 minutes');
    END IF;
    IF caso.monto IS NOT NULL THEN
      INSERT INTO postventa.reembolso (id_reclamo,monto_reembolsado,estado,fecha_solicitud)
      VALUES (reclamo_id,caso.monto,'Pendiente',inicio+interval '5 hours 50 minutes');
    END IF;
  END LOOP;
END; $carga$;

DO $verificacion$
DECLARE
  incompletos integer[];
BEGIN
  IF (SELECT count(*) FROM postventa.reclamo)<100 OR (SELECT count(*) FROM postventa.resolucion)<10
    OR (SELECT count(*) FROM postventa.reembolso)<10 THEN RAISE EXCEPTION 'No se alcanzaron los totales requeridos.'; END IF;
  SELECT array_agg(r.id_reclamo ORDER BY r.id_reclamo) INTO incompletos
  FROM postventa.reclamo r LEFT JOIN postventa.postventa_datos_kpi k USING (id_reclamo)
  WHERE k.datos_completos IS NOT TRUE;
  IF incompletos IS NOT NULL THEN RAISE EXCEPTION 'Casos con datos KPI incompletos: %',incompletos; END IF;
  IF EXISTS (SELECT 1 FROM postventa.devolucion d JOIN ecommerce_ventas.ecom_detalle_pedido l USING (id_detalle_ped)
    GROUP BY l.id_detalle_ped,l.cantidad HAVING sum(d.cantidad)>l.cantidad) THEN
    RAISE EXCEPTION 'Hay líneas con más unidades devueltas que compradas.';
  END IF;
  IF EXISTS (SELECT 1 FROM postventa.registro g JOIN postventa.reclamo r USING (id_reclamo)
    JOIN ecommerce_ventas.ecom_pedido p ON p.id_pedido=r.id_venta WHERE g.fecha_registro::date<p.fecha_pedido) THEN
    RAISE EXCEPTION 'Hay registros anteriores a la fecha de su pedido.';
  END IF;
  IF EXISTS (SELECT 1 FROM postventa.reclamo WHERE motivo LIKE '%Solicitud de devolución #%') THEN
    RAISE EXCEPTION 'Quedan reclamos con motivos de devolución numerados.';
  END IF;
  IF EXISTS (SELECT 1 FROM postventa.reclamo WHERE motivo ~* 'prueba' OR descripcion ~* 'prueba')
    OR EXISTS (SELECT 1 FROM postventa.historial WHERE nota ~* 'prueba') THEN
    RAISE EXCEPTION 'Quedan textos de registros de prueba.';
  END IF;
END; $verificacion$;
COMMIT;
