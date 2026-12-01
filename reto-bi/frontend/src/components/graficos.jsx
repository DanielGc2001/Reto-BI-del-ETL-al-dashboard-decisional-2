// Visualizaciones del dashboard. Cada una responde a una pregunta analítica distinta.
import { useMemo } from 'react'
import { CLASES, EJE, ORDEN_CLASES, TOOLTIP, colorEscenario, mesCorto, num } from '../lib/formato'
import { EChart, Leyenda } from './ui'

const leyendaClases = (presentes) =>
  ORDEN_CLASES.filter((c) => !presentes || presentes.has(c)).map((c) => ({ etiqueta: c, color: CLASES[c].color, icono: CLASES[c].icono }))

const tooltipDestino = (d, campoClase = 'clasificacion', campoInd = 'indicador', campoPrio = 'prioridad') => `
  <div style="min-width:190px">
    <b>${d.nombre}</b> <span style="color:#6b7280">· ${d.region}</span><br/>
    <span style="color:${CLASES[d[campoClase]]?.texto}">${CLASES[d[campoClase]]?.icono} ${d[campoClase]}</span>
    ${d[campoPrio] ? ` · prioridad <b>${d[campoPrio]}</b>` : ''}<br/>
    Indicador: <b>${num(d[campoInd], 1)}</b> / 100<br/>
    Temperatura: ${num(d.temperatura_c, 1)} °C · Lluvia: ${num(d.precipitacion_mm_dia, 2)} mm/día
  </div>`

/* ---------------------------------------------------------------------------
 * 1. RANKING (barras ordenadas) — ¿Qué destinos priorizar?
 * ------------------------------------------------------------------------- */
export function GraficoRanking({ destinos, seleccionado, onSeleccionar }) {
  const datos = useMemo(() => destinos.filter((d) => d.indicador !== null)
    .sort((a, b) => (a.prioridad ?? 1e9) - (b.prioridad ?? 1e9)), [destinos])
  const option = useMemo(() => ({
    animationDuration: 300,
    grid: { left: 8, right: 44, top: 6, bottom: 24, containLabel: true },
    tooltip: { ...TOOLTIP, trigger: 'item', formatter: (p) => tooltipDestino(datos[p.dataIndex]) },
    xAxis: { type: 'value', min: 0, max: 100, name: 'Indicador (0–100)', nameLocation: 'middle', nameGap: 22, ...EJE },
    yAxis: {
      type: 'category', inverse: true, data: datos.map((d) => `${d.prioridad}. ${d.nombre}`), ...EJE,
      axisLabel: { ...EJE.axisLabel, color: '#374151', width: 150, overflow: 'truncate' },
    },
    series: [{
      type: 'bar', barMaxWidth: 16, cursor: 'pointer',
      data: datos.map((d) => ({
        value: d.indicador,
        itemStyle: {
          color: CLASES[d.clasificacion].color, borderRadius: [0, 4, 4, 0],
          opacity: seleccionado && seleccionado !== d.destino_id ? 0.35 : 1,
        },
      })),
      label: { show: true, position: 'right', color: '#374151', fontSize: 11, formatter: (p) => num(p.value, 1) },
    }],
  }), [datos, seleccionado])
  const presentes = new Set(datos.map((d) => d.clasificacion))
  return (
    <>
      <Leyenda items={leyendaClases(presentes)} />
      <EChart option={option} height={Math.max(220, datos.length * 24 + 50)}
        onClick={(p) => onSeleccionar(datos[p.dataIndex].destino_id)}
        ariaLabel="Ranking de destinos por indicador climático" />
    </>
  )
}

/* ---------------------------------------------------------------------------
 * 2. DISPERSIÓN temperatura × lluvia con la zona de decisión
 *    — ¿Qué condición explica la clasificación?
 * ------------------------------------------------------------------------- */
