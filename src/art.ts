import type * as Phaser from 'phaser'

// Todo el arte, dibujado en ASCII: cada letra es un píxel. '.' = transparente.

export const FONT = '"Press Start 2P"'
export const SMALL_FONT = 'Tiny5' // 5 píxeles de alto, para los gritos

const PALETTE: Record<string, string> = {
  h: '#3a2018', // pelo
  H: '#6e4028', // brillo del pelo
  s: '#f2bd94', // piel
  S: '#cf8f68', // sombra de la piel
  k: '#1a1020', // ojos
  m: '#b5424a', // boca
  t: '#25252f', // remera
  y: '#ffd23e', // estampa
  j: '#5585c8', // jean
  J: '#355a94', // sombra del jean
  z: '#f7f7f7', // zapatillas
  Z: '#a9adba', // suela
  c: '#8a4a22', // calabaza del mate, faja del café
  o: '#b56a35', // brillo de la calabaza
  g: '#5fae3a', // yerba
  b: '#d5d9e2', // bombilla
  v: '#ffffff', // vapor
  l: '#b5651d', // ladrillo
  w: '#f7e11e', // paquete de yerba
  W: '#c2a90f', // costado del paquete
  D: '#1d6b38', // franja del paquete
  O: '#f08a24', // sol del paquete
  a: '#8f909c', // canas y bigote
  e: '#e5745c', // cara colorada
  d: '#75804a', // bermuda
  N: '#93431c', // ojotas
  X: '#6d3d11', // borde de los bloques
  u: '#8d6a4a', // bloque ya cabeceado
  q: '#4b4d57', // asfalto
  V: '#7df3ff', // pantalla del celular
  i: '#a9c8ee', // camisa del compañero
  I: '#7f9fc8', // sombra de la camisa
  Q: '#8b8d97', // cordón
}

// La piba rolinga, 16x24, mirando a la derecha.
const TORSO = [
  '....hhhhhh......',
  '...hhHHHHhhh....',
  '..hhHHhhhhhhh...',
  '..hHhhhhhhhhhh..',
  '..hhhhhhhhhhhh..',
  '..hhhhHhhHhhHh..',
  '..hhhhskssksh...',
  '..hhhsskssks....',
  '..hhhsssssss....',
  '..hhhSssmms.....',
  '..hhh.SSss......',
  '..hhtttsstt.....',
  '..hhtttttttt....',
  '..hhtttrttts....',
  '..h.sttyytts....',
  '....sttyytts....',
  '....stttttt.....',
]

const LEGS = {
  idle: [
    '....jjjjjjj.....',
    '....jjjJjjj.....',
    '....jjj.jjj.....',
    '....jjj.jjj.....',
    '....JJj.JJj.....',
    '....zzz.zzz.....',
    '....ZZZZZZZZ....',
  ],
  runA: [
    '....jjjjjjj.....',
    '...jjjjJjjjj....',
    '..JJjj..jjjjj...',
    '.JJJj.....jjj...',
    'zJJ.......jjzz..',
    'Zz........zzzZ..',
    '..........ZZZ...',
  ],
  pass: [
    '....jjjjjjj.....',
    '....jjjjjjj.....',
    '....JJjjjj......',
    '...JJJjjj.......',
    '..zJJ.jjj.......',
    '..Zz..zzz.......',
    '......ZZZZ......',
  ],
  runB: [
    '....jjjjjjj.....',
    '...jjjjJJJJJ....',
    '..jjjj..JJJJJ...',
    '.jjjj.....JJJ...',
    'zjj.......JJzz..',
    'Zz........zzzZ..',
    '..........ZZZ...',
  ],
  jump: [
    '....jjjjjjjjj...',
    '...jjjjJjjjjjj..',
    '..JJJj....jjjj..',
    '.JJJ......jjzz..',
    'zJJ.......zzzZ..',
    'Zz........ZZ....',
    '................',
  ],
}

// Tomando mate: sentada en el piso, ojos cerrados y la bombilla en la boca.
const MATE_SITTING = [
  ...Array(5).fill('.'.repeat(16)),
  ...TORSO.slice(0, 6),
  '..hhhhssssssh...',
  '..hhhsskssks....',
  '..hhhsssssss....',
  '..hhhSssmmbb....',
  '..hhh.SSss.gbg..',
  '..hhtttssttccc..',
  '..hhttttttsccc..',
  '..hhtttttsssc...',
  '..h.sttyyttt....',
  '....sttyyttt....',
  '....stttttt..zz.',
  '....jjjjjjjjjzz.',
  '....JJJJJJJJJZZ.',
]

