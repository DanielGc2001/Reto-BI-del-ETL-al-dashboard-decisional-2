import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Cargando, ErrorMsg, Tarjeta } from './ui'

const NIVEL = {
  atencion: { t: 'Requiere atención', c: '#b42324', f: '#fdeaea', i: '!' },
  oportunidad: { t: 'Oportunidad', c: '#006c10', f: '#e7f7ea', i: '↗' },
  info: { t: 'Contexto', c: '#1b64be', f: '#e8f1fd', i: 'i' },
}

/** Hallazgos analíticos calculados con los datos y acción recomendada. */
export default function Hallazgos({ escenario, etiquetaEscenario, destinos, periodo }) {
  const [estado, setEstado] = useState({ cargando: true })
  useEffect(() => {
    let vivo = true
    setEstado({ cargando: true })
    api.hallazgos(escenario).then((h) => vivo && setEstado({ h })).catch((error) => vivo && setEstado({ error }))
    return () => { vivo = false }
  }, [escenario])

  const top = (destinos || []).filter((d) => d.clasificacion === 'Recomendado').sort((a, b) => a.prioridad - b.prioridad).slice(0, 3)

  return (
    <Tarjeta id="hallazgos" titulo="Hallazgos analíticos y acción recomendada"
      pregunta={`Señales detectadas automáticamente en los datos · ${etiquetaEscenario} · sin filtros (todo el escenario)`}>
      {estado.error && <ErrorMsg error={estado.error} />}
      {estado.cargando && <Cargando alto={120} />}
      {estado.h && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {estado.h.map((h) => {
            const n = NIVEL[h.nivel] || NIVEL.info
            return (
              <article key={h.id} className="rounded-xl border border-borde p-4 flex flex-col gap-2">
                <span className="self-start inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: n.f, color: n.c }}>
                  <span aria-hidden className="font-bold">{n.i}</span>{n.t}
                </span>
                <h3 className="text-sm font-semibold text-tinta leading-snug">{h.titulo}</h3>
                <p className="text-[13px] text-tinta-2 leading-relaxed">{h.texto}</p>
                <p className="text-[11px] text-tinta-3 mt-auto pt-1 border-t border-borde/70">Evidencia: {h.evidencia}</p>
              </article>
            )
          })}
          <article className="rounded-xl border-2 border-marca bg-[#f2f7fb] p-4 flex flex-col gap-2 md:col-span-2 xl:col-span-3">
            <span className="self-start rounded-full bg-marca text-white px-2 py-0.5 text-[11px] font-semibold">Acción recomendada</span>
            <p className="text-sm text-tinta leading-relaxed">
              <b>Qué:</b> concentrar la promoción de la próxima temporada en los destinos «Recomendado» de mayor prioridad
              {top.length ? <> (<b>{top.map((t) => t.nombre).join(', ')}</b>)</> : ''} y, para los recomendados con meses lluviosos,
              comunicar la ventana de visita en lugar de promoverlos todo el año.
              <b> Quién:</b> equipo de planificación y promoción turística (agencia/operador o Dirección de Promoción).
              <b> Evidencia:</b> ranking por indicador, KPI de restricción principal y estacionalidad mensual.
            </p>
            <p className="text-[11px] text-tinta-3">
              Limitaciones: análisis descriptivo de un año ({periodo}) de reanálisis ERA5 (~25 km); los umbrales son
              supuestos del analista. No se atribuye causalidad: el clima es una condición, no la única razón de la demanda turística.
            </p>
          </article>
        </div>
      )}
    </Tarjeta>
  )
}