export function GraficoDispersion({ destinos, umbrales, campoClase = 'clasificacion', campoInd = 'indicador',
  campoPrio = 'prioridad', umbralesRef, seleccionado, onSeleccionar, alto = 340 }) {
  const datos = useMemo(() => destinos.filter((d) => d.temperatura_c !== null && d.precipitacion_mm_dia !== null), [destinos])
  const option = useMemo(() => {
    if (!umbrales) return null
    const t = datos.map((d) => d.temperatura_c), p = datos.map((d) => d.precipitacion_mm_dia)
    const xmin = Math.floor(Math.min(...t, umbrales.temp_min) - 1), xmax = Math.ceil(Math.max(...t, umbrales.temp_max) + 1)
    const ymax = Math.ceil(Math.max(...p, umbrales.lluvia_max) * 1.1 + 0.5)
    const porClase = ORDEN_CLASES.filter((c) => c !== 'Sin datos').map((c) => ({
      name: c, type: 'scatter', symbolSize: (v, prm) => (prm.data.id === seleccionado ? 18 : 12), cursor: 'pointer',
      itemStyle: { color: CLASES[c].color, borderColor: '#fff', borderWidth: 2 },
      emphasis: { scale: 1.3 },
      label: {
        show: true, position: 'right', fontSize: 10, color: '#4b5563',
        formatter: (prm) => (prm.data.id === seleccionado || prm.data.prio <= 3 ? prm.data.nombre : ''),
      },
      data: datos.filter((d) => d[campoClase] === c).map((d) => ({
        value: [d.temperatura_c, d.precipitacion_mm_dia], id: d.destino_id, nombre: d.nombre, prio: d[campoPrio], d,
      })),
    }))
    const lineas = [
      { xAxis: umbrales.temp_min, name: `mín ${num(umbrales.temp_min, 1)} °C` },
      { xAxis: umbrales.temp_max, name: `máx ${num(umbrales.temp_max, 1)} °C` },
      { yAxis: umbrales.lluvia_max, name: `${num(umbrales.lluvia_max, 1)} mm/día` },
    ]
    const ref = umbralesRef ? [
      { xAxis: umbralesRef.temp_min }, { xAxis: umbralesRef.temp_max }, { yAxis: umbralesRef.lluvia_max },
    ] : []
    porClase.push({
      type: 'scatter', name: '_zona', data: [], silent: true,
      markArea: {
        silent: true, itemStyle: { color: 'rgba(10,172,35,0.07)', borderColor: 'rgba(10,172,35,.45)', borderWidth: 1, borderType: 'dashed' },
        label: { show: true, position: 'insideTopLeft', color: '#006c10', fontSize: 10, formatter: 'Zona «Recomendado»' },
        data: [[{ xAxis: umbrales.temp_min, yAxis: 0 }, { xAxis: umbrales.temp_max, yAxis: umbrales.lluvia_max }]],
      },
      markLine: {
        silent: true, symbol: 'none', lineStyle: { color: '#0f3d5e', type: 'dashed', width: 1 },
        label: { color: '#0f3d5e', fontSize: 10, formatter: (x) => x.name || '' }, data: lineas,
      },
    })
    if (ref.length) {
      porClase.push({
        type: 'scatter', name: '_ref', data: [], silent: true,
        markLine: { silent: true, symbol: 'none', lineStyle: { color: '#9ca3af', type: 'dotted', width: 1 }, label: { show: false }, data: ref },
      })
    }
    return {
      animationDuration: 300,
      grid: { left: 8, right: 56, top: 16, bottom: 30, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'item', formatter: (prm) => (prm.data?.d ? tooltipDestino(prm.data.d, campoClase, campoInd, campoPrio) : '') },
      xAxis: { type: 'value', name: 'Temperatura media (°C)', nameLocation: 'middle', nameGap: 26, min: xmin, max: xmax, ...EJE },
      yAxis: { type: 'value', name: 'Lluvia media (mm/día)', nameLocation: 'middle', nameGap: 34, min: 0, max: ymax, ...EJE },
      series: porClase,
    }
  }, [datos, umbrales, umbralesRef, seleccionado, campoClase, campoInd, campoPrio])
  const presentes = new Set(datos.map((d) => d[campoClase]))
  const items = leyendaClases(presentes)
  items.push({ etiqueta: 'Umbrales', color: '#0f3d5e', linea: true })
  if (umbralesRef) items.push({ etiqueta: 'Umbrales originales', color: '#9ca3af', linea: true })
  return (
    <>
      <Leyenda items={items} />
      <EChart option={option} height={alto} onClick={(prm) => prm.data?.id && onSeleccionar?.(prm.data.id)}
        ariaLabel="Dispersión de temperatura y lluvia con la zona recomendada" />
    </>
  )
}

