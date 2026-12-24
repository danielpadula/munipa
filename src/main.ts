import '@fontsource/press-start-2p'
import '@fontsource/tiny5'
import * as Phaser from 'phaser'
import { clockText, isLate } from './clock'
import { hideCorreo, setupCorreo, showCorreo } from './correo'
import { CHECKPOINTS, LEVEL, NOMBRES, TILE, Tile, tramoAt } from './level'
import { BUS_H, BUS_W, FONT, SMALL_FONT, createArt, drawMunicipalidad } from './art'
import { setupMetrics, track } from './metrics'
import { TitleScene } from './title'
import { setupTouch, takeJump, touch } from './touch'

// Perillas del movimiento: acá se ajusta cómo se siente el juego.
const GRAVITY = 900
const RUN_SPEED = 130
const ACCEL = 600
const FRICTION = 800
const JUMP_SPEED = 360 // ~4,5 tiles de alto; las plataformas están a 4
const JUMP_CUT = 0.45 // al soltar el salto, conserva esta fracción de la velocidad
const COYOTE_MS = 80 // margen para saltar después de dejar el borde
const BUFFER_MS = 100 // margen para apretar salto antes de tocar el piso

const MATE_MS = 2000 // congelada tomando mate, a cambio de una vida
const CAFE_MS = 5000
const CAFE_BOOST = 1.5
const ITEM_SPEED = 40

const VECINO_RANGE = 110 // a qué distancia te ve
const VECINO_WARN_MS = 700 // grita, y recién después tira
const VECINO_REST_MS = 1300
const PALA_UP = 200 // más alto choca contra los ladrillos de arriba
const PALA_MAX_X = 200
const SHOUTS = {
  vecino: ['¡AGARRÁ LA PALA!', '¡ÑOQUIS!', '¡CON LA MÍA!'],
  companero: ['¡MIRÁ ESTE!', 'TE MANDO UNO', '¡NO SABÉS ESTE!'],
}

const CELU_SPEED = 150 // va derecho: se esquiva saltando
const NUBE_TAPS = 5 // toques de salto para bajar de la nube
const NUBE_MAX_MS = 8000
const NUBE_SPEED = 25 // lo que logran las flechas: poco
const NUBE_WOBBLE = 70 // lo que se va sola para cualquier lado
const NUBE_LAG_MS = 450 // cuánto tarda en hacerte caso
const NUBE_FEET_Y = 132 // flota apenas por encima de los ladrillos
const NUBE_CLOCK = 3 // el reloj corre al triple
const NUBE_REST_MS = 2000 // al bajar, un rato sin que la vuelvan a enganchar
const REELS = ['JAJAJA', 'UNO MÁS Y CORTO', 'MIRÁ ESTE', '5 MINUTITOS', 'OTRO MÁS', 'JAJ']
const VECINO_STUN_MS = 4000 // si lo pisás, queda sentado y mudo
const STOMP_BOUNCE = 220

const BUS_SPEED = 230
const BUS_WARN_MS = 1000 // bocinazo, y recién después aparece
const BUS_REST_MS = 3000
const BUS_GRIP = 0.9 // arriba del techo resbala un poco para atrás: hay que caminar para no caerse
const BUS_RIDE_MS = 900 // desde que se sube hasta que pincha
const BUS_BRAKE = 400
const ROAD_Y = 13 * TILE
const BUS_STOP_PX = 70 // lo que tarda en frenar cuando pincha
const BUS_CHASE_PX = 740 // lo que recorre hasta salir de la pantalla si ella va corriendo
const SPAWN_X = CHECKPOINTS[0] * TILE + 8
const roadAt = (x: number) => LEVEL[13][Math.floor(x / TILE)] === '='

const CUCA_RANGE = 150
const CUCA_SPEED = 80
const CUCA_FLIP_MS = 3000 // pisada queda panza arriba, y después sigue como si nada
const CUCA_WARN_MS = 600 // quieta y moviendo las antenas, antes de volar
const CUCA_FLY_UP = 180
const CUCA_FLY_GRAVITY = 300

const SILLA_MS = 1500 // lo que aguanta con ella arriba

const HURT_MS = 1500 // después de un golpe no le pueden pegar de nuevo

const YERBAS_PER_LIFE = 10
const LIVES = 3
const END_DELAY_MS = 500 // para no saltear el cartel final si venía apretando salto

/** El que tira cosas: el vecino, palas; el compañero, celulares con reels. */
interface Vecino {
  kind: keyof typeof SHOUTS
  sprite: Phaser.Physics.Arcade.Sprite
  shout: Phaser.GameObjects.Container | null
  throwAt: number | null // en tiempo de `elapsed`; null = no está por tirar
  restUntil: number
  stunnedUntil: number // 0 = está parado
  shouts: number
}

interface Cucaracha {
  sprite: Phaser.Physics.Arcade.Sprite
  dir: number // -1, 1, o 0 si está frenada
  nextAt: number // cuándo cambia de idea
  flyAt: number | null
  flying: boolean
  flippedUntil: number // 0 = está de pie
}

interface Silla {
  sprite: Phaser.Physics.Arcade.Sprite
  worn: number // ms que la usó; al llegar a SILLA_MS se parte
  forever: boolean // la de NO USAR es la única que no se rompe
}

