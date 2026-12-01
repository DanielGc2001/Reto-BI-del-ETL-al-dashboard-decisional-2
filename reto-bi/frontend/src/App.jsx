import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './lib/api'
import { CLASES, colorEscenario, fecha, ORDEN_CLASES } from './lib/formato'
import Kpis from './components/Kpis'
import { GraficoComposicion, GraficoDispersion, GraficoRanking, GraficoTendencia } from './components/graficos'
import Escenarios from './components/Escenarios'
import Simulador from './components/Simulador'
import TablaDetalle from './components/TablaDetalle'
import PanelDestino from './components/PanelDestino'
import Hallazgos from './components/Hallazgos'
import { Cargando, Chips, ErrorMsg, Segmentado, Tarjeta, Vacio } from './components/ui'

const FILTROS_INICIALES = { escenario: 'base', regiones: [], clases: [], q: '' }

export default function App() {
  const [meta, setMeta] = useState(null)
  const [errorMeta, setErrorMeta] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS_INICIALES)
  const [busqueda, setBusqueda] = useState('')
  const [dash, setDash] = useState({ cargando: true })
  const [grano, setGrano] = useState('mes')
  const [tend, setTend] = useState({ cargando: true })
  const [seleccionado, setSeleccionado] = useState(null)
  const [reintento, setReintento] = useState(0)

  // Metadatos (escenarios, regiones, última actualización)
  useEffect(() => {
    setErrorMeta(null)
    api.meta().then(setMeta).catch(setErrorMeta)
  }, [reintento])

  // Búsqueda con retardo para no consultar en cada tecla
  useEffect(() => {
    const t = setTimeout(() => setFiltros((f) => (f.q === busqueda ? f : { ...f, q: busqueda })), 300)
    return () => clearTimeout(t)
  }, [busqueda])

  // KPI, ranking, dispersión, composición y tabla: se actualizan con cada filtro
  useEffect(() => {
    if (!meta) return undefined
    let vivo = true
    setDash((d) => ({ ...d, cargando: true, error: null }))
    api.dashboard(filtros).then((datos) => vivo && setDash({ datos })).catch((error) => vivo && setDash({ error }))
    return () => { vivo = false }
  }, [meta, filtros, reintento])

  useEffect(() => {
    if (!meta) return undefined
    let vivo = true
    setTend((d) => ({ ...d, cargando: true, error: null }))
    api.tendencia(filtros, grano).then((datos) => vivo && setTend({ datos })).catch((error) => vivo && setTend({ error }))
    return () => { vivo = false }
  }, [meta, filtros, grano, reintento])

  const cambiar = (k) => (v) => setFiltros((f) => ({ ...f, [k]: v }))
  const restablecer = () => { setFiltros(FILTROS_INICIALES); setBusqueda(''); setSeleccionado(null) }
  const alternarRegion = (r) => setFiltros((f) => ({ ...f, regiones: f.regiones.length === 1 && f.regiones[0] === r ? [] : [r] }))
  const cerrarPanel = useCallback(() => setSeleccionado(null), [])

  const escActivo = useMemo(() => meta?.escenarios.find((e) => e.escenario_id === filtros.escenario), [meta, filtros.escenario])
  const hayFiltros = filtros.regiones.length || filtros.clases.length || filtros.q || filtros.escenario !== 'base'

  if (errorMeta) {
    return (
      <div className="max-w-xl mx-auto mt-24 px-4">
        <ErrorMsg error={errorMeta} alReintentar={() => setReintento((r) => r + 1)} />
        <p className="text-xs text-tinta-3 mt-3">Verifique que el backend esté en ejecución y que PostgreSQL contenga las tablas del Reto ETL (ver README).</p>
      </div>
    )
  }
  if (!meta) return <Cargando alto={400} texto="Conectando con la base de datos…" />

  const d = dash.datos
  const destinos = d?.destinos || []
  const periodo = meta.periodo_inicio ? `${fecha(meta.periodo_inicio)} – ${fecha(meta.periodo_fin)}` : 'periodo del ETL'

  return (
    <div className="min-h-screen">
      {/* ---------------- Encabezado: problema · escenario activo · actualización ---------------- */}
      <header className="bg-marca text-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[.14em] text-white/60 font-semibold">Inteligencia de negocios · Turismo Ecuador</p>
            <h1 className="text-2xl sm:text-[28px] font-semibold leading-tight mt-1">Clima &amp; Destinos Ecuador</h1>
            <p className="text-sm text-white/80 mt-1 max-w-3xl">
              ¿Qué destinos turísticos conviene priorizar según su temperatura y su lluvia?
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
            <div><dt className="text-white/55">Escenario activo</dt>
              <dd className="font-semibold text-sm flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: colorEscenario(filtros.escenario) }} />{escActivo?.corta}</dd></div>
            <div><dt className="text-white/55">Periodo climático</dt><dd className="font-semibold text-sm">{periodo}</dd></div>
            <div><dt className="text-white/55">Última actualización (carga ETL)</dt><dd className="font-semibold text-sm">{fecha(meta.ultima_actualizacion, true)}</dd></div>
          </dl>
        </div>
      </header>

      {/* ---------------- Barra de filtros (fija) ---------------- */}
      <div className="md:sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-borde">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="max-w-full overflow-x-auto">
            <Segmentado etiqueta="Escenario" valor={filtros.escenario} onChange={cambiar('escenario')}
              opciones={meta.escenarios.map((e) => ({ valor: e.escenario_id, etiqueta: e.corta, marca: colorEscenario(e.escenario_id) }))} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-tinta-3">Región</span>
            <Chips etiqueta="Región" seleccion={filtros.regiones} onChange={cambiar('regiones')}
              opciones={meta.regiones.map((r) => ({ valor: r, etiqueta: r }))} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-tinta-3">Clase</span>
            <Chips etiqueta="Clasificación" seleccion={filtros.clases} onChange={cambiar('clases')}
              opciones={ORDEN_CLASES.map((c) => ({ valor: c, etiqueta: c, marca: CLASES[c].color }))} />
          </div>
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar destino…"
            aria-label="Buscar destino" className="rounded-lg border border-borde px-3 py-1.5 text-[13px] w-44" />
          <button onClick={restablecer} disabled={!hayFiltros}
            className="ml-auto rounded-lg bg-marca text-white px-3.5 py-1.5 text-[13px] font-medium hover:bg-marca/90 disabled:opacity-35">
            ↺ Restablecer
          </button>
        </div>
        {/* Migas (drill-down / roll-up) y filtros activos */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-2 flex flex-wrap items-center gap-2 text-xs text-tinta-2">
          <nav aria-label="Nivel de detalle" className="flex items-center gap-1">
            <button className={`hover:underline ${filtros.regiones.length ? 'text-marca-2' : 'font-semibold text-tinta'}`}
              onClick={() => setFiltros((f) => ({ ...f, regiones: [] }))}>Ecuador</button>
            {filtros.regiones.length > 0 && <><span>›</span><span className="font-semibold text-tinta">{filtros.regiones.join(', ')}</span></>}
          </nav>
          <span className="text-tinta-3">·</span>
          <span>Filtros activos:</span>
          {!(filtros.regiones.length || filtros.clases.length || filtros.q) && <span className="text-tinta-3">ninguno (vista general)</span>}
          {filtros.clases.map((c) => <Etiqueta key={c} texto={`Clase: ${c}`} onQuitar={() => cambiar('clases')(filtros.clases.filter((x) => x !== c))} />)}
          {filtros.regiones.map((r) => <Etiqueta key={r} texto={`Región: ${r}`} onQuitar={() => cambiar('regiones')(filtros.regiones.filter((x) => x !== r))} />)}
          {filtros.q && <Etiqueta texto={`Texto: «${filtros.q}»`} onQuitar={() => setBusqueda('')} />}
          {dash.cargando && d && <span className="text-tinta-3 ml-2">actualizando…</span>}
        </div>
      </div>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {dash.error && <ErrorMsg error={dash.error} alReintentar={() => setReintento((r) => r + 1)} />}
        {!d && dash.cargando && <Cargando alto={300} />}
        {d && (
          <>
            <div className={dash.cargando ? 'opacity-70 transition' : 'transition'}><Kpis k={d.kpis} esBase={filtros.escenario === 'base'} /></div>

            <div className="grid xl:grid-cols-12 gap-5">
              <Tarjeta className="xl:col-span-7" titulo="Ranking de destinos por indicador climático"
                pregunta="¿Qué destinos conviene priorizar? Barras ordenadas por prioridad; color = clasificación. Clic = detalle.">
                {destinos.some((x) => x.indicador !== null) ? (
                  <GraficoRanking destinos={destinos} seleccionado={seleccionado} onSeleccionar={setSeleccionado} />
                ) : <Vacio alRestablecer={restablecer} />}
              </Tarjeta>
              <Tarjeta className="xl:col-span-5" titulo="Temperatura × lluvia frente a la regla"
                pregunta="¿Qué condición explica la clasificación de cada destino? El recuadro verde es la zona «Recomendado».">
                {destinos.length ? (
                  <GraficoDispersion destinos={destinos} umbrales={d.umbrales} seleccionado={seleccionado} onSeleccionar={setSeleccionado} />
                ) : <Vacio alRestablecer={restablecer} />}
              </Tarjeta>
            </div>

            <div className="grid xl:grid-cols-12 gap-5">
              <Tarjeta className="xl:col-span-5" titulo="Composición por región"
                pregunta="¿Qué regiones concentran destinos recomendados? Clic en una región para profundizar (drill-down); «Ecuador» vuelve al total.">
                {d.composicion.length ? (
                  <GraficoComposicion composicion={d.composicion} regionesActivas={filtros.regiones} onRegion={alternarRegion} />
                ) : <Vacio alRestablecer={restablecer} />}
              </Tarjeta>
              <Tarjeta className="xl:col-span-7" titulo="Estacionalidad del clima"
                pregunta="¿En qué meses los destinos filtrados superan los umbrales? Promedio ponderado por días; * = periodo incompleto."
                acciones={<Segmentado etiqueta="Nivel temporal" valor={grano} onChange={setGrano}
                  opciones={[{ valor: 'anio', etiqueta: 'Año' }, { valor: 'trimestre', etiqueta: 'Trimestre' }, { valor: 'mes', etiqueta: 'Mes' }]} />}>
                {tend.error && <ErrorMsg error={tend.error} />}
                {!tend.datos && tend.cargando && <Cargando />}
                {tend.datos && (tend.datos.serie.length ? (
                  <GraficoTendencia serie={tend.datos.serie} grano={grano} umbrales={d.umbrales} />
                ) : meta.modelo_analitico ? <Vacio alRestablecer={restablecer} /> : (
                  <Vacio texto="No hay datos mensuales: ejecute database/ampliar_modelo.py (ver README)." />
                ))}
              </Tarjeta>
            </div>
          </>
        )}

        <Escenarios filtros={filtros} onSeleccionar={setSeleccionado} />
        <Simulador meta={meta} filtros={filtros} onSeleccionar={setSeleccionado} />

        {d && (
          <Tarjeta id="detalle" titulo={`Tabla de detalle y destinos priorizados (${destinos.length})`}
            pregunta="¿Cuáles son los valores, la clasificación y la prioridad de cada destino filtrado?">
            <TablaDetalle destinos={destinos} esBase={filtros.escenario === 'base'} seleccionado={seleccionado}
              onSeleccionar={setSeleccionado} alRestablecer={restablecer} />
          </Tarjeta>
        )}

        <Hallazgos escenario={filtros.escenario} etiquetaEscenario={escActivo?.corta} destinos={destinos} periodo={periodo} />

        <footer className="text-[11px] text-tinta-3 py-6 leading-relaxed">
          Datos: PostgreSQL (tablas <code>escenarios</code>, <code>resultados_destinos</code>, <code>dim_destino</code>, <code>clima_mensual</code>) generadas por el
          Reto ETL. Fuentes: ecuador.travel (fichas de destino) y Open-Meteo / ERA5 (clima, CC BY 4.0, Zippenfenig 2023).
          Análisis descriptivo; los umbrales son supuestos configurables.
        </footer>
      </main>

      {seleccionado && <PanelDestino destinoId={seleccionado} escenario={filtros.escenario} onCerrar={cerrarPanel} />}
    </div>
  )
}

function Etiqueta({ texto, onQuitar }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-fondo border border-borde pl-2 pr-1 py-0.5">
      {texto}
      <button onClick={onQuitar} aria-label={`Quitar ${texto}`} className="rounded-full px-1 hover:bg-borde">✕</button>
    </span>
  )
}
