import type * as Phaser from 'phaser'

// Todo el arte, dibujado en ASCII: cada letra es un píxel. '.' = transparente.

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

const PLAYER_FRAMES: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(LEGS).map(([name, legs]) => [name, [...TORSO, ...legs]])),
  mate: MATE_SITTING,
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

/** Genera las texturas y animaciones. Se puede llamar en cada reinicio de escena. */
export function createArt(scene: Phaser.Scene) {
  if (scene.textures.exists('player')) return

  makeTexture(scene, 'player', PLAYER_FRAMES)
  // El orden define el índice de cada tile en el mapa (ver Tile en level.ts).
  makeTexture(scene, 'tiles', { ground: plainTile('l'), prize: PRIZE, used: plainTile('u') })
  makeTexture(scene, 'vecino', {
    quieto: [...VECINO_QUIETO, ...VECINO_PIERNAS],
    grita: [...VECINO_GRITA, ...VECINO_PIERNAS],
    sentado: VECINO_SENTADO,
  })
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
