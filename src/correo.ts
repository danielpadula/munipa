// El "¿te avisamos?" del cartel final. Es HTML de verdad: el celular abre su teclado y autocompleta el correo.
const form = document.getElementById('correo') as HTMLFormElement
const input = form.querySelector('input')!
const status = form.querySelector('output')!
const KEY = 'munipa-correo' // para no volver a pedírselo a quien ya se anotó

let done = false
try {
  done = localStorage.getItem(KEY) !== null
} catch {} // sin permiso para guardar: se lo volvemos a pedir y listo

export function showCorreo() {
  form.hidden = done
}

export function hideCorreo() {
  input.blur()
  form.hidden = true
}

export function setupCorreo() {
  // Lo que se escribe acá no le llega al juego: si no, la A camina y el espacio arranca otra partida.
  for (const type of ['keydown', 'keyup']) {
    form.addEventListener(type, (e) => {
      if ((e as KeyboardEvent).key === 'Escape') input.blur()
      e.stopPropagation()
    })
  }
  // El canvas se queda con el clic y no suelta el foco solo.
  document.addEventListener('pointerdown', (e) => {
    if (!form.contains(e.target as Node)) (document.activeElement as HTMLElement | null)?.blur()
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const button = form.querySelector('button')!
    button.disabled = true
    status.value = 'Anotando...'
    const res = await fetch('/api/correo', { method: 'POST', body: JSON.stringify({ correo: input.value }) }).catch(() => null)
    button.disabled = false
    if (!res?.ok) {
      status.value = res?.status === 400 ? 'Ese correo no parece válido' : 'No se pudo. Probá de nuevo'
      return
    }
    done = true
    try {
      localStorage.setItem(KEY, '1')
    } catch {}
    ;(document.activeElement as HTMLElement | null)?.blur()
    form.replaceChildren('¡Listo! Te avisamos.')
  })
}
