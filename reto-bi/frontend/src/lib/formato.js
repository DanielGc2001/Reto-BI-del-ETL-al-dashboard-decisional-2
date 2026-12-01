// Formatos numéricos y colores con significado consistente en toda la aplicación.
const nf = (d) => new Intl.NumberFormat('es-EC', { minimumFractionDigits: d, maximumFractionDigits: d })

export const num = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? '—' : nf(d).format(v))
export const pct = (v, d = 0) => (v === null || v === undefined ? '—' : `${nf(d).format(v)} %`)
export const signo = (v, d = 1) => {
  if (v === null || v === undefined) return '—'
  if (Math.abs(v) < 10 ** -(d + 1)) return nf(d).format(0)
  return `${v > 0 ? '+' : '−'}${nf(d).format(Math.abs(v))}`
}
export const fecha = (iso, conHora = false) => {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return d.toLocaleString('es-EC', conHora
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { year: 'numeric', month: 'short', day: 'numeric' })
}
export const mesCorto = (iso, grano = 'mes') => {
  const d = new Date(`${iso}T12:00:00`)
  if (grano === 'anio') return String(d.getFullYear())
  if (grano === 'trimestre') return `T${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`
  return d.toLocaleDateString('es-EC', { month: 'short', year: '2-digit' }).replace('.', '')
}

// Clasificación = ESTADO (paleta de estado reservada, siempre con icono + texto)
export const CLASES = {
  Recomendado: { color: '#0aac23', texto: '#006c10', fondo: '#e7f7ea', icono: '✓' },
  Aceptable: { color: '#fbb315', texto: '#8a5a00', fondo: '#fff6dd', icono: '~' },
  'No recomendado': { color: '#dc3c3d', texto: '#b42324', fondo: '#fdeaea', icono: '✕' },
  'Sin datos': { color: '#9ca3af', texto: '#4b5563', fondo: '#f1f2f4', icono: '–' },
}
export const ORDEN_CLASES = ['Recomendado', 'Aceptable', 'No recomendado', 'Sin datos']

// Escenarios = IDENTIDAD (paleta categórica, orden fijo)
export const COLOR_ESCENARIO = { base: '#257de0', escenario_1: '#f47230', escenario_2: '#00b894' }
export const colorEscenario = (id) => COLOR_ESCENARIO[id] || '#6a4ce2'

export const CAMBIOS = {
  Entra: { texto: '#006c10', fondo: '#e7f7ea', icono: '↑' },
  Sale: { texto: '#b42324', fondo: '#fdeaea', icono: '↓' },
  'Cambia clase': { texto: '#8a5a00', fondo: '#fff6dd', icono: '⇄' },
  'Cambia posición': { texto: '#1b64be', fondo: '#e8f1fd', icono: '↕' },
  'Cambia valor': { texto: '#4b5563', fondo: '#f1f2f4', icono: '≈' },
  'Sin cambio': { texto: '#6b7280', fondo: '#f4f6f9', icono: '=' },
  'Solo en base': { texto: '#4b5563', fondo: '#f1f2f4', icono: '?' },
}

// Estilo común de ejes y tooltips de ECharts (ejes y rejilla recesivos)
export const EJE = {
  axisLine: { lineStyle: { color: '#d1d5db' } },
  axisTick: { show: false },
  axisLabel: { color: '#6b7280', fontSize: 11 },
  splitLine: { lineStyle: { color: '#eef0f3' } },
  nameTextStyle: { color: '#6b7280', fontSize: 11 },
}
export const TOOLTIP = {
  backgroundColor: '#ffffff',
  borderColor: '#e3e7ee',
  textStyle: { color: '#191919', fontSize: 12 },
  extraCssText: 'box-shadow:0 6px 20px rgba(15,61,94,.12);border-radius:8px;',
}
