import '@fontsource/press-start-2p'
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

const MATE_MS = 3000 // congelada tomando mate, a cambio de una vida
const CAFE_MS = 5000
const CAFE_BOOST = 1.5
const ITEM_SPEED = 40

const LIVES = 3
const FONT = '"Press Start 2P"'
const END_DELAY_MS = 500 // para no saltear el cartel final si venía apretando salto

class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private keys!: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space', Phaser.Input.Keyboard.Key>
  private ground!: Phaser.Tilemaps.TilemapLayer
  private hud!: Phaser.GameObjects.Text
  private clock!: Phaser.GameObjects.Text
  private cafeLabel!: Phaser.GameObjects.Text
  private slurp!: Phaser.GameObjects.Text
  // En tiempo de `elapsed`, el mismo reloj que ve el jugador.
  private mateUntil = 0
  private cafeUntil = 0
  private goalX = 0
  // Vidas y hora sobreviven al reinicio de escena: caerse cuesta una vida y el tiempo perdido.
  private lives = LIVES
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

    createArt(this)

    const map = this.make.tilemap({
      data: LEVEL.map((row) => [...row].map((c) => (c === '.' ? Tile.empty : c === '#' ? Tile.ground : Tile.prize))),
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

    // Abajo queda abierto para poder caerse por los pozos.
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels, true, true, false, false)
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.player, true)

    const style = { fontFamily: FONT, fontSize: '8px', color: '#ffffff' }
    this.hud = this.add.text(8, 8, `VIDAS ${this.lives}`, style).setScrollFactor(0)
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

    if (this.player.x >= this.goalX) {
      const late = isLate(this.elapsed)
      this.end(time, `LLEGASTE ${clockText(this.elapsed)}`, late ? 'TARDE:\nCHAU PRESENTISMO' : 'PRESENTISMO\nCOBRADO')
    } else if (this.player.y > LEVEL.length * TILE + 32) {
      this.lives--
      this.hud.setText(`VIDAS ${this.lives}`)
      if (this.lives > 0) this.scene.restart()
      else this.end(time, 'SIN VIDAS', '') // acá va a ir el artículo 58
    }
  }

  /** Si acaba de pegar con la cabeza en un bloque con premio, lo saca por arriba. */
  private headbutt() {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (!body.blocked.up) return
    // Primero el centro de la cabeza: si toca dos bloques, gana el que tiene encima.
    const tile = [body.center.x, body.left, body.right - 1]
      .map((x) => this.ground.getTileAtWorldXY(x, body.top - 2))
      .find((t) => t?.index === Tile.prize)
    if (!tile) return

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

  private drinkMate() {
    this.lives++
    this.hud.setText(`VIDAS ${this.lives}`)
    this.mateUntil = this.elapsed + MATE_MS
    this.lastJumpPress = -Infinity
    this.player.setVelocityX(0)
  }

  private end(time: number, title: string, detail: string) {
    this.endedAt = time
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
await document.fonts.load(`8px ${FONT}`).catch(() => {})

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
