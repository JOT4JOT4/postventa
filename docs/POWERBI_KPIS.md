# Indicadores de Postventa en Power BI Desktop

Sistemas de Información II · Grupo 8 Postventa · Empresa de sets LEGO

## Conexión y preparación

1. En Power BI Desktop, elegir **Obtener datos** → **Base de datos PostgreSQL**. Ingresar el host del ERP en Neon y la base `si2_22026`. Elegir **Importar**, mantener la conexión cifrada SSL y usar una cuenta de lectura autorizada. Ingresar las credenciales en el cuadro de conexión.
2. En el Navegador, seleccionar `postventa.postventa_datos_kpi` y abrir **Transformar datos**. Nombrar la tabla del modelo `postventa_datos_kpi`. El grano de la vista es una fila por caso, identificada por `id_reclamo`.
3. Confirmar los tipos. Usar entero para identificadores, `cantidad_eventos` y `cantidad_devuelta`; lógico para `caso_terminal` y `datos_completos`; decimal fijo para `monto_solicitado_reembolso`; texto para tipo, estados y resultado final. Conservar `fecha_devolucion` como Fecha. Los demás campos `fecha_*` representan instantes. Mantener una conversión de zona uniforme y cargar esos campos como Fecha/hora. Para los cálculos de duración, conservar los instantes en UTC. Si el conector entrega fechas sin zona, verificar a qué zona corresponden antes de convertirlas.
4. Para agrupar por el mes de ingreso del ERP, crear la columna auxiliar `Mes registro` de tipo Fecha en Power Query. Derivarla con `Date.StartOfMonth(Date.From([fecha_registro]))` sobre el valor expresado en la zona de presentación acordada. Si el modelo conserva `fecha_registro` en UTC y el informe usa otro huso, hacer la conversión en la expresión auxiliar antes de extraer la fecha. Conservar los nulos y ordenar el eje por la fecha de inicio de mes. Para el segmentador diario, se puede derivar de la misma forma `Día registro` con `Date.From`.
5. Conservar todos los casos al importar. Mostrar `datos_completos` como control de calidad y usarlo para el promedio de resolución junto con la validación de fechas. Para primera revisión, exigir los dos hitos y orden temporal válido. Si `observaciones_datos` aparece como columna estructurada, se puede omitir del modelo sin expandirla para mantener el grano. Aplicar los cambios y actualizar la importación antes de publicar un nuevo corte.

Fuente y tipos de origen en la [definición de la vista](../backend/src/database/kpi-source.ts) y el [diccionario de datos](../backend/src/database/KPI_SOURCE.md).

## KPIs

Las tasas se calculan sobre los casos visibles en los filtros. La aprobación mide si el caso llegó alguna vez a Aprobado según el historial. El rechazo mide el resultado terminal Rechazado. Las tasas tienen el mismo denominador e incluyen en él los casos que todavía carecen de un resultado. El flujo vigente permite cerrar un caso aprobado, mientras que el rechazo procede desde Abierto o En revisión. Los períodos se refieren al ingreso del caso, también para el monto solicitado cuando se aplica el segmentador de registro.

| KPI | Definición | Fórmula | Unidad | Frecuencia | Nivel |
|---|---|---|---|---|---|
| Total de casos | Solicitudes de Postventa en el contexto de filtro | Recuento distinto de `id_reclamo` | Casos | Diaria | Táctico |
| Casos abiertos | Casos vigentes en Abierto, En revisión o Aprobado | Total con `caso_terminal = FALSE` | Casos | Diaria | Táctico |
| Tasa de aprobación | Casos que registraron una transición a Aprobado | Casos con `fecha_aprobacion` / total de casos | % | Mensual | Estratégico |
| Tasa de rechazo | Casos cuyo resultado terminal actual es Rechazado | Casos con `estado_final = Rechazado` / total de casos | % | Mensual | Estratégico |
| Tiempo promedio de resolución | Tiempo transcurrido desde el registro hasta el primer término en Cerrado o Rechazado | Promedio de `fecha_termino - fecha_registro` en casos terminales con datos completos y fechas válidas | Días | Mensual | Estratégico |
| Tiempo promedio hasta primera revisión | Tiempo desde ingreso hasta la primera transición a En revisión | Promedio de `fecha_primera_revision - fecha_registro` en casos con ambos hitos válidos | Días | Diaria | Táctico |
| Casos por tipo | Volumen de solicitudes según clasificación original | Total agrupado por `tipo_solicitud` | Casos | Mensual | Estratégico |
| Casos por mes | Volumen de solicitudes según mes de ingreso | Total agrupado por `Mes registro` | Casos | Mensual | Estratégico |
| Monto solicitado en reembolsos | Suma de solicitudes registradas en Postventa | Suma de `monto_solicitado_reembolso` | CLP | Mensual | Estratégico |

