// El reloj del juego: sale de casa 7:30 y tiene que fichar a las 8:00.
const START_MIN = 7 * 60 + 30
const DEADLINE_MIN = 8 * 60
export const MS_PER_MINUTE = 600 // 18 segundos reales para llegar; un mate de 2 s cuesta algo más de 3 minutos

const minuteOf = (elapsedMs: number) => START_MIN + Math.floor(elapsedMs / MS_PER_MINUTE)

/** 8:00 en punto todavía es a horario; 8:01 ya es tarde. */
export const isLate = (elapsedMs: number) => minuteOf(elapsedMs) > DEADLINE_MIN

export function clockText(elapsedMs: number) {
  const m = minuteOf(elapsedMs)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