// Colgada con el celu: la misma pose, con la pantalla en lugar del mate.
const MATE_TO_CELU: Record<string, string> = {
  '..hhhSssmmbb....': '..hhhSssmms.....',
  '..hhh.SSss.gbg..': '..hhh.SSss.kkk..',
  '..hhtttssttccc..': '..hhtttssttkVk..',
  '..hhttttttsccc..': '..hhttttttskVk..',
  '..hhtttttsssc...': '..hhtttttsskkk..',
}
const CELU_SITTING = MATE_SITTING.map((row) => MATE_TO_CELU[row] ?? row)

const PLAYER_FRAMES: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(LEGS).map(([name, legs]) => [name, [...TORSO, ...legs]])),
  mate: MATE_SITTING,
  celu: CELU_SITTING,
}

const MATE = [
  '........bb..',
  '.......b....',
  '..ggggbgg...',
  '..bbbbbbbb..',
  '...cccccc...',
  '..cooccccc..',
  '..cocccccc..',
  '..cccccccc..',
  '..cccccccc..',
  '...cccccc...',
]

const CAFE = [
  '....v..v....',
  '...v..v.....',
  '....v..v....',
  '..zzzzzzzz..',
  '..ZZZZZZZZ..',
  '..zzzzzzzz..',
  '..cccccccc..',
  '..cccccccc..',
  '...cccccc...',
  '...zzzzzz...',
]

// El vecino anti municipal, 16x24, mirando a la derecha.
const VECINO_PIERNAS = [
  '....dddddddd....',
  '....ddddddddd...',
  '....dddd.dddd...',
  '....dddd.dddd...',
  '.....ss...ss....',
  '.....zz...zz....',
  '.....NNN..NNN...',
]

const VECINO_QUIETO = [
  '................',
  '.....ssssss.....',
  '....ssssssss....',
  '...asssssssss...',
  '...aassssssss...',
  '...aasskssks....',
  '...aasskssks....',
  '....sssssssss...',
  '....ssaaaaaa....',
  '....sSssmmss....',
  '.....SSSSSS.....',
  '....zzzssszz....',
  '...szzzzzzzzs...',
  '...szzzzzzzzs...',
  '...szzzzzzzzzs..',
  '...szzzzzzzzzs..',
  '...sZzzzzzzzZs..',
]

// Colorado, a los gritos y con el brazo en alto.
const VECINO_GRITA = [
  '..............s.',
  '.....eeeeee...s.',
  '....eeeeeeee..s.',
  '...aeeeeeeeee.s.',
  '...aaekkeekke.s.',
  '...aaeekeekee.s.',
  '...aaeekeekee.s.',
  '....eeaaaaaa.ss.',
  '....eekkkkke.s..',
  '....eekmmmke.s..',
  '.....eekkke.ss..',
  '....zzzssszzss..',
  '...szzzzzzzzs...',
  '...szzzzzzzz....',
  '...szzzzzzzzz...',
  '...szzzzzzzzz...',
  '...sZzzzzzzzZ...',
]

// Lo pisaron: sentado, con los ojos cerrados.
const VECINO_SENTADO = [
  ...Array(5).fill('.'.repeat(16)),
  ...VECINO_QUIETO.slice(0, 5),
  '...aassssssss...',
  '...aaskkskkss...',
  '....sssssssss...',
  '....ssaaaaaa....',
  '....sSssssss....',
  '.....SSSSSS.....',
  '....zzzssszz....',
  '...szzzzzzzzs...',
  '...szzzzzzzzs...',
  '...szzzzzzzzzs..',
  '...szzzzzzzzzs..',
  '...sZzzzzzzzZs..',
  '....dddddddsszN.',
  '....dddddddsszN.',
]

// Paquete de yerba, 9x12: amarillo, con sol y franja verde.
const YERBA = [
  'wwwwwwwW.',
  'wDDDDDwWW',
  'wwDODwwWW',
  'wwOOOwwWW',
  'wOOOODDWW',
  'wOODDDwWW',
  'DDDzDwwWW',
  'DDDOOwwWW',
  'wOOOOwwWW',
  'wwwwwwwWW',
  'wDDDDDwWW',
  'wwwwwwwW.',
]

