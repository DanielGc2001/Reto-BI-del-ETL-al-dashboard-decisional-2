import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { colorEscenario, num, signo } from '../lib/formato'
import { GraficoDumbbell, GraficoEscenarios } from './graficos'
import { CambioBadge, Cargando, ClaseBadge, ErrorMsg, Segmentado, Tarjeta } from './ui'

/** Comparación del escenario base con cada variante (E2 altera / E3 conserva). */
export default function Escenarios({ filtros, onSeleccionar }) {
  const [variante, setVariante] = useState('escenario_1')
  const [estado, setEstado] = useState({ cargando: true })
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vivo = true
    setEstado((e) => ({ ...e, cargando: true, error: null }))
    api.comparacion(variante, filtros)
      .then((d) => vivo && setEstado({ datos: d }))
      .catch((error) => vivo && setEstado({ error }))
    return () => { vivo = false }
  }, [variante, filtros.regiones, filtros.q, intento]) // eslint-disable-line react-hooks/exhaustive-deps

  const d = estado.datos
  const afectados = d ? d.destinos.filter((x) => x.cambio !== 'Sin cambio') : []
  const resBase = d?.resumen.find((r) => r.escenario_id === 'base')
  const resVar = d?.resumen.find((r) => r.escenario_id === variante)

  return (
    <Tarjeta id="escenarios" titulo="Comparación de escenarios"
      pregunta="¿Qué destinos entran, salen o cambian de posición cuando cambian los datos de entrada? ¿El duplicado altera algo?"
      acciones={
        <Segmentado etiqueta="Variante a comparar" valor={variante} onChange={setVariante} opciones={[
          { valor: 'escenario_1', etiqueta: 'E2 · Cambio que altera', marca: colorEscenario('escenario_1') },
          { valor: 'escenario_2', etiqueta: 'E3 · Duplicado que conserva', marca: colorEscenario('escenario_2') },
        ]} />
      }>
      {estado.error && <ErrorMsg error={estado.error} alReintentar={() => setIntento((i) => i + 1)} />}
      {!d && estado.cargando && <Cargando />}
      {d && (
        <div className={`grid lg:grid-cols-5 gap-5 ${estado.cargando ? 'opacity-60' : ''}`}>
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-xl bg-fondo p-3 text-xs text-tinta-2 leading-relaxed">
              <b className="text-tinta">{d.etiqueta.corta}.</b> {d.etiqueta.texto}
              <br />Los escenarios son <b>variantes independientes</b> de los mismos datos: se comparan lado a lado, nunca se suman.
            </div>
            <GraficoEscenarios resumen={d.resumen} variante={variante} />
            <table className="w-full text-xs">
              <thead>
                <tr className="text-tinta-3 text-left border-b border-borde">
                  <th className="py-1.5 font-semibold">Control de integridad</th>
                  {d.resumen.map((r) => <th key={r.escenario_id} className="py-1.5 font-semibold text-right">{r.corta.split(' · ')[0]}</th>)}
                </tr>
              </thead>
              <tbody className="num">
                <tr className="border-b border-borde/60"><td className="py-1.5">Filas cargadas</td>{d.resumen.map((r) => <td key={r.escenario_id} className="text-right">{r.filas}</td>)}</tr>
                <tr className="border-b border-borde/60"><td className="py-1.5">Destinos distintos</td>{d.resumen.map((r) => <td key={r.escenario_id} className="text-right">{r.destinos}</td>)}</tr>
                <tr><td className="py-1.5">Indicador medio</td>{d.resumen.map((r) => <td key={r.escenario_id} className="text-right">{num(r.indicador_medio, 2)}</td>)}</tr>
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <Cifra etiqueta="Destinos afectados" valor={d.afectados} tono={d.afectados ? 'warn' : 'ok'} />
              <Cifra etiqueta="Recomendados base → variante" valor={`${resBase?.recomendados ?? '—'} → ${resVar?.recomendados ?? '—'}`} />
              <Cifra etiqueta="Δ indicador medio" valor={signo((resVar?.indicador_medio ?? 0) - (resBase?.indicador_medio ?? 0), 2)} />
            </div>

            {afectados.length === 0 ? (
              <div className="rounded-xl border border-ok/40 bg-[#e7f7ea] p-4 text-sm text-ok-texto">
                <p className="font-semibold">✓ La decisión se conserva: 0 diferencias en {d.destinos.length} destinos.</p>
                <p className="mt-1 text-[13px]">
                  Temperatura, lluvia, indicador, clasificación y prioridad son idénticos al escenario base
                  {resVar && resBase && resVar.filas === resBase.filas ? ` y el número de filas es el mismo (${resVar.filas}): el registro duplicado fue eliminado en la limpieza.` : '.'}
                </p>
              </div>
            ) : (
              <>
                <GraficoDumbbell filas={afectados} variante={variante} />
                <div className="overflow-x-auto">
                  <table className="w-full text-xs min-w-[640px]">
                    <thead>
                      <tr className="text-left text-tinta-3 border-b border-borde">
                        <th className="py-1.5 pr-2 font-semibold">Destino</th>
                        <th className="py-1.5 px-2 font-semibold">Cambio</th>
                        <th className="py-1.5 px-2 font-semibold text-right">Temp. °C</th>
                        <th className="py-1.5 px-2 font-semibold text-right">Lluvia mm/día</th>
                        <th className="py-1.5 px-2 font-semibold text-right">Indicador</th>
                        <th className="py-1.5 px-2 font-semibold text-right">Prioridad</th>
                        <th className="py-1.5 px-2 font-semibold">Clasificación</th>
                      </tr>
                    </thead>
                    <tbody className="num">
                      {afectados.map((f) => (
                        <tr key={f.destino_id} className="border-b border-borde/60 hover:bg-fondo cursor-pointer" onClick={() => onSeleccionar(f.destino_id)}>
                          <td className="py-1.5 pr-2 font-medium text-tinta">{f.nombre}</td>
                          <td className="py-1.5 px-2"><CambioBadge cambio={f.cambio} /></td>
                          <td className="py-1.5 px-2 text-right">{dif(f.temp_base, f.temp_var, 2)}</td>
                          <td className="py-1.5 px-2 text-right">{dif(f.lluvia_base, f.lluvia_var, 3)}</td>
                          <td className="py-1.5 px-2 text-right">{dif(f.indicador_base, f.indicador_var, 2)}</td>
                          <td className="py-1.5 px-2 text-right">{f.prioridad_base ?? '—'} → <b>{f.prioridad_var ?? '—'}</b></td>
                          <td className="py-1.5 px-2"><span className="inline-flex gap-1 items-center"><ClaseBadge clase={f.clase_base} compacto />→<ClaseBadge clase={f.clase_var} /></span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-tinta-3 mt-2">
                    Los valores que cambian están resaltados (base → variante). Un destino que solo cambia de prioridad lo hace
                    porque otro destino lo superó en el ranking, no porque cambiaran sus propios datos.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Tarjeta>
  )
}

function dif(a, b, d) {
  const igual = a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-9)
  if (igual) return <span className="text-tinta-3">{num(a, d)}</span>
  return <span>{num(a, d)} → <b className="text-marca-2">{num(b, d)}</b></span>
}

function Cifra({ etiqueta, valor, tono }) {
  const c = tono === 'ok' ? 'text-ok-texto' : tono === 'warn' ? 'text-warn-texto' : 'text-tinta'
  return (
    <div className="rounded-xl border border-borde p-3">
      <p className="text-[10px] uppercase tracking-wide font-semibold text-tinta-3">{etiqueta}</p>
      <p className={`text-xl font-semibold num mt-1 ${c}`}>{valor}</p>
    </div>
  )
}
