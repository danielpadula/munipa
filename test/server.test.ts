import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import { createApp } from '../server/server.ts'

test('guarda eventos válidos, rechaza el resto y cuenta conectados', async (t) => {
  let clock = Date.UTC(2026, 0, 2, 1) // 22 h del 1 de enero en Argentina
  const app = createApp(':memory:', 'secreta', () => clock)
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
  t.after(() => app.close())
  const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
  const post = async (body: unknown) => (await fetch(`${base}/api/evento`, { method: 'POST', body: JSON.stringify(body) })).status
  const view = (auth?: string) => fetch(`${base}/tablero`, { headers: auth ? { authorization: `Basic ${btoa(auth)}` } : {} })
  const ev = { sesion: 'abcdefghi1', tipo: 'partida', tramo: '', detalle: '' }

  assert.equal(await post(ev), 204)
  assert.equal(await post({ ...ev, tipo: 'vida', tramo: 'avenida 2', detalle: 'bondi' }), 204)
  assert.equal(await post({ ...ev, sesion: 'abcdefghi2', tipo: 'latido' }), 204)
  for (const bad of [null, 5, {}, { ...ev, tipo: 'otro' }, { ...ev, tramo: '<script>' }, { ...ev, detalle: 7 }, { ...ev, sesion: 'x' }]) assert.equal(await post(bad), 400)
  assert.equal(await post({ ...ev, tramo: 'a'.repeat(600) }), 413)

  assert.equal((await view()).status, 401)
  assert.equal((await view('munipa:otra')).status, 401)
  const html = await (await view('munipa:secreta')).text()
  assert.match(html, /<b>2<\/b>conectados ahora/)
  assert.match(html, /<b>1<\/b>partidas/)
  assert.match(html, />2026-01-01</)
  assert.match(html, />bondi<\/th><td class="n">1</)

  const correo = async (c: unknown) => (await fetch(`${base}/api/correo`, { method: 'POST', body: JSON.stringify({ correo: c }) })).status
  assert.equal(await correo(' Ana@Muni.gob.ar '), 204)
  assert.equal(await correo('ana@muni.gob.ar'), 204) // repetido: no se nota ni se duplica
  for (const bad of ['', 'ana', 'ana@muni', '=1+1@a.com', 'a b@c.com', 'a@b.com,x', 5, null]) assert.equal(await correo(bad), 400)
  assert.equal((await fetch(`${base}/tablero/correos.csv`)).status, 401)
  const csv = await fetch(`${base}/tablero/correos.csv`, { headers: { authorization: `Basic ${btoa('munipa:secreta')}` } })
  assert.equal(await csv.text(), 'correo,dia\nana@muni.gob.ar,2026-01-01')

  assert.match(await (await view('munipa:secreta')).text(), /<th scope="row">ana@muni\.gob\.ar<\/th><td>2026-01-01</)

  clock += 80_000
  assert.match(await (await view('munipa:secreta')).text(), /<b>0<\/b>conectados ahora/)
})

test('sin contraseña configurada el tablero queda cerrado', async (t) => {
  const app = createApp(':memory:', '')
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
  t.after(() => app.close())
  const res = await fetch(`http://127.0.0.1:${(app.address() as AddressInfo).port}/tablero`, { headers: { authorization: `Basic ${btoa('munipa:')}` } })
  assert.equal(res.status, 401)
})