// El compañero que te muestra reels, 16x24, sentado en el cordón.
const COMPANERO_QUIETO = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '....kkkkkk......',
  '...kkkkkkkk.....',
  '..kkkkkkkkkk....',
  '..kkssssssss....',
  '..kssssksskS....',
  '...sssssssss....',
  '...skkkkkkks....',
  '....kkkmmkk.....',
  '.....kkkkk......',
  '....iiiziii.....',
  '...iiiizizzi....',
  '...iiiiisssVk...',
  '...iiiiiiissVk..',
  '...iiiiiiii.kk..',
  '...iiiiiiii.....',
  '...IIIIIIII.....',
  '....JJJJJJJJkk..',
  '....JJJJJJJJkkk.',
]

const COMPANERO_TIRA = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '....kkkkkk......',
  '...kkkkkkkk.....',
  '..kkkkkkkkkk....',
  '..kkssssssss....',
  '..kssssksskS....',
  '...sssssssss....',
  '...skkkkkkks....',
  '....kkkmmkk.....',
  '.....kkkkk......',
  '...iiiizizzisss.',
  '...iiiiiiii..sVk',
  '...iiiiiiii..sVk',
  '...iiiiiiii.....',
  '...iiiiiiii.kk..',
  '...iiiiiiii.....',
  '...IIIIIIII.....',
  '....JJJJJJJJkk..',
  '....JJJJJJJJkkk.',
]

const CELU = [
  'kkkkkk',
  'kVVVVk',
  'kVmmVk',
  'kVmmVk',
  'kVVVVk',
  'kyyyyk',
  'kVVVVk',
  'kkkkkk',
]

// La cucaracha de la oficina, 14x8.
const CUCARACHA = {
  runA: [
    '...........k..',
    '............k.',
    '..XXXXXXX.k...',
    '.XNNNNNNNXX...',
    'XNNoNNoNNNkX..',
    '.XXXXXXXXXX...',
    '..k..k..k.....',
    '.k..k..k......',
  ],
  runB: [
    '...........k..',
    '............k.',
    '..XXXXXXX.k...',
    '.XNNNNNNNXX...',
    'XNNoNNoNNNkX..',
    '.XXXXXXXXXX...',
    '...k..k..k....',
    '...k...k..k...',
  ],
  panza: [
    '..............',
    '..............',
    '..k..k..k.....',
    '...k..k..k....',
    '.XXXXXXXXXX...',
    'XooooooooXkX..',
    '.XNNNNNNNXX.k.',
    '..XXXXXXX.....',
  ],
  vuela: [
    '..bbb..bbb.k..',
    '...bbbbbb...k.',
    '..XXbbbXX.k...',
    '.XNNNNNNNXX...',
    'XNNoNNoNNNkX..',
    '.XXXXXXXXXX...',
    '..k..k..k.....',
    '..............',
  ],
}

// La silla de plástico blanca, 18x20: el asiento está a 12 del piso.
const SILLA = {
  sana: [
    '...zzzzzzzzzzzz...',
    '..zzzzzzzzzzzzzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzzzzzzzzzzzzz..',
    '.zzzzzzzzzzzzzzzz.',
    '.ZZZZZZZZZZZZZZZZ.',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
  ],
  abierta: [
    '...zzzzzzzzzzzz...',
    '..zzzzzzzzzzzzzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzZzzZzzZzzZzz..',
    '..zzzzzzzzzzzzzz..',
    '.zzzzzzzzzzzzzzzz.',
    '.ZZZZZZZZZZZZZZZZ.',
    '..zz..........zz..',
    '..zz..........zz..',
    '..zz..........zz..',
    '.zz............zz.',
    '.zz............zz.',
    '.zz............zz.',
    'zz..............zz',
    'zz..............zz',
    'zz..............zz',
    'zz..............zz',
  ],
  rota: [
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '......zzzzz.......',
    '.zz..zzZzzZzz.....',
    '..zzzzZzzZzzz...z.',
    'zzzzzzzzzzzzzz.zz.',
    '.ZZzzZZZZZZzzzzz..',
    'zz.zzz.....zzz.zz.',
    'zzz...zzzz....zzzz',
  ],
}

