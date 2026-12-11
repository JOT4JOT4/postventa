import { parseSchemaName } from './schema-config';

export function kpiSourceName(schema = 'public'): string {
  const validated = parseSchemaName(schema, 'DATABASE_SCHEMA');
  if (!validated) throw new Error('Indica el esquema de la fuente de datos de Postventa.');
  return `"${validated}"."postventa_datos_kpi"`;
}

/** Nombres físicos de las tablas propias que consume la vista. */
export interface KpiSourceTables {
  history: string;
  registration: string;
  resolution: string;
}

/** Nombres vigentes, iguales a los del esquema `postventa` del ERP compartido. */
export const KPI_SOURCE_TABLES: KpiSourceTables = {
  history: 'historial', registration: 'registro', resolution: 'resolucion',
};

/** Nombres anteriores a 1797300000000; solo los usa la migración histórica. */
export const LEGACY_KPI_SOURCE_TABLES: KpiSourceTables = {
  history: 'postventa_historial', registration: 'postventa_registro', resolution: 'postventa_resolucion',
};

export function createKpiSourceSql(schema = 'public', names: KpiSourceTables = KPI_SOURCE_TABLES): string {
  const view = kpiSourceName(schema);
  const table = (name: string) => `"${schema.trim()}"."${name}"`;
  return `CREATE VIEW ${view} AS
    WITH secuencia AS (
      SELECT h.*, row_number() OVER w AS posicion,
        lag(estado_nuevo) OVER w AS estado_previo,
        lag(fecha_cambio) OVER w AS fecha_previa
      FROM ${table(names.history)} h
      WINDOW w AS (PARTITION BY id_reclamo ORDER BY id_historial)
    ), historial AS (
      SELECT id_reclamo, count(*) AS cantidad_eventos,
        count(*) FILTER (WHERE estado_anterior IS NULL) AS registros_iniciales,
        min(fecha_cambio) AS primer_evento,
        min(fecha_cambio) FILTER (WHERE estado_anterior IS NOT NULL
          AND estado_anterior<>estado_nuevo AND estado_nuevo='En revisión') AS primera_revision,
        min(fecha_cambio) FILTER (WHERE estado_anterior IS NOT NULL
          AND estado_anterior<>estado_nuevo AND estado_nuevo='Aprobado') AS aprobacion,
        min(fecha_cambio) FILTER (WHERE estado_anterior IS NOT NULL
          AND estado_anterior<>estado_nuevo AND estado_nuevo='Rechazado') AS rechazo,
        min(fecha_cambio) FILTER (WHERE estado_anterior IS NOT NULL
          AND estado_anterior<>estado_nuevo AND estado_nuevo='Cerrado') AS cierre,
        min(fecha_cambio) FILTER (WHERE estado_anterior IS NOT NULL
          AND estado_anterior<>estado_nuevo AND estado_nuevo IN ('Cerrado','Rechazado')) AS termino,
        bool_and(CASE WHEN posicion=1 THEN estado_anterior IS NULL
          ELSE estado_anterior IS NOT DISTINCT FROM estado_previo
            AND fecha_cambio>=fecha_previa END) AS secuencia_consistente,
        (array_agg(estado_nuevo ORDER BY id_historial DESC))[1] AS ultimo_estado
      FROM secuencia GROUP BY id_reclamo
    ), datos AS (
      SELECT r.id_reclamo, r.id_venta, r.id_cliente,
        m.tipo AS tipo_solicitud, r.estado AS estado_actual,
        r.estado IN ('Cerrado','Rechazado') AS caso_terminal,
        m.fecha_registro, h.primera_revision AS fecha_primera_revision,
        h.aprobacion AS fecha_aprobacion, h.rechazo AS fecha_rechazo,
        h.cierre AS fecha_cierre, h.termino AS fecha_termino,
        CASE WHEN r.estado IN ('Cerrado','Rechazado') THEN r.estado END AS estado_final,
        s.resolucion AS resultado_final, s.fecha_resolucion AS fecha_registro_resolucion,
        coalesce(h.cantidad_eventos,0) AS cantidad_eventos,
        d.id_devolucion, d.id_producto AS id_producto_devuelto,
        d.cantidad AS cantidad_devuelta, d.fecha_devolucion,
        re.id_reembolso, re.fecha_solicitud AS fecha_solicitud_reembolso,
        re.monto_reembolsado AS monto_solicitado_reembolso, re.estado AS estado_reembolso,
        ARRAY_REMOVE(ARRAY[
          CASE WHEN m.fecha_registro IS NULL THEN 'sin_fecha_registro' END,
          CASE WHEN m.tipo IS NULL THEN 'sin_tipo_solicitud' END,
          CASE WHEN coalesce(h.registros_iniciales,0)<>1 THEN 'historial_inicial_incompleto' END,
          CASE WHEN h.ultimo_estado IS DISTINCT FROM r.estado THEN 'estado_sin_trazabilidad' END,
          CASE WHEN h.secuencia_consistente IS NOT TRUE THEN 'historial_inconsistente' END,
          CASE WHEN h.primer_evento<m.fecha_registro
            OR s.fecha_resolucion<coalesce(h.termino,m.fecha_registro)
            OR re.fecha_solicitud<m.fecha_registro THEN 'fechas_inconsistentes' END,
          CASE WHEN r.estado IN ('Cerrado','Rechazado') AND h.termino IS NULL
            THEN 'termino_sin_fecha' END,
          CASE WHEN r.estado IN ('Cerrado','Rechazado')
            AND nullif(trim(s.resolucion),'') IS NULL THEN 'sin_resultado_final' END,
          CASE WHEN r.estado NOT IN ('Cerrado','Rechazado') AND s.id_reclamo IS NOT NULL
            THEN 'resolucion_sin_estado_terminal' END
        ],NULL)::text[] AS observaciones_datos
      FROM ${table('reclamo')} r
      LEFT JOIN ${table(names.registration)} m USING(id_reclamo)
      LEFT JOIN historial h USING(id_reclamo)
      LEFT JOIN ${table(names.resolution)} s USING(id_reclamo)
      LEFT JOIN ${table('devolucion')} d USING(id_reclamo)
      LEFT JOIN ${table('reembolso')} re USING(id_reclamo)
    )
    SELECT *, cardinality(observaciones_datos)=0 AS datos_completos
    FROM datos`;
}
