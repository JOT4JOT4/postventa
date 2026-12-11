import { DataSource } from 'typeorm';

export async function prepareCompletedExchange(db: DataSource, caseId: number) {
  const returned = (await db.query('SELECT id_devolucion FROM devolucion WHERE id_reclamo=$1', [caseId]))[0];
  await db.query(`INSERT INTO cambio_producto (id_reclamo,id_producto_nuevo,justificacion)
    VALUES ($1,41,'Reemplazo ficticio para verificar indicadores')`, [caseId]);
  const movement = (await db.query(`INSERT INTO inv_movimiento
    (id_pedido,id_devolucion,tipo_operacion,estado) VALUES (100,$1,'EGRESO','COMPLETADO')
    RETURNING id_movimiento`, [returned.id_devolucion]))[0];
  await db.query(`INSERT INTO inv_detalles_movimiento (id_movimiento,id_producto,id_bodega,cantidad)
    VALUES ($1,41,1,1)`, [movement.id_movimiento]);
}
