import { num, pct, signo } from '../lib/formato'

function Kpi({ etiqueta, valor, unidad, detalle, tono = 'neutro', ayuda }) {
  const tonos = {
    neutro: 'border-borde', ok: 'border-l-ok', warn: 'border-l-warn', bad: 'border-l-bad', marca: 'border-l-marca-2',
  }
  return (
    <div className={`bg-white rounded-2xl border border-borde border-l-4 ${tonos[tono]} p-4 min-w-0`} title={ayuda}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-tinta-3">{etiqueta}</p>
      <p className="mt-1.5 text-[28px] leading-none font-semibold text-tinta num">
        {valor}{unidad && <span className="text-sm font-medium text-tinta-3 ml-1">{unidad}</span>}
      </p>
      {detalle && <p className="mt-2 text-xs text-tinta-2 leading-snug">{detalle}</p>}
    </div>
  )
}

/** Seis indicadores clave (ver docs/indicadores.md para su definición formal). */
export default function Kpis({ k, esBase }) {
  const restriccionLluvia = k.fallan_lluvia >= k.fallan_temp
  const varTono = k.var_recomendados > 0 ? 'ok' : k.var_recomendados < 0 ? 'bad' : 'marca'
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      <Kpi etiqueta="Destinos evaluados" valor={k.evaluados} unidad={`de ${k.total}`}
        detalle={k.sin_datos ? `${k.sin_datos} sin datos climáticos completos` : 'Todos con datos completos'}
        ayuda="Destinos con temperatura y lluvia disponibles (tienen prioridad)" />
      <Kpi etiqueta="Recomendados" valor={k.recomendados} tono="ok"
        detalle={`${k.aceptables} aceptables · ${k.no_recomendados} no recomendados`}
        ayuda="Cumplen el rango de temperatura Y la lluvia máxima" />
      <Kpi etiqueta="Tasa de recomendación" valor={pct(k.tasa_recomendacion)} tono={k.tasa_recomendacion >= 50 ? 'ok' : 'warn'}
        detalle="Recomendados ÷ evaluados" ayuda="Proporción de destinos evaluados que cumplen ambas condiciones" />
      <Kpi etiqueta="Indicador medio" valor={num(k.indicador_medio, 1)} unidad="/ 100"
        detalle="Puntaje climático promedio (50 % temp. + 50 % lluvia)" ayuda="Promedio del indicador 0–100 de los destinos filtrados" />
      <Kpi etiqueta="Variación vs. base" tono={esBase ? 'neutro' : varTono}
        valor={esBase ? '—' : signo(k.var_recomendados, 0)} unidad={esBase ? '' : 'recom.'}
        detalle={esBase ? 'Escenario de referencia' : `Indicador medio ${signo(k.var_indicador_medio, 2)} pts · base: ${k.base_recomendados} recom.`}
        ayuda="Diferencia del escenario activo frente al escenario base con los mismos filtros" />
      <Kpi etiqueta="Principal restricción" tono="bad"
        valor={k.evaluados ? (restriccionLluvia ? 'Lluvia' : 'Temperatura') : '—'}
        detalle={`${k.fallan_lluvia} superan la lluvia máx. · ${k.fallan_temp} fuera del rango térmico`}
        ayuda="Condición de la regla que más destinos incumplen" />
    </div>
  )
}
