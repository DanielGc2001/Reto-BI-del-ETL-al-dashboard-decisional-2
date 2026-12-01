// Cliente de la API. El frontend NUNCA se conecta a PostgreSQL: solo llama a /api.
const BASE = import.meta.env.VITE_API_URL || ''

function qs(params) {
  const u = new URLSearchParams()
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return
    if (Array.isArray(v)) v.forEach((x) => u.append(k, x))
    else u.append(k, v)
  })
  const s = u.toString()
  return s ? `?${s}` : ''
}

async function pedir(ruta, opciones) {
  let r
  try {
    r = await fetch(`${BASE}/api${ruta}`, opciones)
  } catch {
    throw new Error('No se pudo contactar con el servidor de la API. ¿Está en ejecución el backend?')
  }
  if (!r.ok) {
    let detalle = `Error ${r.status}`
    try {
      const j = await r.json()
      detalle = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail)
    } catch { /* respuesta sin JSON */ }
    throw new Error(detalle)
  }
  return r.json()
}

const filtrosQS = (f) => ({ escenario: f.escenario, region: f.regiones, clase: f.clases, q: f.q })

export const api = {
  meta: () => pedir('/meta'),
  dashboard: (f) => pedir(`/dashboard${qs(filtrosQS(f))}`),
  tendencia: (f, grano) => pedir(`/tendencia${qs({ ...filtrosQS(f), grano })}`),
  comparacion: (variante, f) => pedir(`/comparacion${qs({ variante, region: f.regiones, q: f.q })}`),
  destino: (id, escenario) => pedir(`/destinos/${encodeURIComponent(id)}${qs({ escenario })}`),
  hallazgos: (escenario) => pedir(`/hallazgos${qs({ escenario })}`),
  simular: (cuerpo) =>
    pedir('/simulacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }),
}