/* ---------------------------------------------------------------------------
 * 3. COMPOSICIÓN por región (barras apiladas) — roll-up destino → región
 * ------------------------------------------------------------------------- */
export function GraficoComposicion({ composicion, regionesActivas, onRegion }) {
  const { regiones, series } = useMemo(() => {
    const regs = [...new Set(composicion.map((c) => c.region))]
    const total = Object.fromEntries(regs.map((r) => [r, composicion.filter((c) => c.region === r).reduce((s, c) => s + c.n, 0)]))
    regs.sort((a, b) => total[b] - total[a])
    const presentes = ORDEN_CLASES.filter((cl) => composicion.some((c) => c.clasificacion === cl))
    return {
      regiones: regs,
      series: presentes.map((cl, i) => ({
        name: cl, type: 'bar', stack: 'total', barMaxWidth: 26, cursor: 'pointer',
        itemStyle: {
          color: CLASES[cl].color, borderColor: '#fff', borderWidth: 2,
          borderRadius: i === presentes.length - 1 ? [0, 4, 4, 0] : 0,
        },
        data: regs.map((r) => {
          const n = composicion.find((c) => c.region === r && c.clasificacion === cl)?.n || 0
          const dim = regionesActivas.length && !regionesActivas.includes(r)
          return { value: n, itemStyle: { opacity: dim ? 0.3 : 1 } }
        }),
        label: { show: true, color: '#fff', fontSize: 11, fontWeight: 600, formatter: (p) => (p.value ? p.value : '') },
      })),
    }
  }, [composicion, regionesActivas])
  const option = useMemo(() => ({
    animationDuration: 300,
    grid: { left: 8, right: 16, top: 6, bottom: 26, containLabel: true },
    tooltip: {
      ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (ps) => {
        const tot = ps.reduce((s, p) => s + p.value, 0)
        const rec = ps.find((p) => p.seriesName === 'Recomendado')?.value || 0
        return `<b>${ps[0].name}</b> · ${tot} destinos<br/>` + ps.filter((p) => p.value).map((p) =>
          `${CLASES[p.seriesName].icono} ${p.seriesName}: <b>${p.value}</b>`).join('<br/>') +
          `<br/><span style="color:#6b7280">Tasa de recomendación: ${num(tot ? 100 * rec / tot : 0, 0)} %</span>` +
          '<br/><i style="color:#6b7280">Clic: filtrar por esta región</i>'
      },
    },
    xAxis: { type: 'value', minInterval: 1, name: 'Destinos', nameLocation: 'middle', nameGap: 22, ...EJE },
    yAxis: { type: 'category', data: regiones, inverse: true, ...EJE, axisLabel: { ...EJE.axisLabel, color: '#374151', fontSize: 12 } },
    series,
  }), [regiones, series])
  return (
    <>
      <Leyenda items={leyendaClases(new Set(composicion.map((c) => c.clasificacion)))} />
      <EChart option={option} height={Math.max(180, regiones.length * 46 + 50)} onClick={(p) => onRegion(p.name)}
        ariaLabel="Composición de clasificaciones por región" />
    </>
  )
}

/* ---------------------------------------------------------------------------
 * 4. TENDENCIA (líneas temporales, dos paneles con su propia escala; sin doble eje)
 * ------------------------------------------------------------------------- */
