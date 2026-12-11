-- Carga casos de Postventa y completa el historial inicial de los casos 3 a 11.
-- Antes de ejecutar, respalda el esquema con pg_dump -n postventa.
-- Ejecuta con psql -v ON_ERROR_STOP=1 -f backend/database/neon/04_carga_datos_postventa.sql.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL search_path = postventa, public;
SET LOCAL TIME ZONE INTERVAL '-03:00' HOUR TO MINUTE;
LOCK TABLE postventa.reclamo, postventa.historial IN SHARE ROW EXCLUSIVE MODE;
-- La vista KPI lee por ID de historial; los eventos iniciales deben preceder a los existentes.
INSERT INTO postventa.historial (id_historial,id_reclamo,estado_anterior,estado_nuevo,fecha_cambio)
SELECT limite.id_base - row_number() OVER (ORDER BY r.id_reclamo), r.id_reclamo,NULL,'Abierto',r.fecha_registro
FROM postventa.registro r CROSS JOIN (SELECT least(coalesce(min(id_historial),0),0) AS id_base FROM postventa.historial) limite
WHERE r.id_reclamo BETWEEN 3 AND 11 AND NOT EXISTS (
  SELECT 1 FROM postventa.historial h WHERE h.id_reclamo=r.id_reclamo AND h.estado_anterior IS NULL AND h.estado_nuevo='Abierto'
);
DO $carga$
DECLARE
  caso record;
  reclamo_id integer;
  cliente_id integer;
  empleado_id text;
  empleado_nombre text;
  dias date[];
