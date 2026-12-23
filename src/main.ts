import '@fontsource/press-start-2p'
import '@fontsource/tiny5'
import * as Phaser from 'phaser'
import { clockText, isLate } from './clock'
import { LEVEL, TILE, Tile } from './level'
import { createArt } from './art'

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
const SHOUTS = ['¡AGARRÁ LA PALA!', '¡ÑOQUIS!', '¡CON LA MÍA!']
const VECINO_STUN_MS = 4000 // si lo pisás, queda sentado y mudo
const STOMP_BOUNCE = 220
const HURT_MS = 1500 // después de un golpe no le pueden pegar de nuevo

const YERBAS_PER_LIFE = 10
const LIVES = 3
const FONT = '"Press Start 2P"'
const SMALL_FONT = 'Tiny5' // 5 píxeles de alto, para los gritos
const END_DELAY_MS = 500 // para no saltear el cartel final si venía apretando salto

interface Vecino {
  sprite: Phaser.Physics.Arcade.Sprite
  shout: Phaser.GameObjects.Container | null
  throwAt: number | null // en tiempo de `elapsed`; null = no está por tirar
  restUntil: number
  stunnedUntil: number // 0 = está parado
  shouts: number
}

class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private keys!: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space', Phaser.Input.Keyboard.Key>
  private ground!: Phaser.Tilemaps.TilemapLayer
  private vecinos: Vecino[] = []
  private palas!: Phaser.Physics.Arcade.Group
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
  // Vidas y hora sobreviven al reinicio de escena: caerse cuesta una vida y el tiempo perdido.
  private lives = LIVES
  private yerbas = 0
  private elapsed = 0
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

    createArt(this)

    const map = this.make.tilemap({
      data: LEVEL.map((row) => [...row].map((c) => (c === '#' ? Tile.ground : c === 'm' || c === 'c' ? Tile.prize : Tile.empty))),
      tileWidth: TILE,
      tileHeight: TILE,
    })
    this.ground = map.createLayer(0, map.addTilesetImage('tiles')!, 0, 0) as Phaser.Tilemaps.TilemapLayer
    this.ground.setCollision([Tile.ground, Tile.prize, Tile.used])

    // Parada provisoria: el final del nivel.
    this.makePlaceholder('stop', 4, 40, 0xffd23e)
    this.goalX = map.widthInPixels - 3 * TILE
    this.add.image(this.goalX, 13 * TILE, 'stop').setOrigin(0.5, 1)

    this.player = this.physics.add.sprite(40, 180, 'player', 'idle')
    // Más angosto que el dibujo: el pelo y los pies no chocan.
    this.player.body!.setSize(8, 22).setOffset(4, 2)
    this.player.setCollideWorldBounds(true)
    this.player.setMaxVelocity(RUN_SPEED, 400)
    this.player.setDragX(FRICTION)
    this.physics.add.collider(this.player, this.ground, () => this.headbutt())

    this.palas = this.physics.add.group()
    this.physics.add.collider(this.palas, this.ground, (pala) => pala.destroy())
    this.physics.add.overlap(this.player, this.palas, (_player, pala) => {
      if (this.hurt()) (pala as Phaser.Physics.Arcade.Sprite).destroy()
    })
    this.vecinos = LEVEL.flatMap((row, y) =>
      [...row].flatMap((c, x) => (c === 'v' ? [this.addVecino((x + 0.5) * TILE, (y + 1) * TILE)] : [])),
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

    this.slurp = this.add.text(0, 0, 'FRRRR', style).setOrigin(0.5, 1).setVisible(false)

    this.keys = this.input.keyboard!.addKeys({
      left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D', up: 'UP', w: 'W', space: 'SPACE',
    }) as typeof this.keys
  }

  update(time: number, delta: number) {
    const { left, right, a, d, up, w, space } = this.keys
    const jumpKeys = [up, w, space]
    const body = this.player.body as Phaser.Physics.Arcade.Body

    if (this.endedAt !== null) {
      const pressed = jumpKeys.map((k) => Phaser.Input.Keyboard.JustDown(k)).some(Boolean)
      if (pressed && time - this.endedAt > END_DELAY_MS) this.newGame()
      return
    }

    this.elapsed += delta
    this.clock.setText(clockText(this.elapsed)).setColor(isLate(this.elapsed) ? '#ff5555' : '#ffffff')

    const drinking = this.elapsed < this.mateUntil
    // El ruidito de la bombilla al terminar.
    this.slurp.setPosition(this.player.x, this.player.y - 10).setVisible(drinking && this.mateUntil - this.elapsed < 700)
    const boost = this.elapsed < this.cafeUntil ? CAFE_BOOST : 1
    this.cafeLabel.setVisible(boost > 1)
    this.player.setMaxVelocity(RUN_SPEED * boost, 400)
    this.player.anims.timeScale = boost

    const dir = drinking ? 0 : Number(right.isDown || d.isDown) - Number(left.isDown || a.isDown)
    this.player.setAccelerationX(dir * ACCEL * boost)
    if (dir) this.player.setFlipX(dir < 0)

    if (body.blocked.down) this.lastGrounded = time
    // map + some: JustDown consume el evento, hay que consultar todas las teclas.
    if (jumpKeys.map((k) => Phaser.Input.Keyboard.JustDown(k)).some(Boolean) && !drinking) this.lastJumpPress = time

    if (time - this.lastGrounded <= COYOTE_MS && time - this.lastJumpPress <= BUFFER_MS) {
      this.player.setVelocityY(-JUMP_SPEED)
      this.lastGrounded = this.lastJumpPress = -Infinity
    }
    if (jumpKeys.map((k) => Phaser.Input.Keyboard.JustUp(k)).some(Boolean) && body.velocity.y < 0) {
      this.player.setVelocityY(body.velocity.y * JUMP_CUT)
    }

    if (body.blocked.down && dir) {
      this.player.anims.play('run', true)
    } else {
      this.player.anims.stop()
      this.player.setFrame(!body.blocked.down ? 'jump' : drinking ? 'mate' : 'idle')
    }

    this.player.setAlpha(this.elapsed < this.hurtUntil && Math.floor(this.elapsed / 80) % 2 ? 0.3 : 1)
    this.vecinos.forEach((p) => this.updateVecino(p))

    if (this.player.x >= this.goalX) {
      const late = isLate(this.elapsed)
      this.end(`LLEGASTE ${clockText(this.elapsed)}`, late ? 'TARDE:\nCHAU PRESENTISMO' : 'PRESENTISMO\nCOBRADO')
    } else if (this.player.y > LEVEL.length * TILE + 32) {
      if (this.loseLife()) this.scene.restart()
    }
  }

  private addVecino(x: number, bottom: number): Vecino {
    const sprite = this.physics.add.staticSprite(x, bottom - 12, 'vecino', 'quieto')
    sprite.body.setSize(10, 20).setOffset(3, 4)
    const vecino: Vecino = { sprite, shout: null, throwAt: null, restUntil: 0, stunnedUntil: 0, shouts: 0 }
    this.physics.add.overlap(this.player, sprite, () => this.touchVecino(vecino))
    return vecino
  }

  /** Si le cae encima lo sienta; si lo toca de costado, pierde una vida. */
  private touchVecino(p: Vecino) {
    if (p.stunnedUntil || this.endedAt !== null) return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const fromAbove = body.velocity.y > 0 && body.bottom - p.sprite.body!.position.y < 10
    if (!fromAbove) {
      this.hurt()
      return
    }
    this.player.setVelocityY(-STOMP_BOUNCE)
    this.hush(p)
    p.throwAt = null
    p.stunnedUntil = this.elapsed + VECINO_STUN_MS
    p.sprite.setFrame('sentado')
    p.shout = this.addCloud(p.sprite.x, p.sprite.y - 21, '...')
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
      p.throwAt = this.elapsed + VECINO_WARN_MS
      p.shout = this.addCloud(p.sprite.x, p.sprite.y - 26, SHOUTS[p.shouts++ % SHOUTS.length])
    } else if (this.elapsed >= p.throwAt) {
      p.throwAt = null
      this.hush(p)
      p.restUntil = this.elapsed + VECINO_REST_MS
      // Apunta a donde estás ahora: si te movés, no te pega.
      const flightS = (2 * PALA_UP) / GRAVITY
      const pala: Phaser.Physics.Arcade.Sprite = this.palas.create(p.sprite.x, p.sprite.y - 6, 'pala')
      pala.setVelocity(Phaser.Math.Clamp(dx / flightS, -PALA_MAX_X, PALA_MAX_X), -PALA_UP)
      pala.setAngularVelocity(dx < 0 ? -720 : 720)
      pala.body!.setSize(8, 8)
      this.time.delayedCall(3000, () => pala.destroy()) // por si cae en un pozo
    }
    p.sprite.setFrame(p.throwAt === null ? 'quieto' : 'grita')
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
  private hurt() {
    if (this.endedAt !== null || this.elapsed < this.hurtUntil) return false
    this.hurtUntil = this.elapsed + HURT_MS
    this.floatText('-1 VIDA', '#ff5555')
    this.loseLife()
    return true
  }

  /** Devuelve true si todavía le quedan vidas. */
  private loseLife() {
    this.lives--
    this.hud.setText(`VIDAS ${this.lives}`)
    if (this.lives > 0) return true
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
    if (!body.blocked.up) return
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

  private end(title: string, detail: string) {
    this.endedAt = this.time.now
    this.player.setAlpha(1)
    this.physics.pause()
    this.player.anims.stop()
    this.add
      .text(128, 100, [title, detail, 'SALTO: OTRA VEZ'].filter(Boolean).join('\n\n'), {
        fontFamily: FONT, fontSize: '8px', color: '#ffffff', backgroundColor: '#000000',
        align: 'center', lineSpacing: 4, padding: { x: 12, y: 12 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
  }

  private newGame() {
    this.lives = LIVES
    this.yerbas = 0
    this.elapsed = 0
    this.endedAt = null
    this.scene.restart()
  }

  private makePlaceholder(key: string, w: number, h: number, color: number) {
    if (this.textures.exists(key)) return
    const g = this.make.graphics({}, false)
    g.fillStyle(color).fillRect(0, 0, w, h)
    g.lineStyle(1, 0x000000, 0.4).strokeRect(0.5, 0.5, w - 1, h - 1)
    g.generateTexture(key, w, h)
    g.destroy()
  }
}

// El texto se dibuja en el canvas: la fuente tiene que estar cargada antes. Si falla, usa la del sistema.
await Promise.allSettled([FONT, SMALL_FONT].map((font) => document.fonts.load(`8px ${font}`)))

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 256,
  height: 240,
  pixelArt: true,
  backgroundColor: '#5c94fc',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY } } },
  scene: GameScene,
})

// Para inspeccionar desde la consola en desarrollo.
if (import.meta.env.DEV) Object.assign(window, { game })