export function GraficoTendencia({ serie, grano, umbrales, alto = 300 }) {
  const option = useMemo(() => {
    const x = serie.map((s) => mesCorto(s.periodo, grano) + (s.meses < (grano === 'anio' ? 12 : grano === 'trimestre' ? 3 : 1) ? '*' : ''))
    return {
      animationDuration: 300,
      tooltip: {
        ...TOOLTIP, trigger: 'axis',
        formatter: (ps) => {
          const s = serie[ps[0].dataIndex]
          return `<b>${ps[0].axisValue}</b>${s.meses ? ` <span style="color:#6b7280">(${s.meses} mes${s.meses > 1 ? 'es' : ''}, ${s.destinos} destino${s.destinos > 1 ? 's' : ''})</span>` : ''}<br/>` +
            `Temperatura media: <b>${num(s.temp_media_c, 1)} °C</b><br/>Lluvia media: <b>${num(s.precip_media_mm_dia, 2)} mm/día</b>` +
            (s.dias_lluviosos !== undefined ? `<br/>Días lluviosos: ${s.dias_lluviosos}` :
              `<br/>Días lluviosos (prom. por destino): ${num(s.dias_lluviosos_prom, 1)}`)
        },
      },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [
        { left: 8, right: 16, top: 26, height: '33%', containLabel: true },
        { left: 8, right: 16, top: '58%', bottom: 24, containLabel: true },
      ],
      title: [
        { text: 'Temperatura media (°C)', left: 4, top: 0, textStyle: { fontSize: 12, fontWeight: 500, color: '#4b5563' } },
        { text: 'Lluvia media (mm/día)', left: 4, top: '49%', textStyle: { fontSize: 12, fontWeight: 500, color: '#4b5563' } },
      ],
      xAxis: [
        { type: 'category', data: x, gridIndex: 0, ...EJE, axisLabel: { show: false } },
        { type: 'category', data: x, gridIndex: 1, ...EJE },
      ],
      yAxis: [
        { type: 'value', gridIndex: 0, scale: true, ...EJE, splitNumber: 3 },
        { type: 'value', gridIndex: 1, min: 0, ...EJE, splitNumber: 3 },
      ],
      series: [
        {
          type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: serie.map((s) => s.temp_media_c), symbolSize: 7,
          lineStyle: { width: 2, color: '#257de0' }, itemStyle: { color: '#257de0' },
          markArea: umbrales ? {
            silent: true, itemStyle: { color: 'rgba(10,172,35,.07)' },
            data: [[{ yAxis: umbrales.temp_min }, { yAxis: umbrales.temp_max }]],
          } : undefined,
        },
        {
          type: 'bar', xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 22,
          data: serie.map((s) => ({
            value: s.precip_media_mm_dia,
            itemStyle: { color: umbrales && s.precip_media_mm_dia > umbrales.lluvia_max ? '#f47230' : '#84b9f3', borderRadius: [4, 4, 0, 0] },
          })),
          markLine: umbrales ? {
            silent: true, symbol: 'none', lineStyle: { color: '#0f3d5e', type: 'dashed' },
            label: { formatter: `máx. ${num(umbrales.lluvia_max, 1)}`, color: '#0f3d5e', fontSize: 10, position: 'insideEndTop' },
            data: [{ yAxis: umbrales.lluvia_max }],
          } : undefined,
        },
      ],
    }
  }, [serie, grano, umbrales])
  return (
    <>
      <Leyenda items={[
        { etiqueta: 'Temperatura media', color: '#257de0', linea: true },
        { etiqueta: 'Rango térmico aceptable', color: 'rgba(10,172,35,.25)' },
        { etiqueta: 'Lluvia ≤ máximo', color: '#84b9f3' },
        { etiqueta: 'Lluvia > máximo', color: '#f47230' },
      ]} />
      <EChart option={option} height={alto} ariaLabel="Evolución mensual de temperatura y lluvia" />
    </>
  )
}

/* ---------------------------------------------------------------------------
 * 5. COMPOSICIÓN por escenario (barras apiladas; los escenarios NO se suman)
 * ------------------------------------------------------------------------- */
