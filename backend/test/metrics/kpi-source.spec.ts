import { createKpiSourceSql, kpiSourceName } from '../../src/database/kpi-source';

describe('HU-18: construcción segura del nombre de la fuente de lectura', () => {
  it('usa public por defecto y normaliza el esquema permitido', () => {
    expect(kpiSourceName()).toBe('"public"."postventa_datos_kpi"');
    expect(kpiSourceName(' postventa ')).toBe('"postventa"."postventa_datos_kpi"');
    expect(createKpiSourceSql(' postventa ')).toContain('FROM "postventa"."reclamo"');
  });

  it.each(['', 'Postventa', 'otro.esquema', 'postventa; DROP TABLE reclamo', '"public"']) (
    'rechaza el esquema inválido %s antes de construir SQL', schema => {
      expect(() => createKpiSourceSql(schema)).toThrow();
    },
  );
});