Se requiere una línea base de varios cortes antes de proponer metas. Los tiempos se calculan en días corridos con fracciones. En los promedios, un caso sin el hito requerido queda fuera del denominador. El estado Aprobado de un caso sigue siendo no terminal. El monto solicitado incluye los registros Pendiente y representa solicitudes, sin acreditar pagos.

## Medidas DAX

Crear cada definición por separado en **Nueva medida**. Si Power BI usa punto y coma como separador de argumentos, adaptar los separadores del código. Dar formato porcentual a las tasas, CLP al monto y una cifra decimal a los tiempos. Los tiempos se expresan en días: `DATEDIFF` en segundos dividido por 86.400 evita que Power BI muestre la diferencia como fecha.

```dax
Total de casos =
COALESCE(DISTINCTCOUNT('postventa_datos_kpi'[id_reclamo]), 0)

Casos abiertos =
CALCULATE(
    [Total de casos],
    KEEPFILTERS('postventa_datos_kpi'[caso_terminal] == FALSE())
)

Tasa de aprobación =
VAR CasosAprobados =
    CALCULATE(
        [Total de casos],
        KEEPFILTERS(NOT ISBLANK('postventa_datos_kpi'[fecha_aprobacion]))
    )
RETURN DIVIDE(CasosAprobados, [Total de casos])

Tasa de rechazo =
VAR CasosRechazados =
    CALCULATE(
        [Total de casos],
        KEEPFILTERS('postventa_datos_kpi'[estado_final] = "Rechazado")
    )
RETURN DIVIDE(CasosRechazados, [Total de casos])

Tiempo promedio de resolución =
AVERAGEX(
    FILTER(
        'postventa_datos_kpi',
        'postventa_datos_kpi'[caso_terminal] == TRUE()
            && 'postventa_datos_kpi'[datos_completos] == TRUE()
            && NOT ISBLANK('postventa_datos_kpi'[fecha_registro])
            && NOT ISBLANK('postventa_datos_kpi'[fecha_termino])
            && 'postventa_datos_kpi'[fecha_termino] >= 'postventa_datos_kpi'[fecha_registro]
    ),
    DATEDIFF('postventa_datos_kpi'[fecha_registro], 'postventa_datos_kpi'[fecha_termino], SECOND) / 86400
)

Tiempo promedio hasta primera revisión =
AVERAGEX(
    FILTER(
        'postventa_datos_kpi',
        NOT ISBLANK('postventa_datos_kpi'[fecha_registro])
            && NOT ISBLANK('postventa_datos_kpi'[fecha_primera_revision])
            && 'postventa_datos_kpi'[fecha_primera_revision] >= 'postventa_datos_kpi'[fecha_registro]
    ),
    DATEDIFF('postventa_datos_kpi'[fecha_registro], 'postventa_datos_kpi'[fecha_primera_revision], SECOND) / 86400
)

Monto solicitado en reembolsos =
COALESCE(SUM('postventa_datos_kpi'[monto_solicitado_reembolso]), 0)
```

Reutilizar `[Total de casos]` con `tipo_solicitud` o `Mes registro` en el eje para los recuentos agrupados. Para la tabla operativa, agregar la siguiente **columna calculada**. Usar `UTCNOW()` si `fecha_registro` está en UTC. En modo Importar, la columna refleja la antigüedad al recalcular el modelo y se debe actualizar con el corte de datos.

```dax
Antigüedad al actualizar (días) =
VAR Registro = 'postventa_datos_kpi'[fecha_registro]
VAR Corte = UTCNOW()
RETURN
    IF(
        'postventa_datos_kpi'[caso_terminal] == FALSE()
            && NOT ISBLANK(Registro) && Registro <= Corte,
        DATEDIFF(Registro, Corte, SECOND) / 86400,
        BLANK()
    )
```

Al revisar las medidas, comparar los 108 casos, 54 abiertos en sentido operativo, 54 terminales, 19 rechazados y 97.670 CLP del corte informado. La tasa de rechazo sin filtros es 19/108, aproximadamente 17,6 %. La tasa de aprobación requiere contar hitos, por lo que los 28 casos cuyo estado actual es Aprobado no bastan para validarla. Sin casos en el contexto, las tasas y los promedios quedan en blanco cuando carecen de denominador o de filas elegibles.

## Diseño del informe

### Página 1 · Vista táctica

