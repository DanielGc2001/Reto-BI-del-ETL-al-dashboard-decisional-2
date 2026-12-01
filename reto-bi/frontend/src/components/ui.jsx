// Componentes de interfaz reutilizables.
import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, CustomChart, LineChart, ScatterChart } from 'echarts/charts'
import { AxisPointerComponent, GridComponent, MarkAreaComponent, MarkLineComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'

// Solo los módulos de ECharts que se usan (paquete más liviano)
echarts.use([BarChart, LineChart, ScatterChart, CustomChart, GridComponent, TooltipComponent, TitleComponent,
  MarkLineComponent, MarkAreaComponent, AxisPointerComponent, SVGRenderer])
import { CAMBIOS, CLASES } from '../lib/formato'

/** Gráfico ECharts con redimensionado automático y eventos de clic. */
export function EChart({ option, height = 320, onClick, ariaLabel }) {
  const ref = useRef(null)
  const chart = useRef(null)
  const clickRef = useRef(onClick)
  clickRef.current = onClick

  useEffect(() => {
    chart.current = echarts.init(ref.current, null, { renderer: 'svg' })
    chart.current.on('click', (p) => clickRef.current && clickRef.current(p))
    const ro = new ResizeObserver(() => chart.current && chart.current.resize())
    ro.observe(ref.current)
    return () => { ro.disconnect(); chart.current.dispose(); chart.current = null }
  }, [])

  useEffect(() => { chart.current && option && chart.current.setOption(option, true) }, [option])
  useEffect(() => { chart.current && chart.current.resize() }, [height])

  return <div ref={ref} role="img" aria-label={ariaLabel} style={{ height, width: '100%' }} />
}

/** Contenedor de sección: título + pregunta analítica que responde + estados. */
export function Tarjeta({ titulo, pregunta, acciones, children, className = '', id }) {
  return (
    <section id={id} className={`bg-white rounded-2xl border border-borde shadow-[0_1px_2px_rgba(16,24,40,.04)] p-4 sm:p-5 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 mb-3 [&>div:last-child]:max-w-full [&>div:last-child]:overflow-x-auto">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-tinta leading-tight">{titulo}</h2>
          {pregunta && <p className="text-xs text-tinta-3 mt-1">{pregunta}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </header>
      {children}
    </section>
  )
}

export function Cargando({ alto = 200, texto = 'Cargando datos desde PostgreSQL…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 text-tinta-3 text-sm" style={{ minHeight: alto }} aria-busy="true">
      <span className="h-6 w-6 rounded-full border-2 border-borde border-t-marca-2 animate-spin" />
      {texto}
    </div>
  )
}

export function ErrorMsg({ error, alReintentar }) {
  return (
    <div role="alert" className="rounded-xl border border-bad/30 bg-[#fdeaea] p-4 text-sm text-bad-texto">
      <p className="font-semibold">No se pudieron cargar los datos</p>
      <p className="mt-1">{String(error?.message || error)}</p>
      {alReintentar && (
        <button onClick={alReintentar} className="mt-3 rounded-lg bg-white border border-bad/30 px-3 py-1.5 font-medium hover:bg-bad/5">
          Reintentar
        </button>
      )}
    </div>
  )
}

export function Vacio({ alto = 180, texto = 'Ningún destino cumple los filtros seleccionados.', alRestablecer }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-center text-sm text-tinta-3 rounded-xl border border-dashed border-borde" style={{ minHeight: alto }}>
      <span className="text-2xl" aria-hidden>∅</span>
      <p>{texto}</p>
      {alRestablecer && (
        <button onClick={alRestablecer} className="text-marca-2 font-medium hover:underline">Restablecer filtros</button>
      )}
    </div>
  )
}

export function ClaseBadge({ clase, compacto = false }) {
  const c = CLASES[clase] || CLASES['Sin datos']
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ background: c.fondo, color: c.texto }}>
      <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ background: c.color }} />
      <span aria-hidden>{c.icono}</span>{!compacto && clase}
      {compacto && <span className="sr-only">{clase}</span>}
    </span>
  )
}

export function CambioBadge({ cambio }) {
  const c = CAMBIOS[cambio] || CAMBIOS['Sin cambio']
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ background: c.fondo, color: c.texto }}>
      <span aria-hidden>{c.icono}</span>{cambio}
    </span>
  )
}

/** Botones segmentados (selección única). */
export function Segmentado({ opciones, valor, onChange, etiqueta }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="inline-flex rounded-xl bg-fondo p-1 border border-borde">
      {opciones.map((o) => (
        <button key={o.valor} role="radio" aria-checked={valor === o.valor} onClick={() => onChange(o.valor)}
          className={`px-3 py-1.5 text-xs sm:text-[13px] rounded-lg font-medium transition whitespace-nowrap ${
            valor === o.valor ? 'bg-white text-tinta shadow-sm' : 'text-tinta-2 hover:text-tinta'}`}>
          {o.marca && <span className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle" style={{ background: o.marca }} />}
          {o.etiqueta}
        </button>
      ))}
    </div>
  )
}

/** Chips de selección múltiple. */
export function Chips({ opciones, seleccion, onChange, etiqueta }) {
  const alternar = (v) => onChange(seleccion.includes(v) ? seleccion.filter((x) => x !== v) : [...seleccion, v])
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const on = seleccion.includes(o.valor)
        return (
          <button key={o.valor} aria-pressed={on} onClick={() => alternar(o.valor)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
              on ? 'bg-marca text-white border-marca' : 'bg-white text-tinta-2 border-borde hover:border-tinta-3'}`}>
            {o.marca && <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ background: o.marca }} />}
            {o.etiqueta}
          </button>
        )
      })}
    </div>
  )
}

export function Leyenda({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-2">
      {items.map((i) => (
        <li key={i.etiqueta} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`inline-block ${i.linea ? 'h-0.5 w-4' : 'h-2.5 w-2.5 rounded-sm'}`} style={{ background: i.color }} />
          {i.icono && <span aria-hidden>{i.icono}</span>}
          {i.etiqueta}
        </li>
      ))}
    </ul>
  )
}