BEGIN
  IF (SELECT count(*) FROM postventa.reclamo) >= 100 THEN RAISE NOTICE 'Se omite la carga de casos nuevos.'; RETURN; END IF;
  IF to_regclass('rrhh.empleado') IS NOT NULL THEN
    EXECUTE 'SELECT id_empleado::text, nombre || '' '' || apellido FROM rrhh.empleado WHERE id_empleado=645'
      INTO empleado_id, empleado_nombre;
  END IF;
  FOR caso IN SELECT * FROM (VALUES
    (1,1,'2026-10-15 09:40-03','Reclamo','Cerrado','Faltan dos baldosas grises','El cruce del Downtown quedó con dos espacios vacíos en la vereda.','El cliente recibió las baldosas de repuesto y terminó la vereda.',NULL),
    (1,2,'2026-10-16 11:15-03','Reclamo','Cerrado','Cuadernillo sin páginas centrales','La guía de la torre salta del paso 76 al 93.','Se envió el tramo de la guía y se confirmó que correspondía a la edición del set.',NULL),
    (1,1,'2026-10-19 15:05-03','Reclamo','Cerrado','Puerta de la cafetería suelta','El marco venía con una pestaña quebrada y no sujeta la puerta.','La pieza se reemplazó por servicio al cliente y el local quedó armado.',NULL),
    (2,3,'2026-10-22 10:35-03','Reclamo','Cerrado','Guía del puesto de flores equivocada','El folleto del puesto muestra una base distinta de la que trae la caja.','Se compartió el instructivo de la versión que venía en la caja.',NULL),
    (2,3,'2026-10-23 16:20-03','Reclamo','Cerrado','Bolsas con numeración repetida','Las dos bolsas marcadas con el tres traen piezas diferentes.','Se identificó qué bolsa correspondía a cada tramo y el armado siguió sin faltantes.',NULL),
    (3,4,'2026-10-26 12:10-03','Reclamo','Cerrado','Ascensor trabado en el segundo piso','La cabina sube hasta la mitad y queda agarrada al riel.','Se revisó el armado por teléfono y se corrigió la orientación del riel lateral.',NULL),
    (4,6,'2026-10-30 14:50-03','Reclamo','Cerrado','Acople del vagón torcido','El vagón de pasajeros se desengancha apenas parte el tren.','El cliente confirmó que el acople enviado mantuvo el vagón en su lugar.',NULL),
    (5,7,'2026-11-02 09:55-03','Reclamo','Cerrado','Tramo curvo con un encaje roto','La curva se abre al pasar el Explorer Train.','Se entregó un tramo compatible y quedó confirmada la continuidad del circuito.',NULL),
    (6,8,'2026-11-03 13:25-03','Reclamo','Cerrado','Grúa del tren sin gancho','La bolsita de accesorios no trae el gancho chico para levantar el contenedor.','Postventa entregó el gancho en tienda y quedó confirmado el retiro.',NULL),
    (7,9,'2026-11-05 17:05-03','Reclamo','Cerrado','Hoja de adhesivos doblada','El doblez cruza el cartel de la entrada del centro comunitario.','Se mandó una lámina nueva y se confirmó su recepción.',NULL),
    (8,11,'2026-11-06 11:45-03','Reclamo','Cerrado','Falta un rotor del Helicarrier','Hay piezas para montar tres rotores y el cuarto soporte quedó vacío.','Se ubicó el rotor por código y el cliente confirmó que ajustaba al soporte.',NULL),
    (9,12,'2026-11-07 10:30-03','Reclamo','Cerrado','Cabina transparente opaca','El parabrisas de la nave venía con una marca blanca al centro.','La sucursal entregó una cabina transparente en buen estado.',NULL),
    (10,13,'2026-11-09 15:45-03','Reclamo','Cerrado','Seguimiento sin movimiento','El pedido aparece en preparación pero había llegado a la sucursal.','Se confirmó la ubicación con despacho y el cliente retiró la caja esa tarde.',NULL),
    (7,10,'2026-11-10 12:20-03','Reclamo','Cerrado','Panel azul invertido en el manual','La imagen deja el borde liso hacia adentro y el panel no engancha.','Se aclaró la orientación con una foto del montaje y el panel calzó.',NULL),
    (4,5,'2026-11-11 16:35-03','Reclamo','Cerrado','Placa del letrero cambiada de color','La pieza del letrero de la torre venía gris en vez de negra.','Se retiró en tienda la placa negra que corresponde a ese paso.',NULL),
    (1,1,'2026-11-12 11:05-03','Reclamo','Cerrado','Caja hundida por un costado','El cartón exterior llegó apretado y la esquina del set quedó marcada.','El cliente revisó el contenido, confirmó que estaba intacto y aceptó conservar la caja.',NULL),
    (2,3,'2026-11-13 14:20-03','Reclamo','Cerrado','La fuente pierde la base al levantarla','Las placas de la plaza quedan separadas en la unión central.','Con la foto del armado se ubicó la placa de unión que iba por debajo.',NULL),
    (3,4,'2026-11-14 09:50-03','Reclamo','Cerrado','Llave del techo extraviada en el embalaje','No aparece la pieza para soltar la tapa superior de la torre.','La pieza estaba en un sobre contra el lateral de la caja y el cliente la encontró.',NULL),
    (5,7,'2026-11-16 13:10-03','Reclamo','Cerrado','Control del tren sin respuesta','El tren quedó armado pero el control no lo mueve.','Se completó el emparejamiento por teléfono y el tren respondió al control.',NULL),
    (6,8,'2026-11-17 10:25-03','Reclamo','Cerrado','Calcomanía de carga ilegible','El número del contenedor quedó cortado en la impresión.','Se coordinó el retiro de otra hoja en el mesón de atención.',NULL),
    (7,9,'2026-11-18 15:30-03','Reclamo','Cerrado','Minifigura sin pelo','En el módulo de música sobra una gorra y falta el pelo indicado.','Se entregó el accesorio faltante por separado y el cliente confirmó el color.',NULL),
    (8,11,'2026-11-19 16:05-03','Reclamo','Cerrado','Soporte de exhibición desnivelado','Una pata del soporte queda más alta y la nave se mueve al tocarla.','Al invertir los dos apoyos delanteros, el soporte quedó firme sobre la mesa.',NULL),
    (9,12,'2026-11-20 12:40-03','Reclamo','Cerrado','Ala con bisagra dura','La bisagra del lado izquierdo cuesta mucho más que la otra.','El repuesto quedó instalado y el cliente confirmó que ambas alas abren igual.',NULL),
    (10,13,'2026-11-21 11:55-03','Reclamo','Cerrado','Ticket de retiro con sucursal errada','El correo manda a otro local y el pedido ya está listo.','Se corrigió el aviso de retiro y se entregó el set en la sucursal indicada al comprar.',NULL),
    (1,2,'2026-11-23 17:10-03','Reembolso','Cerrado','Creo que me cobraron dos veces la torre','La cartola mostraba dos movimientos del mismo valor durante la tarde.','El segundo movimiento era una retención que desapareció de la cartola antes de solicitar el reintegro.',NULL),
    (4,6,'2026-11-24 09:30-03','Reembolso','Cerrado','Despacho cobrado en retiro','En el correo de confirmación aparece un cargo por envío aunque fui al local.','La boleta y el cargo definitivo confirmaron que el despacho quedó descontado en caja.',NULL),
    (5,7,'2026-11-25 14:05-03','Reembolso','Cerrado','Descuento del tren no reflejado','El total que vi al pagar no coincide con el primer correo.','Se reenvió el comprobante definitivo con la rebaja aplicada y el cliente reconoció el monto.',NULL),
    (6,8,'2026-11-26 15:25-03','Reembolso','Cerrado','Cobro de envoltorio que no pedí','El detalle del carrito dejó el envoltorio marcado junto al Freight Train.','Se aclaró que el ítem figuraba a costo cero y el cliente retiró la solicitud.',NULL),
    (7,10,'2026-11-27 12:50-03','Reembolso','Cerrado','Diferencia por pago en cuotas','El primer movimiento de la tarjeta se veía más alto que la boleta.','La cartola definitiva cuadró con la boleta y el cliente confirmó que no quedaba diferencia.',NULL),
    (8,11,'2026-11-28 10:15-03','Reembolso','Cerrado','Cupón sin línea visible','En la boleta no encuentro el cupón que usé para comprar la nave.','Se revisó el desglose con el cliente y se identificó el descuento en el precio final.',NULL),
    (9,12,'2026-11-30 13:45-03','Reembolso','Cerrado','Cargo de entrega fuera del total','El aviso de entrega trae un valor de flete que no esperaba.','Se verificó que el monto era informativo y no había un cargo adicional en el comprobante.',NULL),
    (10,13,'2026-12-02 16:10-03','Reembolso','Cerrado','Precio de la plaza distinto en el correo','El mensaje de despacho trae el valor de lista en vez del precio pagado.','El abono solicitado quedó sin efecto cuando el cliente revisó el cargo y la boleta corregida.',NULL),
    (1,1,'2026-10-21 10:50-03','Reembolso','Aprobado','Cobro adicional por embalaje','Pagamos por una protección que el comprobante de retiro indica como no entregada.',NULL,3500),
    (2,3,'2026-10-27 14:30-03','Reclamo','Aprobado','Entrega express incumplida','La plaza llegó por envío normal aunque pagué la tarifa rápida.',NULL,5990),
    (3,4,'2026-10-29 12:05-03','Reembolso','Aprobado','Retiro con tarifa de despacho','Se cobró el envío y después me pidieron ir a buscar la torre al local.',NULL,4490),
    (4,6,'2026-11-04 11:40-03','Reclamo','Aprobado','Caja mojada durante la entrega','El tren funciona, pero el cartón se desarmó en una esquina y acepté quedármelo con una rebaja.',NULL,12000),
    (5,7,'2026-11-07 15:10-03','Reembolso','Aprobado','Rebaja ofrecida en el mesón','Me ofrecieron devolver una parte del precio porque el sello de la caja estaba abierto.',NULL,8000),
    (6,8,'2026-11-10 09:35-03','Reclamo','Aprobado','Manual impreso con tinta corrida','Puedo usar el manual digital, pero pedí una rebaja porque el impreso quedó ilegible.',NULL,6500),
    (7,9,'2026-11-14 16:15-03','Reembolso','Aprobado','Cupón aceptado sin descuento','El correo de pago confirma el cupón, pero el cargo salió completo.',NULL,10000),
    (8,11,'2026-11-18 12:55-03','Reclamo','Aprobado','Abolladura en caja de colección','El Helicarrier no tiene daños internos y acordamos una compensación por el embalaje.',NULL,18000),
    (9,12,'2026-11-25 10:20-03','Reembolso','Aprobado','Despacho al domicilio no realizado','El transportista devolvió la caja al local y el cliente la retiró por su cuenta.',NULL,7490),
    (10,13,'2026-12-03 15:15-03','Reclamo','Aprobado','Retiro después de la fecha prometida','La plaza llegó después del cumpleaños y la sucursal ofreció rebajar el precio.',NULL,9000),
    (7,10,'2026-12-04 11:30-03','Cambio','Aprobado','Prefiere otro set de Marvel','La torre sigue sellada y el cliente quiere consultar por un modelo más chico.',NULL,NULL),
    (5,7,'2026-12-05 13:20-03','Devolución','Aprobado','Tren recibido dos veces como regalo','El cliente pide devolver la caja comprada en el sitio y aún debe entregarla.',NULL,NULL),
    (1,2,'2026-10-17 11:25-03','Cambio','Rechazado','Canje de la torre por una nave','La torre asociada al pedido ya se entregó en otra devolución.','La línea de esa compra ya no tiene una unidad disponible para recibir.',NULL),
    (2,3,'2026-10-24 13:10-03','Devolución','Rechazado','Devolver una segunda plaza','Se solicita devolver dos cajas con el comprobante de una sola unidad.','El pedido respalda una unidad y esa devolución ya consta registrada.',NULL),
    (3,4,'2026-10-28 15:55-03','Cambio','Rechazado','Cambio con comprobante de otra tienda','La etiqueta del set coincide, pero el comprobante adjunto es de otro comercio.','La caja presentada no corresponde a la unidad comprada en este pedido.',NULL),
    (4,5,'2026-11-03 10:10-03','Reclamo','Rechazado','Publicidad de un piso adicional','El cliente recuerda una foto con un nivel extra en la torre.','La imagen adjunta es de una ampliación de terceros y el catálogo del pedido muestra la versión entregada.',NULL),
    (5,7,'2026-11-05 14:10-03','Devolución','Rechazado','Trajo los rieles sin el tren','La caja ya no incluye la locomotora ni los dos vagones.','Los rieles solos no corresponden al set completo que se solicitó devolver.',NULL),
    (6,8,'2026-11-06 16:45-03','Reembolso','Rechazado','Cobro de accesorios comprados aparte','Se pide reintegrar una bolsa de vías comprada por separado.','La compra revisada solo contiene el Freight Train y no incluye el accesorio reclamado.',NULL),
    (7,9,'2026-11-09 09:15-03','Cambio','Rechazado','Cambio de un módulo suelto','Se trajo solo la sala de música del centro comunitario.','El módulo no figura como producto independiente en la compra ni representa un set completo.',NULL),
    (8,11,'2026-11-12 13:40-03','Devolución','Rechazado','Segundo retiro para la misma caja','El cliente solicita otra etiqueta para una unidad recibida en bodega.','La recepción existente ya cubre la única unidad de la línea y se descartó un segundo retiro.',NULL),
    (9,12,'2026-11-16 16:25-03','Reclamo','Rechazado','Color distinto al de un video','La nave armada se ve más clara que la de un video de otra versión.','El código y el color de las piezas coinciden con la versión que figura en la compra.',NULL),
    (10,13,'2026-11-19 10:50-03','Reembolso','Rechazado','Diferencia con oferta posterior','La plaza apareció más barata en una promoción publicada después del pago.','La campaña empezó después de la venta y el precio cobrado coincide con el confirmado al comprar.',NULL),
    (1,1,'2026-11-21 15:05-03','Devolución','Rechazado','Devolución ingresada dos veces','La solicitud nueva usa la misma etiqueta con que se envió el Downtown.','Se encontró la recepción vinculada a esa etiqueta y se cerró el ingreso duplicado.',NULL),
    (4,6,'2026-11-25 09:45-03','Cambio','Rechazado','Quedó solo la locomotora','Pide cambiar por un tren de carga, pero ya no tiene los vagones ni las vías del Explorer Train.','Con la locomotora sola no se puede recibir el producto que figura en la boleta.',NULL),
    (7,10,'2026-11-27 16:55-03','Reclamo','Rechazado','Paquete de iluminación ausente','El cliente esperaba luces para los pisos superiores de la torre.','La ficha del modelo adquirido no incluye luces y el kit eléctrico se vende aparte.',NULL),
    (6,8,'2026-12-01 14:45-03','Devolución','Rechazado','Freight Train con piezas mezcladas','La caja trae vías de otro modelo y no conserva los dos contenedores.','El contenido presentado no permite identificar y recibir la unidad completa de esta compra.',NULL),
    (9,12,'2026-12-03 10:05-03','Reembolso','Rechazado','Solicita reversar el pedido de un tercero','La cartola adjunta corresponde a otra venta y a una fecha distinta.','El movimiento indicado no corresponde al pago de la nave registrada en este pedido.',NULL),
    (10,13,'2026-12-07 11:35-03','Cambio','Rechazado','Solicitud sobre plaza ya recibida','Quedó pendiente una visita al mesón para cambiar la misma caja que volvió por despacho.','Bodega confirmó la devolución de la única plaza comprada y no hay otra unidad para ingresar al cambio.',NULL),
    (1,2,'2026-10-30 11:10-03','Cambio','En revisión','Regalo repetido de la torre','Nos regalaron la misma torre el fin de semana y queremos ver si se puede cambiar por una plaza.',NULL,NULL),
    (2,3,'2026-11-04 16:10-03','Devolución','En revisión','La plaza no cabe en la repisa','La caja sigue cerrada y el cliente está buscando el comprobante que recibió por correo.',NULL,NULL),
    (3,4,'2026-11-07 12:45-03','Reclamo','En revisión','Peldaño del primer tramo fisurado','Se pidió una foto del peldaño junto al número de bolsa para ubicar el repuesto.',NULL,NULL),
    (4,6,'2026-11-12 17:15-03','Cambio','En revisión','Busca un tren sin motor','La familia prefiere un modelo manual para armar con niños y quiere consultar las opciones.',NULL,NULL),
    (5,7,'2026-11-17 14:35-03','Devolución','En revisión','Caja del tren llegó abierta','El cliente quiere entregar el set y va a confirmar si abrió alguna bolsa interna.',NULL,NULL),
    (6,8,'2026-11-20 09:40-03','Reembolso','En revisión','Valor del envío cargado dos veces','Se pidió la cartola con los cargos definitivos para revisar la diferencia.',NULL,NULL),
    (7,9,'2026-11-24 13:15-03','Cambio','En revisión','Quiere una casa en vez del centro comunitario','El centro se compró para regalo y todavía están comparando el tamaño de los dos sets.',NULL,NULL),
    (7,10,'2026-11-28 15:45-03','Reclamo','En revisión','Fachada sin dos paneles transparentes','El cliente separó las bolsas del último tramo y enviará una foto de lo que venía.',NULL,NULL),
    (8,11,'2026-12-01 10:40-03','Devolución','En revisión','Compra de la nave por error','El set sigue sellado y falta confirmar quién llevaría la caja a la sucursal.',NULL,NULL),
    (9,12,'2026-12-04 16:40-03','Cambio','En revisión','Prefiere una nave de menor tamaño','El espacio de exhibición quedó chico y el cliente está consultando por otras naves.',NULL,NULL),
    (10,13,'2026-12-07 13:50-03','Reembolso','En revisión','Descuento de retiro pendiente','El cliente mandó la confirmación del retiro para revisar la tarifa que figura en la boleta.',NULL,NULL),
    (4,5,'2026-12-08 11:25-03','Devolución','En revisión','Entrega en sucursal por confirmar','La torre todavía está en su caja y están revisando qué local puede recibirla.',NULL,NULL),
    (1,1,'2026-11-30 17:20-03','Reclamo','Abierto','Sobre de accesorios cortado','Al abrir el Downtown encontré dos piezas sueltas en el fondo de la caja.',NULL,NULL),
    (2,3,'2026-12-04 12:15-03','Cambio','Abierto','Le regalaron otra Main Square','Quiero saber si puedo llevar la plaza sellada para cambiarla por un local más chico.',NULL,NULL),
    (5,7,'2026-12-05 15:35-03','Devolución','Abierto','Se compró el tren de la edición equivocada','Parece que el regalo era el de carga y la caja del Explorer Train sigue cerrada.',NULL,NULL),
    (6,8,'2026-12-07 10:10-03','Reclamo','Abierto','Vía recta con una punta quebrada','Encontré una punta suelta dentro de la misma bolsa del tramo recto.',NULL,NULL),
    (8,11,'2026-12-08 14:20-03','Reembolso','Abierto','Tarifa de despacho informada al retirar','En el local me dijeron que no debían cobrar envío y el cargo todavía aparece en el comprobante.',NULL,NULL),
    (9,12,'2026-12-09 10:30-03','Cambio','Abierto','La nave era para una repisa más angosta','La medí bien al llegar y prefiero consultar si puedo cambiar la caja cerrada por algo más compacto.',NULL,NULL),
    (10,13,'2026-12-09 16:40-03','Devolución','Abierto','Ya compraron la plaza por otro lado','Tengo el set sin abrir y quisiera saber dónde lo puedo llevar.',NULL,NULL)
  ) AS lista(compra,linea,fecha,tipo,estado,motivo,descripcion,resultado,monto)
  LOOP
    SELECT c.id_cliente INTO STRICT cliente_id
    FROM postventa.erp_compra c JOIN postventa.erp_compra_linea l ON l.id_pedido=c.id_compra
    WHERE c.id_compra=caso.compra AND l.id_detalle_ped=caso.linea;
    SELECT array_agg(dia ORDER BY dia) INTO dias FROM (SELECT caso.fecha::timestamptz::date+n AS dia FROM generate_series(1,4) AS serie(n)) calendario
    WHERE extract(isodow FROM dia)<>7;
    INSERT INTO postventa.reclamo (id_venta,id_cliente,motivo,estado,descripcion) VALUES (caso.compra,cliente_id,caso.motivo,caso.estado,caso.descripcion) RETURNING id_reclamo INTO reclamo_id;
    INSERT INTO postventa.registro (id_reclamo,tipo,fecha_registro) VALUES (reclamo_id,caso.tipo,caso.fecha::timestamptz);
    INSERT INTO postventa.registro_producto (id_reclamo,id_detalle_ped) VALUES (reclamo_id,caso.linea);
    INSERT INTO postventa.historial (id_reclamo,estado_anterior,estado_nuevo,fecha_cambio,nota,usuario_id,usuario_nombre)
    SELECT reclamo_id,anterior,nuevo,fecha,nota,empleado_id,empleado_nombre FROM (VALUES
      (1,NULL,'Abierto',caso.fecha::timestamptz,NULL,true),
      (2,'Abierto','En revisión',(dias[1]+time '10:20')::timestamptz,NULL,caso.estado<>'Abierto'),
      (3,'En revisión',caso.estado,(dias[2]+time '14:10')::timestamptz,CASE WHEN caso.estado='Rechazado' THEN caso.resultado END,caso.estado IN ('Aprobado','Cerrado','Rechazado'))
    ) AS eventos(orden,anterior,nuevo,fecha,nota,aplica) WHERE aplica ORDER BY orden;
    IF caso.resultado IS NOT NULL THEN
      INSERT INTO postventa.resolucion (id_reclamo,resolucion,fecha_resolucion) VALUES (reclamo_id,caso.resultado,(dias[2]+time '14:35')::timestamptz);
    END IF;
    IF caso.monto IS NOT NULL THEN
      INSERT INTO postventa.reembolso (id_reclamo,monto_reembolsado,estado,fecha_solicitud)
      VALUES (reclamo_id,caso.monto,'Pendiente',(dias[2]+time '15:00')::timestamptz);
    END IF;
  END LOOP;
