import type * as Phaser from 'phaser'

// La piba rolinga, dibujada en ASCII mirando a la derecha. '.' = transparente.
export const FRAME_W = 16
export const FRAME_H = 24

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
}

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

const FRAMES = Object.keys(LEGS) as (keyof typeof LEGS)[]

/** Genera la textura 'player' y sus animaciones. Se puede llamar en cada reinicio de escena. */
export function createPlayerArt(scene: Phaser.Scene) {
  if (scene.textures.exists('player')) return

  const texture = scene.textures.createCanvas('player', FRAME_W * FRAMES.length, FRAME_H)!
  FRAMES.forEach((name, i) => {
    ;[...TORSO, ...LEGS[name]].forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === '.') return
        texture.context.fillStyle = PALETTE[c]
        texture.context.fillRect(i * FRAME_W + x, y, 1, 1)
      }),
    )
    texture.add(name, 0, i * FRAME_W, 0, FRAME_W, FRAME_H)
  })
  texture.refresh()

  scene.anims.create({
    key: 'run',
    frames: ['runA', 'pass', 'runB', 'pass'].map((frame) => ({ key: 'player', frame })),
    frameRate: 10,
    repeat: -1,
  })
}