const PALA = [
  '..cccc..',
  '..c..c..',
  '..cccc..',
  '...oo...',
  '...oo...',
  '...oo...',
  '...oo...',
  '...oo...',
  '...oo...',
  '..bbbb..',
  '.bbbbbb.',
  '.bbZZbb.',
  '.bbZZbb.',
  '.bbbbbb.',
  '..bbbb..',
  '...bb...',
]

const plainTile = (c: string) => ['X'.repeat(16), ...Array(14).fill(`X${c.repeat(14)}X`), 'X'.repeat(16)]

const ASPHALT = 'q'.repeat(16)
const ROAD = ['Q'.repeat(16), 'Q'.repeat(16), ...Array(14).fill(ASPHALT)]
const LANE = [...Array(3).fill(ASPHALT), 'qqqqzzzzzzzzqqqq', 'qqqqzzzzzzzzqqqq', ...Array(11).fill(ASPHALT)]

const PRIZE = [
  'XXXXXXXXXXXXXXXX',
  'XyyyyyyyyyyyyyyX',
  'XyXyyyyyyyyyyXyX',
  'XyyyyXXXXXyyyyyX',
  'XyyyXXyyyXXyyyyX',
  'XyyyXXyyyXXyyyyX',
  'XyyyyyyyyXXyyyyX',
  'XyyyyyyyXXyyyyyX',
  'XyyyyyyXXyyyyyyX',
  'XyyyyyyXXyyyyyyX',
  'XyyyyyyyyyyyyyyX',
  'XyyyyyyXXyyyyyyX',
  'XyyyyyyXXyyyyyyX',
  'XyXyyyyyyyyyyXyX',
  'XyyyyyyyyyyyyyyX',
  'XXXXXXXXXXXXXXXX',
]

/** Dibuja cuadros ASCII del mismo tamaño, uno al lado del otro, en una textura. */
function makeTexture(scene: Phaser.Scene, key: string, frames: Record<string, string[]>) {
  const names = Object.keys(frames)
  const [w, h] = [frames[names[0]][0].length, frames[names[0]].length]
  const texture = scene.textures.createCanvas(key, w * names.length, h)!
  names.forEach((name, i) => {
    frames[name].forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === '.') return
        texture.context.fillStyle = PALETTE[c]
        texture.context.fillRect(i * w + x, y, 1, 1)
      }),
    )
    texture.add(name, 0, i * w, 0, w, h)
  })
  texture.refresh()
}

export const BUS_W = 60
export const BUS_H = 32

/** El bondi, mirando a la derecha. Son casi todos rectángulos, así que va con código y no en ASCII. */
function makeBus(scene: Phaser.Scene) {
  const texture = scene.textures.createCanvas('bus', BUS_W, BUS_H)!
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    texture.context.fillStyle = color
    texture.context.fillRect(x, y, w, h)
  }
  box('#f7f7f7', 2, 0, 56, 2) // techo
  box('#c8322b', 0, 2, 60, 25)
  box('#f7f7f7', 0, 17, 60, 2) // franja
  box('#ffd23e', 0, 19, 60, 1)
  for (const x of [3, 13, 23]) box('#bfe3f5', x, 6, 8, 9)
  box('#1a1020', 34, 6, 9, 21) // puerta
  box('#bfe3f5', 35, 7, 3, 18)
  box('#bfe3f5', 39, 7, 3, 18)
  box('#bfe3f5', 52, 10, 8, 6) // parabrisas
  box('#1a1020', 46, 2, 13, 7) // cartel con la línea
  const digits = { 5: ['###', '#..', '##.', '..#', '##.'], 8: ['###', '#.#', '###', '#.#', '###'] }
  ;[digits[5], digits[8]].forEach((rows, i) =>
    rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && box('#ffd23e', 49 + i * 4 + x, 3 + y, 1, 1))),
  )
  box('#2c2c34', 0, 26, 60, 2) // paragolpes
  box('#fff3b0', 57, 21, 3, 3) // faro
  for (const x of [8, 45]) {
    box('#1a1020', x + 1, 23, 7, 9)
    box('#1a1020', x, 24, 9, 7)
    box('#a9adba', x + 3, 26, 3, 3)
  }
  texture.refresh()
}