export function GraficoEscenarios({ resumen, variante }) {
  const option = useMemo(() => {
    const clave = { Recomendado: 'recomendados', Aceptable: 'aceptables', 'No recomendado': 'no_recomendados', 'Sin datos': 'sin_datos' }
    const presentes = ORDEN_CLASES.filter((c) => resumen.some((r) => r[clave[c]] > 0))
    return {
      animationDuration: 300,
      grid: { left: 8, right: 16, top: 6, bottom: 24, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', minInterval: 1, ...EJE },
      yAxis: {
        type: 'category', inverse: true, data: resumen.map((r) => r.corta), ...EJE,
        axisLabel: {
          ...EJE.axisLabel, fontSize: 12,
          color: (v) => (resumen.find((r) => r.corta === v)?.escenario_id === variante || v.startsWith('E1') ? '#191919' : '#9ca3af'),
          fontWeight: 600,
        },
      },
      series: presentes.map((c, i) => ({
        name: c, type: 'bar', stack: 't', barMaxWidth: 24,
        itemStyle: { color: CLASES[c].color, borderColor: '#fff', borderWidth: 2, borderRadius: i === presentes.length - 1 ? [0, 4, 4, 0] : 0 },
        label: { show: true, color: '#fff', fontWeight: 600, fontSize: 11, formatter: (p) => p.value || '' },
        data: resumen.map((r) => r[clave[c]]),
      })),
    }
  }, [resumen, variante])
  return (
    <>
      <Leyenda items={leyendaClases(null).slice(0, 3)} />
      <EChart option={option} height={170} ariaLabel="Clasificaciones por escenario" />
    </>
  )
}

/* ---------------------------------------------------------------------------
 * 6. INDICADOR base vs variante (dumbbell) para los destinos afectados
 * ------------------------------------------------------------------------- */
export function GraficoDumbbell({ filas, variante }) {
  const option = useMemo(() => {
    const nombres = filas.map((f) => f.nombre)
    const cV = colorEscenario(variante)
    return {
      animationDuration: 300,
      grid: { left: 8, right: 30, top: 8, bottom: 26, containLabel: true },
      tooltip: {
        ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (ps) => {
          const f = filas[ps[0].dataIndex]
          return `<b>${f.nombre}</b><br/>Base: ${num(f.indicador_base, 2)} (prioridad ${f.prioridad_base ?? '—'})<br/>` +
            `Variante: ${num(f.indicador_var, 2)} (prioridad ${f.prioridad_var ?? '—'})<br/>Δ indicador: <b>${num(f.delta_indicador, 2)}</b>`
        },
      },
      xAxis: { type: 'value', name: 'Indicador (0–100)', nameLocation: 'middle', nameGap: 22, scale: true, ...EJE },
      yAxis: { type: 'category', inverse: true, data: nombres, ...EJE, axisLabel: { ...EJE.axisLabel, color: '#374151' } },
      series: [
        {
          type: 'custom', silent: true,
          renderItem: (params, api) => {
            const a = api.coord([api.value(0), params.dataIndex]), b = api.coord([api.value(1), params.dataIndex])
            return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: '#cbd5e1', lineWidth: 3 } }
          },
          data: filas.map((f) => [f.indicador_base, f.indicador_var]),
          encode: { x: [0, 1] },
        },
        { name: 'E1 · Base', type: 'scatter', symbolSize: 11, itemStyle: { color: colorEscenario('base'), borderColor: '#fff', borderWidth: 2 }, data: filas.map((f, i) => [f.indicador_base, i]) },
        { name: 'Variante', type: 'scatter', symbolSize: 11, itemStyle: { color: cV, borderColor: '#fff', borderWidth: 2 }, data: filas.map((f, i) => [f.indicador_var, i]) },
      ],
    }
  }, [filas, variante])
  return (
    <>
      <Leyenda items={[{ etiqueta: 'E1 · Base', color: colorEscenario('base') }, { etiqueta: 'Variante seleccionada', color: colorEscenario(variante) }]} />
      <EChart option={option} height={Math.max(140, filas.length * 30 + 50)} ariaLabel="Indicador en base y variante" />
    </>
  )
}
