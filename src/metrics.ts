// Métricas anónimas: qué pasa en el juego, no quién juega. El id dura lo que dura la página abierta.
const sesion = Math.random().toString(36).slice(2, 12).padEnd(10, '0')

type Tipo = 'latido' | 'visita' | 'partida' | 'tramo' | 'vida' | 'sin_vidas' | 'llego' | 'llego_tarde'

/** Se manda y se olvida: si el servidor no está, el juego ni se entera. */
export function track(tipo: Tipo, tramo = '', detalle = '') {
  navigator.sendBeacon?.('/api/evento', JSON.stringify({ sesion, tipo, tramo, detalle }))
}

export function setupMetrics() {
  track('visita')
  setInterval(() => document.hidden || track('latido'), 30_000)
}
