// Recibe los eventos del juego y muestra el tablero. El juego en sí lo sirve nginx.
import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'

const TIPOS = ['visita', 'partida', 'tramo', 'vida', 'sin_vidas', 'llego', 'llego_tarde']
const ONLINE_MS = 75_000 // el juego late cada 30 s: se perdona un latido
const MAX_ONLINE = 10_000
const DIAS = 14
const MAX_CORREOS = 20_000 // que nadie llene el disco
const DIA = `date(at / 1000 - 10800, 'unixepoch')` // hora argentina, UTC-3 todo el año

/** `password` vacío deja el tablero cerrado. */
export function createApp(dbPath: string, password: string, now = Date.now) {
  const db = new DatabaseSync(dbPath)
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS eventos (at INTEGER NOT NULL, sesion TEXT NOT NULL, tipo TEXT NOT NULL, tramo TEXT NOT NULL, detalle TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS eventos_at ON eventos (at);
    CREATE TABLE IF NOT EXISTS correos (correo TEXT PRIMARY KEY, at INTEGER NOT NULL);`)
  const insert = db.prepare('INSERT INTO eventos VALUES (?, ?, ?, ?, ?)')
  // ponytail: en memoria, al reiniciar tarda 30 s en volver a contar bien
  const online = new Map<string, number>()

  /** Entra cualquier cosa de internet: solo pasa lo que tiene la forma exacta. */
  function save(body: string) {
    let e: Record<string, unknown>
    try {
      e = Object(JSON.parse(body))
    } catch {
      return false
    }
    const { sesion, tipo, tramo, detalle } = e
    if (typeof sesion !== 'string' || !/^[a-z0-9]{10}$/.test(sesion)) return false
    if (typeof tipo !== 'string' || (tipo !== 'latido' && !TIPOS.includes(tipo))) return false
    if (typeof tramo !== 'string' || !/^[a-z0-9 ]{0,20}$/.test(tramo)) return false
    if (typeof detalle !== 'string' || !/^[a-z0-9:]{0,20}$/.test(detalle)) return false
    if (online.has(sesion) || online.size < MAX_ONLINE) online.set(sesion, now())
    if (tipo !== 'latido') insert.run(now(), sesion, tipo, tramo, detalle)
    return true
  }

  /** Aparte de las métricas: nada une un correo con lo que jugó. Si ya estaba no se lo decimos a nadie. */
  function saveCorreo(body: string) {
    let correo: unknown
    try {
      correo = Object(JSON.parse(body)).correo
    } catch {}
    if (typeof correo !== 'string') return 400
    correo = correo.trim().toLowerCase()
    if ((correo as string).length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(correo as string)) return 400
    if (countCorreos() >= MAX_CORREOS) return 503
    db.prepare('INSERT OR IGNORE INTO correos VALUES (?, ?)').run(correo as string, now())
    return 204
  }

  const listCorreos = (order: 'ASC' | 'DESC') =>
    db.prepare(`SELECT correo, date(at / 1000 - 10800, 'unixepoch') dia FROM correos ORDER BY at ${order}`).all() as { correo: string; dia: string }[]
  const countCorreos = () => (db.prepare('SELECT count(*) n FROM correos').get() as { n: number }).n

  function countOnline() {
    for (const [id, at] of online) if (now() - at > ONLINE_MS) online.delete(id)
    return online.size
  }

  function dashboard() {
    const from = now() - DIAS * 86_400_000
    const rows = (sql: string) => db.prepare(sql).all(from) as { nombre: string; n: number }[]
    const count = (tipo: string) => rows(`SELECT '' nombre, count(*) n FROM eventos WHERE at > ? AND tipo = '${tipo}'`)[0].n
    const group = (by: string, tipos: string, order = 'n DESC') =>
      rows(`SELECT ${by} nombre, count(*) n FROM eventos WHERE at > ? AND tipo IN (${tipos}) GROUP BY 1 ORDER BY ${order} LIMIT 20`)

    const partidas = count('partida')
    const aHorario = count('llego')
    const tarde = count('llego_tarde')
    const tile = (label: string, value: string | number) => `<div class="tile"><b>${value}</b>${label}</div>`
    const table = (title: string, data: { nombre: string; n: number }[]) => {
      const max = Math.max(...data.map((r) => r.n))
      const trs = data.map((r) => `<tr><th scope="row">${r.nombre || '-'}</th><td class="n">${r.n}</td><td><i style="width:${(100 * r.n) / max}%"></i></td></tr>`)
      return `<section><h2>${title}</h2>${trs.length ? `<table>${trs.join('')}</table>` : '<p>Todavía nada.</p>'}</section>`
    }
    const correos = listCorreos('DESC')
    return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Munipa: tablero</title><style>
:root{color-scheme:light dark;--bg:#ffffff;--ink:#191919;--soft:#666666;--line:#e7e7e7;--bar:#257de0}
@media(prefers-color-scheme:dark){:root{--bg:#191919;--ink:#efefef;--soft:#9c9c9c;--line:#303030;--bar:#338ced}}
body{margin:0 auto;padding:24px 16px;max-width:960px;font:15px/1.4 system-ui,sans-serif;background:var(--bg);color:var(--ink)}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:0 0 8px}p{color:var(--soft);margin:4px 0 0}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:16px;margin:24px 0 32px}
.tile{color:var(--soft);border-top:1px solid var(--line);padding-top:8px}.tile b{display:block;font-size:32px;line-height:1.2;color:var(--ink)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:32px}
table{width:100%;border-collapse:collapse}th{font-weight:400;text-align:left;white-space:nowrap;padding:4px 12px 4px 0}
.n{text-align:right;padding-right:12px;font-variant-numeric:tabular-nums}td:last-child{width:60%}
a{color:var(--bar)}
.correos{margin-top:32px}.correos h2 span{font-weight:400;color:var(--soft)}.bar{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-bottom:8px}
input{flex:1;min-width:0;max-width:320px;padding:8px;font:inherit;color:inherit;background:none;border:1px solid var(--soft);border-radius:4px}
.lista{max-height:400px;overflow:auto;border-top:1px solid var(--line)}.lista th{white-space:normal;overflow-wrap:anywhere}.lista td:last-child{width:auto;text-align:right;white-space:nowrap;color:var(--soft)}
i{display:block;height:12px;min-width:2px;background:var(--bar);border-radius:0 4px 4px 0}
</style><h1>Munipa</h1><p>Últimos ${DIAS} días. Se actualiza solo cada 30 segundos.</p>
<div class="tiles">${tile('conectados ahora', countOnline())}${tile('visitas', count('visita'))}${tile('partidas', partidas)}${tile('llegaron a horario', aHorario)}${tile('llegaron tarde', tarde)}${tile('de las partidas llega', partidas ? `${Math.round((100 * (aHorario + tarde)) / partidas)}%` : '-')}</div>
<div class="grid">${table('Hasta dónde llegan', group('tramo', `'tramo'`, 'min(detalle)'))}${table('Partidas por día', group(DIA, `'partida'`, '1 DESC'))}${table('Quién les saca vidas', group('detalle', `'vida'`))}${table('Dónde pierden vidas', group('tramo', `'vida'`))}${table('Dónde se quedan sin vidas', group('tramo', `'sin_vidas'`))}${table('A qué hora llegan', group('detalle', `'llego','llego_tarde'`))}${table('Con qué juegan', group('detalle', `'partida'`))}</div>
<section class="correos"><h2>Anotados para el próximo nivel: <span id="cuantos" aria-live="polite">${correos.length}</span></h2>
<div class="bar"><input id="buscar" type="search" placeholder="Buscar correo" aria-label="Buscar correo"><a href="/tablero/correos.csv">Descargar todos</a></div>
${correos.length ? `<div class="lista" tabindex="0" role="region" aria-label="Correos"><table>${correos.map((r) => `<tr><th scope="row">${r.correo}</th><td>${r.dia}</td></tr>`).join('')}</table></div>` : '<p>Todavía nadie.</p>'}</section>
<script>
const buscar = document.getElementById('buscar'), filas = [...document.querySelectorAll('.lista tr')]
function filtrar() {
  const q = buscar.value.trim().toLowerCase()
  for (const f of filas) f.hidden = !f.cells[0].textContent.includes(q)
  const n = filas.filter((f) => !f.hidden).length
  document.getElementById('cuantos').textContent = q ? n + ' de ' + filas.length : n
}
buscar.addEventListener('input', filtrar)
filtrar() // el navegador puede volver con la búsqueda escrita
// Se actualiza solo, salvo que estés buscando.
setInterval(() => buscar.value || document.activeElement === buscar || location.reload(), 30000)
</script></html>`
  }

  const sha = (s: string) => createHash('sha256').update(s).digest()
  const allowed = (header = '') =>
    password !== '' && timingSafeEqual(sha(Buffer.from(header.replace(/^Basic /, ''), 'base64').toString()), sha(`munipa:${password}`))

  return createServer(async (req, res) => {
    const reply = (status: number, body = '', headers = {}) => res.writeHead(status, headers).end(body)
    try {
      if (req.method === 'POST' && (req.url === '/api/evento' || req.url === '/api/correo')) {
        let body = ''
        for await (const chunk of req) if ((body += chunk).length > 500) return reply(413, '', { Connection: 'close' })
        return reply(req.url === '/api/correo' ? saveCorreo(body) : save(body) ? 204 : 400)
      }
      if (req.method === 'GET' && (req.url === '/tablero' || req.url === '/tablero/correos.csv')) {
        if (!allowed(req.headers.authorization)) return reply(401, 'Con contraseña', { 'WWW-Authenticate': 'Basic realm="Munipa"' })
        if (req.url !== '/tablero') {
          const csv = ['correo,dia', ...listCorreos('ASC').map((r) => `${r.correo},${r.dia}`)].join('\n')
          return reply(200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="correos.csv"', 'Cache-Control': 'no-store' })
        }
        return reply(200, dashboard(), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      }
      reply(404)
    } catch (err) {
      console.error(err)
      if (!res.headersSent) reply(500)
    }
  }).on('close', () => db.close())
}

if (import.meta.main) {
  createApp(process.env.DB ?? 'munipa.db', process.env.TABLERO_PASSWORD ?? '').listen(Number(process.env.PORT ?? 8005), '127.0.0.1')
}
