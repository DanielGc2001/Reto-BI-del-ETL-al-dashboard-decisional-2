import { useMemo, useState } from 'react'
import { CLASES, num, signo } from '../lib/formato'
import { ClaseBadge, Vacio } from './ui'

const COLUMNAS = [
  { k: 'prioridad', t: 'Prior.', num: true },
  { k: 'nombre', t: 'Destino' },
  { k: 'region', t: 'Región' },
  { k: 'temperatura_c', t: 'Temp. (°C)', num: true },
  { k: 'precipitacion_mm_dia', t: 'Lluvia (mm/día)', num: true },
  { k: 'indicador', t: 'Indicador', num: true },
  { k: 'clasificacion', t: 'Clasificación' },
  { k: 'brecha', t: 'Brecha al umbral', num: true },
  { k: 'delta', t: 'Δ vs. base', num: true },
]

/** Tabla de detalle: entidades, valores, clasificación y prioridad. Ordenable; clic = detalle. */
export default function TablaDetalle({ destinos, esBase, seleccionado, onSeleccionar, alRestablecer }) {
  const [orden, setOrden] = useState({ k: 'prioridad', asc: true })
  const filas = useMemo(() => {
    const f = destinos.map((d) => ({
      ...d,
      brecha: (d.brecha_temp_c || 0) + (d.brecha_lluvia_mm || 0),
      delta: d.indicador !== null && d.indicador_base !== null ? d.indicador - d.indicador_base : null,
    }))
    const dir = orden.asc ? 1 : -1
    return f.sort((a, b) => {
      const x = a[orden.k], y = b[orden.k]
      if (x === null || x === undefined) return 1
      if (y === null || y === undefined) return -1
      return (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y) * dir
    })
  }, [destinos, orden])

  if (!destinos.length) return <Vacio alRestablecer={alRestablecer} />

  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm min-w-[860px]">
        <caption className="sr-only">Detalle de destinos evaluados</caption>
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-tinta-3 border-b border-borde">
            {COLUMNAS.filter((c) => !(esBase && c.k === 'delta')).map((c) => (
              <th key={c.k} scope="col" className={`py-2 px-2 font-semibold ${c.num ? 'text-right' : ''}`}
                aria-sort={orden.k === c.k ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
                <button className="hover:text-tinta" onClick={() => setOrden((o) => ({ k: c.k, asc: o.k === c.k ? !o.asc : true }))}>
                  {c.t}{orden.k === c.k ? (orden.asc ? ' ▲' : ' ▼') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((d) => (
            <tr key={d.destino_id} onClick={() => onSeleccionar(d.destino_id)}
              className={`border-b border-borde/70 cursor-pointer hover:bg-fondo ${seleccionado === d.destino_id ? 'bg-[#e8f1fd]' : ''}`}>
              <td className="py-2 px-2 text-right num font-semibold">{d.prioridad ?? '—'}</td>
              <td className="py-2 px-2 font-medium text-tinta">
                <button className="hover:underline text-left" onClick={(e) => { e.stopPropagation(); onSeleccionar(d.destino_id) }}>{d.nombre}</button>
              </td>
              <td className="py-2 px-2 text-tinta-2">{d.region}</td>
              <td className={`py-2 px-2 text-right num ${d.temp_ok === false ? 'text-bad-texto font-medium' : ''}`}>
                {num(d.temperatura_c, 1)}{d.temp_ok === false && <span className="sr-only"> (fuera de rango)</span>}
              </td>
              <td className={`py-2 px-2 text-right num ${d.lluvia_ok === false ? 'text-bad-texto font-medium' : ''}`}>
                {num(d.precipitacion_mm_dia, 2)}
              </td>
              <td className="py-2 px-2">
                <div className="flex items-center justify-end gap-2">
                  <div className="hidden sm:block w-16 h-1.5 rounded-full bg-fondo overflow-hidden" aria-hidden>
                    <div className="h-full rounded-full" style={{ width: `${d.indicador ?? 0}%`, background: CLASES[d.clasificacion].color }} />
                  </div>
                  <span className="num w-10 text-right">{num(d.indicador, 1)}</span>
                </div>
              </td>
              <td className="py-2 px-2"><ClaseBadge clase={d.clasificacion} /></td>
              <td className="py-2 px-2 text-right num text-xs text-tinta-2">
                {d.clasificacion === 'Sin datos' ? '—' : (d.brecha === 0 ? 'Cumple' : [
                  d.brecha_temp_c > 0 ? `${num(d.brecha_temp_c, 2)} °C` : null,
                  d.brecha_lluvia_mm > 0 ? `${num(d.brecha_lluvia_mm, 2)} mm` : null].filter(Boolean).join(' · '))}
              </td>
              {!esBase && (
                <td className={`py-2 px-2 text-right num ${d.delta > 0 ? 'text-ok-texto' : d.delta < 0 ? 'text-bad-texto' : 'text-tinta-3'}`}>
                  {signo(d.delta, 2)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-tinta-3 mt-2 px-1">
        Prioridad nacional dentro del escenario (1 = mejor indicador). Valores en rojo: no cumplen el umbral.
        «Brecha» = distancia al umbral incumplido. Clic en una fila para ver el detalle (drill-down).
      </p>
    </div>
  )
}
