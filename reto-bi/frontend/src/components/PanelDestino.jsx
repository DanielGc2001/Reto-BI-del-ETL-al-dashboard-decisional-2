import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { colorEscenario, num } from '../lib/formato'
import { GraficoTendencia } from './graficos'
import { Cargando, ClaseBadge, ErrorMsg } from './ui'

/** Panel lateral de detalle de un destino (drill-down a la entidad individual). */
export default function PanelDestino({ destinoId, escenario, onCerrar }) {
  const [estado, setEstado] = useState({ cargando: true })

  useEffect(() => {
    let vivo = true
    setEstado({ cargando: true })
    api.destino(destinoId, escenario).then((d) => vivo && setEstado({ d })).catch((error) => vivo && setEstado({ error }))
    const esc = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', esc)
    return () => { vivo = false; window.removeEventListener('keydown', esc) }
  }, [destinoId, escenario, onCerrar])

  const d = estado.d
  const actual = d?.escenarios.find((e) => e.escenario_id === escenario) || d?.escenarios[0]
  const dim = d?.dimension

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Detalle del destino">
      <button className="absolute inset-0 bg-[#0f3d5e]/30 backdrop-blur-[1px]" onClick={onCerrar} aria-label="Cerrar detalle" />
      <aside className="relative h-full w-full max-w-xl bg-white shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-borde px-5 py-4 flex items-start justify-between gap-3 z-10">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-tinta-3 font-semibold">
              Ecuador › {actual?.region ?? '…'} › Destino
            </p>
            <h2 className="text-xl font-semibold text-tinta mt-0.5">{actual?.nombre ?? destinoId}</h2>
          </div>
          <button onClick={onCerrar} className="rounded-lg border border-borde px-3 py-1.5 text-sm hover:bg-fondo">✕ Cerrar</button>
        </div>
        <div className="p-5 space-y-6">
          {estado.error && <ErrorMsg error={estado.error} />}
          {estado.cargando && <Cargando />}
          {d && actual && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <ClaseBadge clase={actual.clasificacion} />
                <span className="text-sm text-tinta-2">Prioridad <b className="text-tinta">{actual.prioridad ?? '—'}</b></span>
                <span className="text-sm text-tinta-2">Indicador <b className="text-tinta">{num(actual.indicador, 2)}</b> / 100</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Condicion titulo="Temperatura media" valor={`${num(actual.temperatura_c, 2)} °C`} ok={actual.temp_ok}
                  regla={`Rango aceptable ${num(actual.temp_min, 1)}–${num(actual.temp_max, 1)} °C`}
                  brecha={actual.brecha_temp_c > 0 ? `Fuera por ${num(actual.brecha_temp_c, 2)} °C` : null} />
                <Condicion titulo="Lluvia media" valor={`${num(actual.precipitacion_mm_dia, 2)} mm/día`} ok={actual.lluvia_ok}
                  regla={`Máximo ${num(actual.lluvia_max, 1)} mm/día`}
                  brecha={actual.brecha_lluvia_mm > 0 ? `Excede por ${num(actual.brecha_lluvia_mm, 2)} mm/día` : null} />
              </div>

              <section>
                <h3 className="text-sm font-semibold text-tinta mb-1">Estacionalidad mensual</h3>
                <p className="text-xs text-tinta-3 mb-2">El promedio anual puede ocultar meses con lluvia sobre el máximo (barras naranjas).</p>
                {d.mensual.length ? (
                  <GraficoTendencia serie={d.mensual} grano="mes" umbrales={actual} alto={260} />
                ) : <p className="text-sm text-tinta-3">Sin datos mensuales (ejecute database/ampliar_modelo.py).</p>}
              </section>

              <section>
                <h3 className="text-sm font-semibold text-tinta mb-2">Resultado en los tres escenarios</h3>
                <table className="w-full text-xs">
                  <thead><tr className="text-left text-tinta-3 border-b border-borde">
                    <th className="py-1.5 font-semibold">Escenario</th><th className="text-right font-semibold">Temp.</th>
                    <th className="text-right font-semibold">Lluvia</th><th className="text-right font-semibold">Indicador</th>
                    <th className="text-right font-semibold">Prior.</th><th className="pl-2 font-semibold">Clase</th>
                  </tr></thead>
                  <tbody className="num">
                    {d.escenarios.map((e) => (
                      <tr key={e.escenario_id} className={`border-b border-borde/60 ${e.escenario_id === escenario ? 'bg-fondo' : ''}`}>
                        <td className="py-1.5"><span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ background: colorEscenario(e.escenario_id) }} />{e.corta}</td>
                        <td className="text-right">{num(e.temperatura_c, 2)}</td>
                        <td className="text-right">{num(e.precipitacion_mm_dia, 2)}</td>
                        <td className="text-right">{num(e.indicador, 2)}</td>
                        <td className="text-right">{e.prioridad ?? '—'}</td>
                        <td className="pl-2"><ClaseBadge clase={e.clasificacion} compacto /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {dim && (
                <section className="text-xs text-tinta-2 space-y-2">
                  <h3 className="text-sm font-semibold text-tinta">Ficha y procedencia de los datos</h3>
                  {dim.descripcion && <p className="leading-relaxed">{dim.descripcion}</p>}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                    <dt className="text-tinta-3">Coordenadas</dt><dd className="num">{num(dim.latitud, 3)}, {num(dim.longitud, 3)}</dd>
                    <dt className="text-tinta-3">Elevación punto / celda</dt><dd className="num">{num(dim.elevacion_m, 0)} m / {num(dim.elevacion_celda_m, 0)} m</dd>
                    <dt className="text-tinta-3">Distancia a celda ERA5</dt><dd className="num">{num(dim.distancia_celda_km, 1)} km</dd>
                    <dt className="text-tinta-3">Periodo climático</dt><dd>{dim.fecha_inicio} a {dim.fecha_fin}</dd>
                    <dt className="text-tinta-3">Fuente de la ficha</dt>
                    <dd>{dim.url_fuente ? <a className="text-marca-2 hover:underline break-all" href={dim.url_fuente} target="_blank" rel="noreferrer">{dim.url_fuente}</a> : '—'}</dd>
                  </dl>
                  <p className="text-tinta-3">Clima: Open-Meteo (ERA5, CC BY 4.0). Coordenadas: Open-Meteo Geocoding API.</p>
                </section>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  )
}

function Condicion({ titulo, valor, ok, regla, brecha }) {
  return (
    <div className={`rounded-xl border p-3 ${ok ? 'border-ok/40 bg-[#e7f7ea]' : 'border-bad/30 bg-[#fdeaea]'}`}>
      <p className="text-[11px] uppercase tracking-wide font-semibold text-tinta-3">{titulo}</p>
      <p className="text-lg font-semibold num text-tinta mt-0.5">{valor}</p>
      <p className={`text-xs font-medium mt-1 ${ok ? 'text-ok-texto' : 'text-bad-texto'}`}>{ok ? '✓ Cumple' : '✕ No cumple'}{brecha ? ` · ${brecha}` : ''}</p>
      <p className="text-[11px] text-tinta-3 mt-0.5">{regla}</p>
    </div>
  )
}
