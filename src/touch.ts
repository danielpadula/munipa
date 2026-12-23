// Controles táctiles: los botones están en index.html y el CSS los muestra solo en pantallas táctiles.

export const touch = { left: false, right: false }
let jumpPressed = false
let jumpReleased = false

/** Lo que pasó con el salto desde la última consulta. Así no se pierde un toque más corto que un cuadro. */
export function takeJump() {
  const taken = { pressed: jumpPressed, released: jumpReleased }
  jumpPressed = jumpReleased = false
  return taken
}

/** Sigue un solo dedo por botón, aunque se vaya afuera. `at` es null al soltar. */
function track(id: string, onChange: (at: PointerEvent | null) => void) {
  const el = document.getElementById(id)!
  let finger: number | null = null
  el.addEventListener('pointerdown', (e) => {
    finger = e.pointerId
    el.setPointerCapture(e.pointerId)
    onChange(e)
  })
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) onChange(e)
  })
  const release = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = null
    onChange(null)
  }
  el.addEventListener('pointerup', release)
  el.addEventListener('pointercancel', release)
}

export function setupTouch() {
  const pad = document.getElementById('pad')!
  track('pad', (at) => {
    // Media botonera para cada lado: se puede deslizar el dedo de una flecha a la otra.
    const { left, width } = pad.getBoundingClientRect()
    touch.left = at !== null && at.clientX < left + width / 2
    touch.right = at !== null && !touch.left
    pad.dataset.dir = touch.left ? 'left' : touch.right ? 'right' : ''
  })

  const jump = document.getElementById('jump')!
  let down = false
  track('jump', (at) => {
    if ((at !== null) === down) return
    down = at !== null
    if (down) jumpPressed = true
    else jumpReleased = true
    jump.toggleAttribute('data-on', down)
  })

  // Mantener apretado no tiene que abrir el menú del navegador.
  document.addEventListener('contextmenu', (e) => {
    if ((e.target as Element).closest('#controls')) e.preventDefault()
  })
}