class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private keys!: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space', Phaser.Input.Keyboard.Key>
  private ground!: Phaser.Tilemaps.TilemapLayer
  private vecinos: Vecino[] = []
  private cucas: Cucaracha[] = []
  private sillas: Silla[] = []
  private palas!: Phaser.Physics.Arcade.Group
  private buses!: Phaser.Physics.Arcade.Group
  private bus: Phaser.Physics.Arcade.Sprite | null = null
  private boardedAt: number | null = null
  private busBroken = false
  private busCloud: Phaser.GameObjects.Container | null = null
  private honk: Phaser.GameObjects.Container | null = null
  private busAt = 0 // en tiempo de `elapsed`: próximo bocinazo o, si ya sonó, la llegada
  private yerbaHud!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private clock!: Phaser.GameObjects.Text
  private cafeLabel!: Phaser.GameObjects.Text
  private slurp!: Phaser.GameObjects.Text
  // En tiempo de `elapsed`, el mismo reloj que ve el jugador.
  private mateUntil = 0
  private cafeUntil = 0
  private hurtUntil = 0
  private goalX = 0
  private doorX = 0
  private flag!: Phaser.GameObjects.Container
  private spawnX = SPAWN_X
  private tramo = -1 // el más lejano que pisó en esta partida
  // Vidas y hora sobreviven al reinicio de escena: caerse cuesta una vida y el tiempo perdido.
  private lives = LIVES
  private yerbas = 0
  private elapsed = 0
  private lost = 0 // minutos de más que se fueron mirando reels, en ms
  private taps = 0 // toques que faltan para bajar de la nube; 0 = no está colgada
  private nube: Phaser.GameObjects.Container | null = null
  private nubeUntil = 0
  private nubeVx = 0
  private nextReel = 0
  private reels = 0
  private celus!: Phaser.Physics.Arcade.Group
  private nubeHint!: Phaser.GameObjects.Text
  private endedAt: number | null = null
  private lastGrounded = -Infinity
  private lastJumpPress = -Infinity

  constructor() {
    super('game')
  }

  create() {
    // La escena se reinicia al morir y Phaser reutiliza la instancia.
    this.lastGrounded = -Infinity
    this.lastJumpPress = -Infinity
    this.mateUntil = 0
    this.cafeUntil = 0
    this.hurtUntil = 0
    this.taps = 0
    this.nube = null
    this.nubeUntil = 0
    this.bus = null
    this.honk = null
    this.busAt = 0
    this.busCloud = null

    if (!this.elapsed) track('partida', '', matchMedia('(pointer: coarse)').matches ? 'celular' : 'compu') // al caerse también pasa por acá, con el reloj andando

    createArt(this)

    const map = this.make.tilemap({
      data: LEVEL.map((row, y) => [...row].map((c) => (c === '#' ? Tile.ground : c === '=' ? (LEVEL[y - 1].includes('=') ? Tile.lane : Tile.road) : c === 'm' || c === 'c' ? Tile.prize : Tile.empty))),
      tileWidth: TILE,
      tileHeight: TILE,
    })
    this.ground = map.createLayer(0, map.addTilesetImage('tiles')!, 0, 0) as Phaser.Tilemaps.TilemapLayer
    this.ground.setCollision([Tile.ground, Tile.prize, Tile.used, Tile.road, Tile.lane])

    // El final: el mástil y, atrás, la municipalidad.
    this.goalX = map.widthInPixels - 19 * TILE
    this.doorX = map.widthInPixels - 7.5 * TILE
    drawMunicipalidad(this, this.doorX, ROAD_Y, 2)
    this.add.rectangle(this.goalX, ROAD_Y, 3, 88, 0xd5d9e2).setOrigin(0.5, 1)
    this.add.circle(this.goalX, ROAD_Y - 89, 3, 0xffd23e)
    const stripes = [-4, 0, 4].map((y) => this.add.rectangle(0, y, 20, 4, y ? 0x9fd0f5 : 0xffffff))
    this.flag = this.add.container(this.goalX + 12, ROAD_Y - 12, [...stripes, this.add.rectangle(0, 0, 3, 3, 0xffd23e)])

    this.player = this.physics.add.sprite(this.spawnX, 180, 'player', 'idle')
    // Más angosto que el dibujo: el pelo y los pies no chocan.
    this.player.body!.setSize(8, 22).setOffset(4, 2)
    this.player.setCollideWorldBounds(true)
    this.player.setMaxVelocity(RUN_SPEED, 400)
    this.player.setDragX(FRICTION)
    this.physics.add.collider(this.player, this.ground, () => this.headbutt())

    this.palas = this.physics.add.group()
    this.physics.add.collider(this.palas, this.ground, (pala) => pala.destroy())
    this.physics.add.overlap(this.player, this.palas, (_player, pala) => {
      if (this.hurt('pala')) (pala as Phaser.Physics.Arcade.Sprite).destroy()
    })
    this.celus = this.physics.add.group({ allowGravity: false })
    this.physics.add.collider(this.celus, this.ground, (celu) => celu.destroy())
    this.physics.add.overlap(this.player, this.celus, (_player, celu) => {
      if (this.startNube()) (celu as Phaser.Physics.Arcade.Sprite).destroy()
    })

    // Al bondi se le puede caer en el techo, y te lleva. De cualquier otro lado, te atropella.
    this.buses = this.physics.add.group({ allowGravity: false, immovable: true, frictionX: BUS_GRIP })
    this.physics.add.collider(this.player, this.buses, undefined, (_player, bus) => this.isOnRoof(bus as Phaser.Physics.Arcade.Sprite))
    this.physics.add.overlap(this.player, this.buses, (_player, bus) => {
      if (!this.busBroken && !this.isOnRoof(bus as Phaser.Physics.Arcade.Sprite)) this.hurt('bondi')
    })
    this.vecinos = LEVEL.flatMap((row, y) =>
      [...row].flatMap((c, x) => (c === 'v' || c === 'r' ? [this.addVecino(c === 'v' ? 'vecino' : 'companero', (x + 0.5) * TILE, (y + 1) * TILE)] : [])),
    )

    this.cucas = []
    this.sillas = []
    LEVEL.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === 'k') this.addCuca((x + 0.5) * TILE, (y + 1) * TILE)
        if (c === 's' || c === 'n') this.addSilla((x + 0.5) * TILE, (y + 1) * TILE, c === 'n')
      }),
    )

    LEVEL.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c !== 'y') return
        const yerba = this.physics.add.staticImage((x + 0.5) * TILE, (y + 0.5) * TILE, 'yerba')
        this.physics.add.overlap(this.player, yerba, () => this.takeYerba(yerba))
      }),
    )

    // Abajo queda abierto para poder caerse por los pozos.
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels, true, true, false, false)
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.player, true)

    const style = { fontFamily: FONT, fontSize: '8px', color: '#ffffff' }
    this.hud = this.add.text(8, 8, `VIDAS ${this.lives}`, style).setScrollFactor(0)
    this.add.image(13, 25, 'yerba').setScrollFactor(0)
    this.yerbaHud = this.add.text(21, 22, `x${this.yerbas}`, style).setScrollFactor(0)
    this.clock = this.add.text(248, 8, '', style).setOrigin(1, 0).setScrollFactor(0)

    this.cafeLabel = this.add.text(128, 8, 'CAFE!', style).setOrigin(0.5, 0).setScrollFactor(0).setVisible(false)

    this.nubeHint = this.add.text(128, 48, '¡APRETÁ SALTO!', style).setOrigin(0.5).setScrollFactor(0).setVisible(false)
    this.slurp = this.add.text(0, 0, 'FRRRR', style).setOrigin(0.5, 1).setVisible(false)

    this.keys = this.input.keyboard!.addKeys({
      left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D', up: 'UP', w: 'W', space: 'SPACE',
    }) as typeof this.keys
  }

  update(time: number, delta: number) {
    const { left, right, a, d, up, w, space } = this.keys
    const jumpKeys = [up, w, space]
    const body = this.player.body as Phaser.Physics.Arcade.Body

    // map + some: JustDown consume el evento, hay que consultar todas las teclas.
    const touchJump = takeJump()
    const pressed = jumpKeys.map((k) => Phaser.Input.Keyboard.JustDown(k)).some(Boolean) || touchJump.pressed
    const released = jumpKeys.map((k) => Phaser.Input.Keyboard.JustUp(k)).some(Boolean) || touchJump.released

    if (this.endedAt !== null) {
      if (pressed && time - this.endedAt > END_DELAY_MS) this.newGame()
      return
    }

    this.elapsed += delta
    if (this.taps) this.lost += delta * (NUBE_CLOCK - 1)
    const clockMs = this.elapsed + this.lost
    this.clock.setText(clockText(clockMs)).setColor(isLate(clockMs) ? '#ff5555' : this.taps ? '#ffd23e' : '#ffffff')

    const wanted = Number(right.isDown || d.isDown || touch.right) - Number(left.isDown || a.isDown || touch.left)
    if (this.taps) this.updateNube(pressed, wanted, delta)
    const flying = this.taps > 0
    const drinking = this.elapsed < this.mateUntil
    // El ruidito de la bombilla al terminar.
    this.slurp.setPosition(this.player.x, this.player.y - 10).setVisible(drinking && this.mateUntil - this.elapsed < 700)
    const boost = this.elapsed < this.cafeUntil ? CAFE_BOOST : 1
    this.cafeLabel.setVisible(boost > 1)
    this.player.setMaxVelocity(RUN_SPEED * boost, 400)
    this.player.anims.timeScale = boost

    const dir = drinking || flying ? 0 : wanted
    this.player.setAccelerationX(dir * ACCEL * boost)
    if (dir) this.player.setFlipX(dir < 0)

    if (body.blocked.down) this.lastGrounded = time
    if (pressed && !drinking && !flying) this.lastJumpPress = time

    if (time - this.lastGrounded <= COYOTE_MS && time - this.lastJumpPress <= BUFFER_MS) {
      this.player.setVelocityY(-JUMP_SPEED)
      this.lastGrounded = this.lastJumpPress = -Infinity
    }
    if (released && !flying && body.velocity.y < 0) {
      this.player.setVelocityY(body.velocity.y * JUMP_CUT)
    }

    if (body.blocked.down && dir) {
      this.player.anims.play('run', true)
    } else {
      this.player.anims.stop()
      this.player.setFrame(flying ? 'celu' : !body.blocked.down ? 'jump' : drinking ? 'mate' : 'idle')
    }

    this.player.setAlpha(this.elapsed < this.hurtUntil && Math.floor(this.elapsed / 80) % 2 ? 0.3 : 1)
    this.vecinos.forEach((p) => this.updateVecino(p))
    this.cucas.forEach((c) => this.updateCuca(c))
    this.sillas.forEach((s) => this.updateSilla(s, delta))
    this.updateBus()

    const tramo = tramoAt(this.player.x)
    if (tramo > this.tramo) {
      this.tramo = tramo
      track('tramo', NOMBRES[tramo], String(tramo))
    }

    if (this.player.x >= this.goalX) {
      const late = isLate(clockMs)
      track('tramo', 'la muni', String(NOMBRES.length))
      track(late ? 'llego_tarde' : 'llego', '', clockText(clockMs))
      this.arrive(late, () => this.end(`LLEGASTE ${clockText(clockMs)}`, late ? 'TARDE:\nCHAU PRESENTISMO' : 'PRESENTISMO\nCOBRADO'))
    } else if (this.player.y > LEVEL.length * TILE + 32) {
      const passed = CHECKPOINTS.map((c) => c * TILE + 8).filter((x) => x <= this.player.x)
      this.spawnX = passed.at(-1) ?? SPAWN_X
      if (this.loseLife('pozo')) this.scene.restart()
    }
  }

  private addVecino(kind: Vecino['kind'], x: number, bottom: number): Vecino {
    const sprite = this.physics.add.staticSprite(x, bottom - 12, kind, 'quieto')
    sprite.body.setSize(10, 20).setOffset(3, 4)
    const vecino: Vecino = { kind, sprite, shout: null, throwAt: null, restUntil: 0, stunnedUntil: 0, shouts: 0 }
    this.physics.add.overlap(this.player, sprite, () => this.touchVecino(vecino))
    return vecino
  }

  /** Si le cae encima lo sienta; si toca al vecino de costado, pierde una vida. El compañero ni se entera. */
  private touchVecino(p: Vecino) {
    if (p.stunnedUntil || this.taps || this.endedAt !== null) return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const fromAbove = body.velocity.y > 0 && body.bottom - p.sprite.body!.position.y < 10
    if (!fromAbove) {
      if (p.kind === 'vecino') this.hurt('vecino')
      return
    }
    this.player.setVelocityY(-STOMP_BOUNCE)
    this.stun(p)
  }

  private stun(p: Vecino) {
    this.hush(p)
    p.throwAt = null
    p.stunnedUntil = this.elapsed + VECINO_STUN_MS
    p.sprite.setFrame('sentado')
    p.shout = this.addCloud(p.sprite.x, p.sprite.y - 21, p.kind === 'vecino' ? '...' : 'JAJAJA')
  }

  private addCuca(x: number, bottom: number) {
    const sprite = this.physics.add.sprite(x, bottom - 4, 'cucaracha', 'runA')
    sprite.body.setSize(10, 6).setOffset(1, 2)
    this.physics.add.collider(sprite, this.ground)
    const cuca: Cucaracha = { sprite, dir: 0, nextAt: 0, flyAt: null, flying: false, flippedUntil: 0 }
    this.physics.add.overlap(this.player, sprite, () => this.touchCuca(cuca))
    this.cucas.push(cuca)
  }

  private touchCuca(c: Cucaracha) {
    if (c.flippedUntil || this.taps || this.endedAt !== null) return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    // Es tan bajita que los pies pueden tocar el piso en el mismo paso: importa de dónde venía.
    const fromAbove = body.velocity.y >= 0 && body.prev.y + body.height <= c.sprite.body!.position.y + 4
    if (!fromAbove) {
      this.hurt('cucaracha')
      return
    }
    this.player.setVelocityY(-STOMP_BOUNCE)
    c.flippedUntil = this.elapsed + CUCA_FLIP_MS
    c.flyAt = null
    c.flying = false
    c.sprite.setVelocity(0, 0).setGravityY(0).setFrame('panza')
  }

  /** Corre a los tirones, casi siempre hacia ella; cada tanto vuela. No se muere nunca. */
  private updateCuca(c: Cucaracha) {
    const { sprite } = c
    if (!sprite.active) return
    const body = sprite.body as Phaser.Physics.Arcade.Body
    if (sprite.y > LEVEL.length * TILE + 32) {
      sprite.disableBody(true, true)
      return
    }
    if (c.flippedUntil) {
      if (this.elapsed < c.flippedUntil) return
      c.flippedUntil = 0
      c.nextAt = this.elapsed + 300
      c.dir = 0
      sprite.setFrame('runA').setVelocityY(-80)
    }
    if (c.flying) {
      if (!body.blocked.down || body.velocity.y < 0) return
      c.flying = false
      c.dir = 0
      c.nextAt = this.elapsed + 500
      sprite.setGravityY(0).setFrame('runA')
    }
    const dx = this.player.x - sprite.x
    if (c.flyAt !== null) {
      sprite.setVelocityX(0).setFrame(Math.floor(this.elapsed / 60) % 2 ? 'vuela' : 'runA')
      if (this.elapsed < c.flyAt) return
      c.flyAt = null
      c.flying = true
      sprite.setFrame('vuela').setFlipX(dx < 0).setGravityY(CUCA_FLY_GRAVITY - GRAVITY).setVelocity(dx < 0 ? -CUCA_SPEED : CUCA_SPEED, -CUCA_FLY_UP)
      return
    }
    if (Math.abs(dx) > CUCA_RANGE) {
      sprite.setVelocityX(0)
      return
    }
    if (this.elapsed >= c.nextAt) {
      const toHer = Math.random() < 0.7 ? Math.sign(dx) : -Math.sign(dx)
      if (c.dir) {
        c.dir = 0
        c.nextAt = this.elapsed + Phaser.Math.Between(150, 450)
      } else if (Math.random() < 0.2) {
        c.flyAt = this.elapsed + CUCA_WARN_MS
        this.floatText('¡VUELA!', '#ffffff')
        return
      } else {
        c.dir = toHer || 1
        c.nextAt = this.elapsed + Phaser.Math.Between(300, 800)
      }
    }
    // Pega la vuelta en las paredes y en el borde de los pozos.
    const edge = body.blocked.down && !this.ground.getTileAtWorldXY(sprite.x + c.dir * 8, body.bottom + 4)
    if (edge || (c.dir < 0 && body.blocked.left) || (c.dir > 0 && body.blocked.right)) c.dir = -c.dir
    sprite.setVelocityX(c.dir * CUCA_SPEED)
    if (!c.dir) return
    sprite.setFlipX(c.dir < 0).setFrame(Math.floor(this.elapsed / 70) % 2 ? 'runA' : 'runB')
  }

  private addSilla(x: number, bottom: number, forever: boolean) {
    const sprite = this.physics.add.staticSprite(x, bottom - 10, 'silla', 'sana').setDepth(-1)
    sprite.body.setSize(16, 4).setOffset(1, 8)
    // Solo sostiene de arriba: por la vereda se pasa por delante.
    this.physics.add.collider(this.player, sprite, undefined, () => {
      const body = this.player.body as Phaser.Physics.Arcade.Body
      return body.velocity.y >= 0 && body.bottom <= sprite.body.position.y + 8
    })
    if (forever) this.add.text(x, bottom - 21, 'NO USAR', { fontFamily: SMALL_FONT, fontSize: '8px', color: '#b5424a', backgroundColor: '#ffffff', padding: { x: 2, y: 0 } }).setOrigin(0.5, 1).setDepth(-1)
    this.sillas.push({ sprite, worn: 0, forever })
  }

  private updateSilla(s: Silla, delta: number) {
    if (s.forever || s.worn >= SILLA_MS) return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const seat = s.sprite.body as Phaser.Physics.Arcade.StaticBody
    if (!body.touching.down || Math.abs(body.bottom - seat.position.y) > 2 || body.right <= seat.left || body.left >= seat.right) return
    s.worn += delta
    if (s.worn < SILLA_MS) {
      s.sprite.setFrame('abierta')
      return
    }
    seat.enable = false
    s.sprite.setFrame('rota')
    const crac = this.addCloud(s.sprite.x, s.sprite.y - 38, '¡CRAC!')
    this.time.delayedCall(900, () => this.popCloud(crac))
  }

  private isOnRoof(bus: Phaser.Physics.Arcade.Sprite) {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    return body.velocity.y >= 0 && body.bottom <= bus.body!.position.y + 10
  }

  private updateBus() {
    const camera = this.cameras.main
    if (this.bus) {
      const bus = this.bus
      // Al viejo también se lo lleva puesto.
      for (const p of this.vecinos) {
        if (!p.stunnedUntil && !this.busBroken && Math.abs(p.sprite.x - bus.x) < BUS_W / 2) this.stun(p)
      }
      this.updateFlatTyre(bus)
      // Por la izquierda solo si está roto: el que anda nace justo en ese borde.
      const leftBehind = this.busBroken && bus.x + BUS_W / 2 < camera.scrollX
      if (leftBehind || bus.x - BUS_W / 2 > camera.scrollX + camera.width) {
        if (this.busCloud) this.popCloud(this.busCloud)
        this.busCloud = null
        bus.destroy()
        this.bus = null
        this.busAt = this.elapsed + BUS_REST_MS
      }
      return
    }
    if (this.elapsed < this.busAt) return
    // Solo donde la avenida alcanza para que cruce toda la pantalla.
    const clear = roadAt(camera.scrollX) && roadAt(camera.scrollX + BUS_CHASE_PX)
    if (!this.honk) {
      if (!clear) return
      this.honk = this.addCloud(28, ROAD_Y - 40, '¡PIIII!').setScrollFactor(0, 0, true)
      this.busAt = this.elapsed + BUS_WARN_MS
      return
    }
    this.popCloud(this.honk)
    this.honk = null
    if (!clear) return
    this.bus = this.buses.create(camera.scrollX - BUS_W / 2, ROAD_Y - BUS_H / 2, 'bus') as Phaser.Physics.Arcade.Sprite
    this.bus.setDepth(-1).setVelocityX(BUS_SPEED)
    this.boardedAt = null
    this.busBroken = false
  }

  /** Si ella se subió (o se acaba la avenida), pincha: la despide para adelante, frena y queda ahí de plataforma. */
  private updateFlatTyre(bus: Phaser.Physics.Arcade.Sprite) {
    const riding = this.player.body!.touching.down && this.isOnRoof(bus) && Math.abs(this.player.x - bus.x) < BUS_W / 2 + 4
    if (riding && this.boardedAt === null) this.boardedAt = this.elapsed
    const rode = this.boardedAt !== null && this.elapsed >= this.boardedAt + BUS_RIDE_MS
    if (!this.busBroken && !rode && roadAt(bus.x + BUS_W / 2 + BUS_STOP_PX)) return

    if (!this.busBroken) {
      this.busBroken = true
      bus.setDragX(BUS_BRAKE).setAngle(-3)
      if (riding) this.player.setVelocity(RUN_SPEED, -STOMP_BOUNCE)
      this.busCloud = this.addCloud(bus.x, ROAD_Y - BUS_H - 14, '¡PUM!')
    } else if (this.busCloud && bus.body!.velocity.x === 0) {
      this.popCloud(this.busCloud)
      this.busCloud = null
      const bye = this.addCloud(bus.x, ROAD_Y - BUS_H - 14, 'HASTA ACÁ LLEGAMOS')
      this.time.delayedCall(2500, () => this.popCloud(bye))
      this.time.addEvent({ delay: 250, repeat: 12, callback: () => this.addSmoke(bus.x - BUS_W / 2 + 4, ROAD_Y - 10) })
    }
  }

  private addSmoke(x: number, y: number) {
    const puff = this.add.circle(x, y, 3, 0x6b6b75).setDepth(-1)
    this.tweens.add({ targets: puff, x: x - 14, y: y - 30, scale: 2, alpha: 0, duration: 900, onComplete: () => puff.destroy() })
  }

  private hush(p: Vecino) {
    if (p.shout) this.popCloud(p.shout)
    p.shout = null
  }

  private updateVecino(p: Vecino) {
    if (p.stunnedUntil) {
      if (this.elapsed < p.stunnedUntil) return
      p.stunnedUntil = 0
      p.restUntil = this.elapsed + VECINO_REST_MS
      p.sprite.setFrame('quieto')
      this.hush(p)
    }
    const dx = this.player.x - p.sprite.x
    p.sprite.setFlipX(dx < 0)
    if (p.throwAt === null) {
      if (this.elapsed < p.restUntil || Math.abs(dx) > VECINO_RANGE) return
      if (p.kind === 'companero' && (this.taps || this.elapsed < this.nubeUntil)) return
      p.throwAt = this.elapsed + VECINO_WARN_MS
      p.shout = this.addCloud(p.sprite.x, p.sprite.y - 26, SHOUTS[p.kind][p.shouts++ % SHOUTS[p.kind].length])
    } else if (this.elapsed >= p.throwAt) {
      p.throwAt = null
      this.hush(p)
      p.restUntil = this.elapsed + VECINO_REST_MS
      if (p.kind === 'companero') this.throwCelu(p.sprite, dx)
      else this.throwPala(p.sprite, dx)
    }
    p.sprite.setFrame(p.throwAt === null ? 'quieto' : 'grita')
  }

  private throwCelu(from: Phaser.Physics.Arcade.Sprite, dx: number) {
    const celu: Phaser.Physics.Arcade.Sprite = this.celus.create(from.x, from.y + 2, 'celu')
    celu.setVelocityX(dx < 0 ? -CELU_SPEED : CELU_SPEED)
    this.time.delayedCall(1300, () => celu.destroy())
  }

  private throwPala(from: Phaser.Physics.Arcade.Sprite, dx: number) {
    // Apunta a donde estás ahora: si te movés, no te pega.
    const flightS = (2 * PALA_UP) / GRAVITY
    const pala: Phaser.Physics.Arcade.Sprite = this.palas.create(from.x, from.y - 6, 'pala')
    pala.setVelocity(Phaser.Math.Clamp(dx / flightS, -PALA_MAX_X, PALA_MAX_X), -PALA_UP)
    pala.setAngularVelocity(dx < 0 ? -720 : 720)
    pala.body!.setSize(8, 8)
    this.time.delayedCall(3000, () => pala.destroy()) // por si cae en un pozo
  }

  /** La agarró un reel: se sube a la nube. Devuelve false si ahora no la pueden enganchar. */
  private startNube() {
    if (this.endedAt !== null || this.taps || this.elapsed < this.nubeUntil) return false
    this.taps = NUBE_TAPS
    this.nubeUntil = this.elapsed + NUBE_MAX_MS
    this.nextReel = 0
    this.nubeVx = 0
    this.mateUntil = 0
    this.lastJumpPress = -Infinity
    ;(this.player.body as Phaser.Physics.Arcade.Body).setAllowGravity(false)
    const puffs = [[-14, 4, 7], [-6, 8, 8], [4, 9, 8], [13, 5, 7], [-10, -2, 6], [10, -2, 6], [0, 2, 9]]
    this.nube = this.add.container(this.player.x, this.player.y, puffs.map(([x, y, r]) => this.add.circle(x, y, r, 0xf4ecff))).setDepth(-1)
    return true
  }

  /** Flota a los tumbos: las flechas influyen poco y tarde. Cada toque de salto achica la nube, hasta que explota. */
  private updateNube(pressed: boolean, wanted: number, delta: number) {
    if (pressed) this.taps--
    if (this.taps <= 0 || this.elapsed >= this.nubeUntil) {
      this.endNube()
      return
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const t = this.elapsed
    // Dos ondas de ritmos distintos: se va para cualquier lado, pero sin saltos bruscos.
    const wobble = (Math.sin(t / 190) + Math.sin(t / 430)) / 2
    const targetVx = wanted * NUBE_SPEED + wobble * 2 * NUBE_WOBBLE
    this.nubeVx += (targetVx - this.nubeVx) * Math.min(1, delta / NUBE_LAG_MS)
    if (wanted) this.player.setFlipX(wanted < 0)
    this.player.setAngle(wobble * 12)
    const targetY = NUBE_FEET_Y + Math.sin(t / 300) * 5 + Math.sin(t / 170) * 3
    this.player.setVelocity(this.nubeVx, Phaser.Math.Clamp((targetY - body.bottom) * 4, -90, 90))
    this.nube!.setAngle(-wobble * 10).setPosition(this.player.x, this.player.y + 6).setScale(0.6 + 0.12 * this.taps)
    this.nubeHint.setVisible(this.elapsed % 500 < 320)

    if (this.elapsed < this.nextReel) return
    this.nextReel = this.elapsed + 650
    const side = this.reels % 2 ? 1 : -1
    const reel = this.add
      .text(this.player.x + side * 30, this.player.y - 12, REELS[this.reels++ % REELS.length], { fontFamily: SMALL_FONT, fontSize: '8px', color: '#ffffff', stroke: '#6b4fa0', strokeThickness: 2 })
      .setOrigin(0.5)
    this.tweens.add({ targets: reel, x: reel.x + side * 8, y: reel.y - 26, alpha: 0, duration: 1300, onComplete: () => reel.destroy() })
  }

  private endNube() {
    this.taps = 0
    this.nubeUntil = this.elapsed + NUBE_REST_MS
    this.nubeHint.setVisible(false)
    this.player.setAngle(0)
    if (this.nube) this.popCloud(this.nube)
    this.nube = null
    ;(this.player.body as Phaser.Physics.Arcade.Body).setAllowGravity(true)
    this.floatText('¿QUÉ HORA ES?', '#ffffff')
  }

  /** Un grito adentro de una nubecita. */
  private addCloud(x: number, y: number, message: string) {
    const text = this.add.text(0, 0, message, { fontFamily: SMALL_FONT, fontSize: '8px', color: '#000000' }).setOrigin(0.5)
    const puffs = Math.max(2, Math.ceil(text.width / 8))
    const circles = Array.from({ length: puffs }, (_, i) => this.add.circle((i - (puffs - 1) / 2) * 8, 0, 7, 0xffffff))
    const tail = [this.add.circle(0, 9, 2, 0xffffff), this.add.circle(0, 13, 1, 0xffffff)]
    const cloud = this.add.container(x, y, [...circles, ...tail, text]).setScale(0)
    this.tweens.add({ targets: cloud, scale: 1, duration: 120, ease: 'Back.easeOut' })
    return cloud
  }

  /** La nubecita se deshace: el texto se va y las bolitas se separan y achican. */
  private popCloud(cloud: Phaser.GameObjects.Container) {
    for (const part of cloud.list as (Phaser.GameObjects.Arc | Phaser.GameObjects.Text)[]) {
      if (part.type === 'Text') part.setVisible(false)
      else this.tweens.add({ targets: part, x: part.x * 1.3, y: part.y - Phaser.Math.Between(4, 14), scale: 0, duration: Phaser.Math.Between(250, 450) })
    }
    this.time.delayedCall(500, () => cloud.destroy())
  }

  /** Un golpe. Devuelve false si le acaban de pegar. Tomando mate también cobra: ese es el riesgo de sentarse. */
  private hurt(by: string) {
    if (this.endedAt !== null || this.elapsed < this.hurtUntil) return false
    this.hurtUntil = this.elapsed + HURT_MS
    if (this.taps) this.endNube() // un golpe la baja a la realidad
    this.floatText('-1 VIDA', '#ff5555')
    this.loseLife(by)
    return true
  }

  /** Devuelve true si todavía le quedan vidas. */
  private loseLife(by: string) {
    track('vida', NOMBRES[tramoAt(this.player.x)], by)
    this.lives--
    this.hud.setText(`VIDAS ${this.lives}`)
    if (this.lives > 0) return true
    track('sin_vidas', NOMBRES[tramoAt(this.player.x)], by)
    this.end('SIN VIDAS', '') // acá va a ir el artículo 58
    return false
  }

  private floatText(text: string, color: string) {
    const label = this.add
      .text(this.player.x, this.player.y - 12, text, { fontFamily: FONT, fontSize: '8px', color, stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1)
    this.tweens.add({ targets: label, y: '-=24', duration: 1200, ease: 'Cubic.easeOut', onComplete: () => label.destroy() })
  }

  /** Si acaba de pegar con la cabeza en un bloque, lo sacude; si tenía premio, sale por arriba. */
  private headbutt() {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (!body.blocked.up || this.taps) return
    // Primero el centro de la cabeza: si toca dos bloques, gana el que tiene encima, salvo que el otro tenga premio.
    const touched = [body.center.x, body.left, body.right - 1].map((x) => this.ground.getTileAtWorldXY(x, body.top - 2))
    const tile = touched.find((t) => t?.index === Tile.prize) ?? touched.find((t) => t)
    if (!tile || tile.index === Tile.used) return

    // Solo se mueve el dibujo: el choque sigue en su lugar.
    const restY = tile.y * TILE
    this.tweens.killTweensOf(tile)
    this.tweens.add({ targets: tile, pixelY: { from: restY, to: restY - 6 }, duration: 70, yoyo: true })
    if (tile.index !== Tile.prize) return

    const isMate = LEVEL[tile.y][tile.x] === 'm'
    this.ground.putTileAt(Tile.used, tile.x, tile.y)

    const item = this.physics.add.sprite((tile.x + 0.5) * TILE, (tile.y + 0.5) * TILE, 'items', isMate ? 'mate' : 'cafe')
    item.setDepth(-1) // sale de atrás del bloque
    item.body.enable = false
    this.tweens.add({
      targets: item,
      y: item.y - TILE,
      duration: 300,
      onComplete: () => {
        item.enableBody(true, item.x, item.y, true, true)
        item.setBounceX(1).setVelocityX(ITEM_SPEED)
        this.physics.add.collider(item, this.ground)
        this.physics.add.overlap(this.player, item, () => {
          item.destroy()
          if (isMate) this.drinkMate()
          else this.cafeUntil = this.elapsed + CAFE_MS
        })
      },
    })
  }

  private takeYerba(yerba: Phaser.Physics.Arcade.Image) {
    yerba.disableBody()
    this.tweens.add({ targets: yerba, y: '-=14', alpha: 0, duration: 250, onComplete: () => yerba.destroy() })
    this.yerbas++
    if (this.yerbas === YERBAS_PER_LIFE) {
      this.yerbas = 0
      this.gainLife()
    }
    this.yerbaHud.setText(`x${this.yerbas}`)
  }

  private gainLife() {
    this.lives++
    this.hud.setText(`VIDAS ${this.lives}`)
    this.floatText('+1 VIDA', '#ffd23e')
  }

  private drinkMate() {
    this.gainLife()
    this.mateUntil = this.elapsed + MATE_MS
    this.lastJumpPress = -Infinity
    this.player.setVelocityX(0)
  }

  /** Se iza la bandera, ella camina hasta la puerta, entra y ficha. */
  private arrive(late: boolean, done: () => void) {
    if (this.taps) this.endNube()
    this.endedAt = Infinity // ya no se juega, y todavía no se puede reiniciar
    this.physics.pause()
    this.slurp.setVisible(false)
    this.cafeLabel.setVisible(false)
    this.player.setAlpha(1).setFlipX(false).anims.timeScale = 1
    this.tweens.add({ targets: this.flag, y: ROAD_Y - 80, duration: 900 })
    const feet = ROAD_Y - 12
    this.tweens.chain({
      targets: this.player,
      tweens: [
        { y: feet, duration: Math.max(1, (feet - this.player.y) * 5) },
        { x: this.doorX, duration: (this.doorX - this.player.x) * 10, onStart: () => this.player.anims.play('run', true) },
      ],
      onComplete: () => {
        this.player.setVisible(false)
        const cloud = this.addCloud(this.doorX, ROAD_Y - 46, late ? '¿OTRA VEZ TARDE?' : '¡FICHÓ!')
        this.time.delayedCall(1100, () => {
          this.popCloud(cloud)
          done()
        })
      },
    })
  }

  private end(title: string, detail: string) {
    this.endedAt = this.time.now
    showCorreo()
    this.player.setAlpha(1)
    this.physics.pause()
    this.player.anims.stop()
    this.add
      .text(128, 68, [title, detail, 'SALTO: OTRA VEZ'].filter(Boolean).join('\n\n'), {
        fontFamily: FONT, fontSize: '8px', color: '#ffffff', backgroundColor: '#000000',
        align: 'center', lineSpacing: 4, padding: { x: 12, y: 12 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
  }

  private newGame() {
    hideCorreo()
    this.tramo = -1
    this.lives = LIVES
    this.yerbas = 0
    this.elapsed = 0
    this.lost = 0
    this.spawnX = SPAWN_X
    this.endedAt = null
    this.scene.restart()
  }
}

// El texto se dibuja en el canvas: la fuente tiene que estar cargada antes. Si falla, usa la del sistema.
await Promise.allSettled([FONT, SMALL_FONT].map((font) => document.fonts.load(`8px ${font}`)))

setupTouch()
setupMetrics()
setupCorreo()

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 256,
  height: 240,
  pixelArt: true,
  backgroundColor: '#5c94fc',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY } } },
  scene: [TitleScene, GameScene],
})

// Para inspeccionar desde la consola en desarrollo.
if (import.meta.env.DEV) Object.assign(window, { game })
