import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { CLASES, num, signo } from '../lib/formato'
import { GraficoDispersion } from './graficos'
import { CambioBadge, Cargando, ClaseBadge, ErrorMsg, Tarjeta } from './ui'

function Control({ etiqueta, unidad, valor, original, min, max, paso, onChange }) {
  const cambiado = Math.abs(valor - original) > 1e-9
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-tinta-2">{etiqueta}</span>
        <span className="num">
          <b className={`text-sm ${cambiado ? 'text-marca-2' : 'text-tinta'}`}>{num(valor, paso < 1 ? (paso < 0.1 ? 2 : 1) : 0)}</b>
          <span className="text-tinta-3"> {unidad}</span>
          {cambiado && <span className="text-tinta-3"> (orig. {num(original, 1)})</span>}
        </span>
      </span>
      <input type="range" className="w-full mt-1" min={min} max={max} step={paso} value={valor}
        onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={`${valor} ${unidad}`} />
    </label>
  )
}

/** Simulador: recalcula la regla con umbrales nuevos SIN escribir en PostgreSQL. */
export default function Simulador({ meta, filtros, onSeleccionar }) {
  const [escenario, setEscenario] = useState(filtros.escenario)
  const orig = useMemo(() => meta.escenarios.find((e) => e.escenario_id === escenario), [meta, escenario])
  const [p, setP] = useState(null)
  const [estado, setEstado] = useState({ cargando: true })

  useEffect(() => { setEscenario(filtros.escenario) }, [filtros.escenario])
  useEffect(() => {
    if (orig) setP({ temp_min: orig.temp_min, temp_max: orig.temp_max, lluvia_max: orig.lluvia_max, peso_temp: orig.peso_temp })
  }, [orig])

  useEffect(() => {
    if (!p) return undefined
    let vivo = true
    setEstado((e) => ({ ...e, cargando: true }))
    const t = setTimeout(() => {
      api.simular({ escenario, ...p, region: filtros.regiones, q: filtros.q })
        .then((d) => vivo && setEstado({ datos: d }))
        .catch((error) => vivo && setEstado((e) => ({ ...e, cargando: false, error })))
    }, 220)
    return () => { vivo = false; clearTimeout(t) }
  }, [p, escenario, filtros.regiones, filtros.q])

  if (!orig || !p) return null
  const d = estado.datos
  const set = (k) => (v) => setP((x) => {
    const n = { ...x, [k]: v }
    if (k === 'temp_min' && v >= n.temp_max) n.temp_max = Math.min(40, v + 0.5)
    if (k === 'temp_max' && v <= n.temp_min) n.temp_min = Math.max(0, v - 0.5)
    return n
  })
  const restablecer = () => setP({ temp_min: orig.temp_min, temp_max: orig.temp_max, lluvia_max: orig.lluvia_max, peso_temp: orig.peso_temp })
  const modificado = ['temp_min', 'temp_max', 'lluvia_max', 'peso_temp'].some((k) => Math.abs(p[k] - orig[k]) > 1e-9)
  const cambios = d ? d.destinos.filter((x) => x.cambio !== 'Sin cambio') : []
  const ptsSim = d ? d.destinos.map((x) => ({ ...x, clasificacion: x.clasificacion_sim, indicador: x.indicador_sim, prioridad: x.prioridad_sim })) : []
  const r = d?.resumen

  return (
    <Tarjeta id="simulador" titulo="Simulador de decisiones"
      pregunta="¿Qué pasaría con la selección si cambiamos los umbrales de temperatura y de lluvia de la regla?"
      acciones={
        <>
          <label className="text-xs text-tinta-2 flex items-center gap-2">Escenario
            <select value={escenario} onChange={(e) => setEscenario(e.target.value)}
              className="rounded-lg border border-borde bg-white px-2 py-1.5 text-[13px] text-tinta">
              {meta.escenarios.map((e) => <option key={e.escenario_id} value={e.escenario_id}>{e.corta}</option>)}
            </select>
          </label>
          <button onClick={restablecer} disabled={!modificado}
            className="rounded-lg border border-borde px-3 py-1.5 text-[13px] font-medium text-tinta-2 hover:bg-fondo disabled:opacity-40">
            ↺ Valores originales
          </button>
        </>
      }>
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl bg-fondo p-3 text-xs text-tinta-2 leading-relaxed">
            <b className="text-tinta">Regla:</b> «Recomendado» si la temperatura media está entre el mínimo y el máximo
            <b> y</b> la lluvia media no supera el máximo. Indicador = 100 × (peso<sub>T</sub>·puntaje<sub>T</sub> + peso<sub>Ll</sub>·puntaje<sub>Ll</sub>).
          </div>
          <fieldset className="space-y-3">
            <legend className="text-[11px] uppercase tracking-wide font-semibold text-tinta-3 mb-1">Variable 1 · Temperatura</legend>
            <Control etiqueta="Temperatura mínima" unidad="°C" valor={p.temp_min} original={orig.temp_min} min={0} max={35} paso={0.5} onChange={set('temp_min')} />
            <Control etiqueta="Temperatura máxima" unidad="°C" valor={p.temp_max} original={orig.temp_max} min={5} max={40} paso={0.5} onChange={set('temp_max')} />
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-[11px] uppercase tracking-wide font-semibold text-tinta-3 mb-1">Variable 2 · Lluvia</legend>
            <Control etiqueta="Lluvia media máxima" unidad="mm/día" valor={p.lluvia_max} original={orig.lluvia_max} min={0.5} max={15} paso={0.25} onChange={set('lluvia_max')} />
          </fieldset>
          <fieldset>
            <legend className="text-[11px] uppercase tracking-wide font-semibold text-tinta-3 mb-1">Ponderación del indicador</legend>
            <Control etiqueta="Peso de la temperatura" unidad={`(lluvia ${num(1 - p.peso_temp, 2)})`} valor={p.peso_temp} original={orig.peso_temp} min={0} max={1} paso={0.05} onChange={set('peso_temp')} />
            <p className="text-[11px] text-tinta-3 mt-1">El peso solo cambia el indicador y la prioridad; la clasificación depende de los umbrales.</p>
          </fieldset>
          <p className="text-[11px] text-tinta-3 flex items-center gap-1.5">
            <span aria-hidden>🔒</span>Consulta de solo lectura: los datos almacenados en PostgreSQL no se modifican.
          </p>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {estado.error && <ErrorMsg error={estado.error} />}
          {!d && <Cargando />}
          {d && r && (
            <div className={estado.cargando ? 'opacity-60 transition' : 'transition'}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Comparativo etiqueta="Selección original" valor={r.orig.Recomendado} />
                <Comparativo etiqueta="Selección simulada" valor={r.sim.Recomendado} resaltar delta={r.sim.Recomendado - r.orig.Recomendado} />
                <Comparativo etiqueta="Indicador medio" valor={num(r.sim.indicador_medio, 1)} delta={r.sim.indicador_medio - r.orig.indicador_medio} decimales={2} />
                <Comparativo etiqueta="Cambian de clase" valor={r.cambian_clase} sub={`${r.cambian_posicion} cambian de posición`} />
              </div>
              <div className="flex flex-wrap gap-2 mt-3 text-xs">
                {['Recomendado', 'Aceptable', 'No recomendado'].map((c) => (
                  <span key={c} className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-2 py-1">
                    <ClaseBadge clase={c} compacto /> {c}: <b className="num">{r.orig[c]} → {r.sim[c]}</b>
                  </span>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-4 mt-4">
                <div>
                  <GraficoDispersion destinos={ptsSim} umbrales={p} umbralesRef={modificado ? orig : null}
                    onSeleccionar={onSeleccionar} alto={300} />
                </div>
                <div className="space-y-3">
                  <Lista titulo="Entran a «Recomendado»" items={r.entran} color={CLASES.Recomendado} icono="↑" />
                  <Lista titulo="Salen de «Recomendado»" items={r.salen} color={CLASES['No recomendado']} icono="↓" />
                  <div className="max-h-56 overflow-auto rounded-xl border border-borde">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-white">
                        <tr className="text-left text-tinta-3 border-b border-borde">
                          <th className="py-1.5 px-2 font-semibold">Destino</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Prior.</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Indicador</th>
                          <th className="py-1.5 px-2 font-semibold">Resultado</th>
                        </tr>
                      </thead>
                      <tbody className="num">
                        {cambios.length === 0 && (
                          <tr><td colSpan={4} className="py-4 text-center text-tinta-3">
                            {modificado ? 'Ningún destino cambia con estos umbrales.' : 'Con los umbrales originales el resultado coincide exactamente con el almacenado.'}
                          </td></tr>
                        )}
                        {cambios.map((x) => (
                          <tr key={x.destino_id} className="border-b border-borde/60 hover:bg-fondo cursor-pointer" onClick={() => onSeleccionar(x.destino_id)}>
                            <td className="py-1.5 px-2 font-medium text-tinta">{x.nombre}</td>
                            <td className="py-1.5 px-2 text-right">{x.prioridad_orig ?? '—'}→<b>{x.prioridad_sim ?? '—'}</b></td>
                            <td className="py-1.5 px-2 text-right">{signo(x.indicador_sim - x.indicador_orig, 2)}</td>
                            <td className="py-1.5 px-2"><CambioBadge cambio={x.cambio} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Tarjeta>
  )
}

function Comparativo({ etiqueta, valor, delta, resaltar, sub, decimales = 0 }) {
  return (
    <div className={`rounded-xl border p-3 ${resaltar ? 'border-marca-2 bg-[#e8f1fd]' : 'border-borde'}`}>
      <p className="text-[10px] uppercase tracking-wide font-semibold text-tinta-3">{etiqueta}</p>
      <p className="text-2xl font-semibold num mt-1 text-tinta">{valor}
        {delta !== undefined && Math.abs(delta) > 1e-9 && (
          <span className={`text-sm ml-1.5 ${delta > 0 ? 'text-ok-texto' : 'text-bad-texto'}`}>{signo(delta, decimales)}</span>
        )}
      </p>
      {sub && <p className="text-[11px] text-tinta-3 mt-0.5">{sub}</p>}
    </div>
  )
}

function Lista({ titulo, items, color, icono }) {
  return (
    <div>
      <p className="text-xs font-semibold" style={{ color: color.texto }}>{icono} {titulo} ({items.length})</p>
      <p className="text-[13px] text-tinta-2 mt-0.5">{items.length ? items.join(', ') : 'Ninguno'}</p>
    </div>
  )
}