END; $carga$;
DO $verificacion$ DECLARE casos_incompletos integer[];
BEGIN
  IF (SELECT count(*) FROM postventa.reclamo)<110 OR (SELECT count(*) FROM postventa.resolucion)<10
    OR (SELECT count(*) FROM postventa.reembolso)<10 THEN RAISE EXCEPTION 'La carga no alcanza los mínimos requeridos.'; END IF;
  SELECT array_agg(r.id_reclamo ORDER BY r.id_reclamo) INTO casos_incompletos FROM postventa.reclamo r LEFT JOIN postventa.postventa_datos_kpi k USING (id_reclamo)
  WHERE (r.id_reclamo BETWEEN 3 AND 11 OR r.id_reclamo>31) AND k.datos_completos IS NOT TRUE;
  IF casos_incompletos IS NOT NULL THEN RAISE EXCEPTION 'Casos con datos KPI incompletos: %', casos_incompletos; END IF;
  IF EXISTS (SELECT 1 FROM postventa.registro_producto p JOIN postventa.reclamo r USING (id_reclamo)
    WHERE NOT EXISTS (SELECT 1 FROM postventa.erp_compra_linea l WHERE l.id_detalle_ped=p.id_detalle_ped AND l.id_pedido=r.id_venta)) THEN
    RAISE EXCEPTION 'Hay líneas asociadas a casos de otra compra.'; END IF;
  IF EXISTS (SELECT 1 FROM postventa.reembolso re WHERE re.monto_reembolsado<=0 OR re.monto_reembolsado<>trunc(re.monto_reembolsado)
    OR re.monto_reembolsado>coalesce((SELECT sum(d.precio_unitario*d.cantidad) FROM postventa.registro_producto p
      JOIN ecommerce_ventas.ecom_detalle_pedido d USING (id_detalle_ped) WHERE p.id_reclamo=re.id_reclamo),0))
    THEN RAISE EXCEPTION 'Hay reembolsos fuera del monto permitido para su caso.'; END IF;
END; $verificacion$;
COMMIT;