/** Genera las texturas y animaciones. Se puede llamar en cada reinicio de escena. */
export function createArt(scene: Phaser.Scene) {
  if (scene.textures.exists('player')) return

  makeTexture(scene, 'player', PLAYER_FRAMES)
  // El orden define el índice de cada tile en el mapa (ver Tile en level.ts).
  makeTexture(scene, 'tiles', { ground: plainTile('l'), prize: PRIZE, used: plainTile('u'), road: ROAD, lane: LANE })
  makeTexture(scene, 'vecino', {
    quieto: [...VECINO_QUIETO, ...VECINO_PIERNAS],
    grita: [...VECINO_GRITA, ...VECINO_PIERNAS],
    sentado: VECINO_SENTADO,
  })
  makeBus(scene)
  makeTexture(scene, 'companero', { quieto: COMPANERO_QUIETO, grita: COMPANERO_TIRA, sentado: COMPANERO_QUIETO })
  makeTexture(scene, 'celu', { celu: CELU })
  makeTexture(scene, 'cucaracha', CUCARACHA)
  makeTexture(scene, 'silla', SILLA)
  makeTexture(scene, 'pala', { pala: PALA })
  makeTexture(scene, 'yerba', { yerba: YERBA })
  makeTexture(scene, 'items', { mate: MATE, cafe: CAFE })

  scene.anims.create({
    key: 'run',
    frames: ['runA', 'pass', 'runB', 'pass'].map((frame) => ({ key: 'player', frame })),
    frameRate: 10,
    repeat: -1,
  })
}

const FLOOR_H = 28

/** La municipalidad, con el reloj en la torre. Con más de un piso es el castillo del final: torres y almenas. */
export function drawMunicipalidad(scene: Phaser.Scene, doorX: number, groundY: number, floors = 1) {
  const g = scene.add.graphics()
  const [wall, shade, glass] = [0xe9dfc7, 0xc4b591, 0x4a6f9c]
  const height = 64 + (floors - 1) * FLOOR_H
  const [left, top] = [doorX - 48, groundY - height]
  const battlements = (x: number, y: number, w: number) => {
    g.fillStyle(wall)
    for (let i = 0; i + 5 <= w; i += 9) g.fillRect(x + i, y - 5, 5, 5)
  }
  // Torre con el reloj, que marca la hora de entrada.
  g.fillStyle(wall).fillRect(doorX - 14, top - 24, 28, 24)
  g.fillStyle(shade).fillRect(doorX - 16, top - 26, 32, 3)
  g.fillStyle(0xffffff).fillRect(doorX - 6, top - 19, 12, 12)
  g.fillStyle(0x1a1020).fillRect(doorX - 1, top - 17, 2, 5).fillRect(doorX - 3, top - 13, 2, 2).fillRect(doorX - 5, top - 11, 2, 2)
  // Edificio, cornisa y escalón.
  g.fillStyle(wall).fillRect(left, top, 96, height)
  if (floors > 1) {
    battlements(doorX - 16, top - 26, 32)
    battlements(left, top, 96)
    for (const x of [left - 18, left + 92]) {
      g.fillStyle(wall).fillRect(x, top - 14, 22, height + 14)
      battlements(x, top - 14, 23)
      g.fillStyle(shade).fillRect(x, top - 14, 22, 3).fillRect(x, groundY - 4, 22, 4)
      g.fillStyle(glass)
      for (let y = top; y < groundY - 24; y += FLOOR_H) g.fillRect(x + 8, y, 6, 12)
    }
  }
  g.fillStyle(shade).fillRect(left - 3, top, 102, 4).fillRect(left - 3, groundY - 4, 102, 4)
  g.fillStyle(0x6d3d11).fillRect(doorX - 8, groundY - 30, 16, 30)
  g.fillStyle(glass)
  for (const x of [-40, -24, 16, 32]) {
    for (let f = 0; f < floors; f++) g.fillRect(doorX + x, groundY - 38 - f * FLOOR_H - (f ? 14 : 0), 8, 16)
  }
  scene.add.text(doorX, groundY - 51, 'MUNICIPALIDAD', { fontFamily: SMALL_FONT, fontSize: '8px', color: '#1a1020' }).setOrigin(0.5)
}
