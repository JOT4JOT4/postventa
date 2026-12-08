import { DataSource } from 'typeorm';
import { databaseSuite, closeTestDatabase } from '../requests/database-fixture';
import { prepareKpiDatabase, readKpiCase, registerKpiCase, kpiView } from './kpi-fixture';

databaseSuite('HU-18: conservación y calidad de los antecedentes para indicadores', () => {
  let db: DataSource;
  beforeAll(async () => { db = await prepareKpiDatabase('kpi_quality'); });
  afterAll(async () => closeTestDatabase(db));

  it('no inventa ingreso ni cierre a partir de un estado terminal histórico o de la resolución', async () => {
    const [legacy] = await db.query(`INSERT INTO reclamo(id_venta,id_cliente,motivo,estado)
      VALUES (10,20,'Caso histórico ficticio','Cerrado') RETURNING id_reclamo`);
    const id = legacy.id_reclamo;
    await db.query(`INSERT INTO postventa_historial(id_reclamo,estado_anterior,estado_nuevo,nota)
      VALUES ($1,NULL,'Cerrado','Estado conocido al migrar, fecha original desconocida')`, [id]);
    await db.query(`INSERT INTO postventa_resolucion(id_reclamo,resolucion)
      VALUES ($1,'Resultado histórico conocido')`, [id]);
    const row = await readKpiCase(db, id);
    expect(row).toMatchObject({ fecha_registro: null, tipo_solicitud: null, fecha_cierre: null,
      fecha_termino: null, estado_final: 'Cerrado', resultado_final: 'Resultado histórico conocido',
      fecha_registro_resolucion: expect.any(Date), datos_completos: false });
    expect(row.observaciones_datos).toEqual(expect.arrayContaining([
      'sin_fecha_registro', 'sin_tipo_solicitud', 'termino_sin_fecha',
    ]));
    expect((await db.query('SELECT estado,motivo FROM reclamo WHERE id_reclamo=$1', [id]))[0])
      .toEqual({ estado: 'Cerrado', motivo: 'Caso histórico ficticio' });
  });

  it('señala un estado modificado sin su evento correspondiente', async () => {
    const record = await registerKpiCase(db);
    await db.query("UPDATE reclamo SET estado='Cerrado' WHERE id_reclamo=$1", [record.id]);
    const row = await readKpiCase(db, record.id);
    expect(row.fecha_termino).toBeNull();
    expect(row.observaciones_datos).toEqual(expect.arrayContaining([
      'estado_sin_trazabilidad', 'termino_sin_fecha', 'sin_resultado_final',
    ]));
  });

  it('identifica historial faltante sin reconstruirlo con la fecha de consulta', async () => {
    const record = await registerKpiCase(db);
    await db.query('DELETE FROM postventa_historial WHERE id_reclamo=$1', [record.id]);
    const row = await readKpiCase(db, record.id);
    expect(row).toMatchObject({ cantidad_eventos: '0', fecha_primera_revision: null, datos_completos: false });
    expect(row.observaciones_datos).toEqual(expect.arrayContaining([
      'historial_inicial_incompleto', 'estado_sin_trazabilidad', 'historial_inconsistente',
    ]));
  });

  it('identifica eventos anteriores al ingreso sin producir tiempos negativos silenciosos', async () => {
    const record = await registerKpiCase(db);
    await db.query(`UPDATE postventa_historial SET fecha_cambio=(SELECT fecha_registro-interval '1 hour'
      FROM postventa_registro WHERE id_reclamo=$1) WHERE id_reclamo=$1`, [record.id]);
    expect((await readKpiCase(db, record.id)).observaciones_datos).toContain('fechas_inconsistentes');
  });

  it('identifica una cadena de estados discontinua', async () => {
    const record = await registerKpiCase(db);
    await db.query(`INSERT INTO postventa_historial(id_reclamo,estado_anterior,estado_nuevo)
      VALUES ($1,'Aprobado','Cerrado')`, [record.id]);
    await db.query("UPDATE reclamo SET estado='Cerrado' WHERE id_reclamo=$1", [record.id]);
    expect((await readKpiCase(db, record.id)).observaciones_datos).toContain('historial_inconsistente');
  });

  it('identifica una resolución sin estado terminal', async () => {
    const record = await registerKpiCase(db);
    await db.query(`INSERT INTO postventa_resolucion(id_reclamo,resolucion)
      VALUES ($1,'Resultado incoherente de prueba')`, [record.id]);
    expect((await readKpiCase(db, record.id)).observaciones_datos).toContain('resolucion_sin_estado_terminal');
  });

  it('mantiene una fila por caso aunque compartan venta, cliente y varias líneas', async () => {
    const first = await registerKpiCase(db);
    const second = await registerKpiCase(db);
    expect(await db.query(`SELECT id_reclamo FROM ${kpiView(db)} WHERE id_reclamo=ANY($1::integer[])
      ORDER BY id_reclamo`, [[first.id, second.id]])).toEqual([
      { id_reclamo: first.id }, { id_reclamo: second.id },
    ]);
  });
});