| Visual | Tipo | Campos | Propósito |
|---|---|---|---|
| Volumen operativo | Tarjetas | `[Total de casos]`, `[Casos abiertos]`, `[Tiempo promedio hasta primera revisión]` | Dimensionar la carga de trabajo y el tiempo hasta la revisión. |
| Cola de casos | Tabla | `id_reclamo`, `tipo_solicitud`, `estado_actual`, `fecha_registro`, `Antigüedad al actualizar (días)`, `datos_completos` | Priorizar casos vigentes. Aplicar `caso_terminal = FALSE` al visual y ordenar por antigüedad descendente. |
| Casos por estado | Barras | Eje `estado_actual`, valor `[Total de casos]` | Ubicar acumulaciones por etapa. |
| Tipo y fechas | Segmentadores | `tipo_solicitud`, `Día registro` | Acotar la operación por tipo y rango de ingreso. |

### Página 2 · Vista estratégica

| Visual | Tipo | Campos | Propósito |
|---|---|---|---|
| Tendencia mensual | Línea | Eje `Mes registro`, valor `[Total de casos]` | Comparar el volumen de ingreso entre meses. |
| Aprobación y rechazo | Líneas | Eje `Mes registro`, valores `[Tasa de aprobación]` y `[Tasa de rechazo]` | Comparar resultados por mes de registro con un denominador común dentro de cada mes. |
| Casos por tipo | Barras | Eje `tipo_solicitud`, valor `[Total de casos]` | Comparar el volumen por tipo de solicitud. |
| Tiempos por tipo | Barras agrupadas | Eje `tipo_solicitud`, valores `[Tiempo promedio de resolución]` y `[Tiempo promedio hasta primera revisión]` | Comparar ambos tiempos mostrando que cada medida tiene su propia población elegible. |
| Reembolsos | Tarjeta y barras | `[Monto solicitado en reembolsos]` y desglose por `estado_reembolso` | Mostrar el monto solicitado y su distribución por estado financiero. Limitar las barras a filas con `id_reembolso` informado. |

## Trazabilidad de los datos

| Origen transaccional | Campos de la vista | Uso en el informe |
|---|---|---|
| `postventa.reclamo` | `id_reclamo`, `id_venta`, `id_cliente`, `estado_actual`, `caso_terminal`, `estado_final` | Total, abiertos, casos por estado y numerador de rechazo. Define la población terminal del promedio de resolución. |
| `postventa.registro` | `tipo_solicitud`, `fecha_registro` | Clasificación y cohortes de ingreso. Punto de partida de la antigüedad y de ambos tiempos promedio. |
| `postventa.historial` | `fecha_primera_revision`, `fecha_aprobacion`, `fecha_rechazo`, `fecha_cierre`, `fecha_termino`, `cantidad_eventos` | Primera revisión, numerador de aprobación y fecha del primer término. Los hitos se derivan de cambios efectivos con un estado anterior conocido. |
| `postventa.resolucion` | `resultado_final`, `fecha_registro_resolucion` | Trazabilidad del resultado documentado y comprobaciones de `datos_completos`. La duración se calcula con el hito de término del historial. |
| `postventa.devolucion` | `id_devolucion`, `id_producto_devuelto`, `cantidad_devuelta`, `fecha_devolucion` | Antecedentes de la devolución registrada en Postventa. La recepción se consulta por separado en Inventario y la vista carece de ese dato. |
| `postventa.reembolso` | `id_reembolso`, `fecha_solicitud_reembolso`, `monto_solicitado_reembolso`, `estado_reembolso` | Suma del monto solicitado y desglose por estado. La vista expone el monto físico `monto_reembolsado` con el significado de importe solicitado. |

## Lectura del corte y propuestas de mejora

- Al 11-12-2026, la vista contenía 108 casos con cero filas con observaciones de calidad. Hubo 19 ingresos en octubre, 55 en noviembre y 34 en el corte parcial de diciembre. Noviembre concentra el mayor volumen observado. Comparar diciembre una vez cerrado el mes.
- Los casos terminales y el promedio registro → término informado fueron 31 de 42 y 2,1 días en Reclamo, 12 de 22 y 2,1 días en Reembolso, 6 de 16 y 2,0 días en Cambio, y 5 de 28 y 2,4 días en Devolución. Revisar primero la antigüedad de las 23 devoluciones aún vigentes, que representan el 82,1 % de ese tipo.
- Las 12 solicitudes de reembolso suman 97.670 CLP y permanecían Pendiente. Tras configurar el flujo con Finanzas, revisar el estado de las solicitudes a partir de los resultados recibidos.
- `postventa.cambio_producto` tenía cero filas aunque se registraron 16 casos de tipo Cambio. El flujo exige recepción y disponibilidad del reemplazo. Conviene revisar esos requisitos en los casos pendientes antes de atribuir el resultado a falta de stock.
