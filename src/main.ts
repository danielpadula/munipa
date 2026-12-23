import * as Phaser from 'phaser'
import { LEVEL, TILE } from './level'
import { createPlayerArt } from './player'

// Perillas del movimiento: acá se ajusta cómo se siente el juego.
const GRAVITY = 900
const RUN_SPEED = 130
const ACCEL = 600
const FRICTION = 800
const JUMP_SPEED = 360 // ~4,5 tiles de alto; las plataformas están a 4
const JUMP_CUT = 0.45 // al soltar el salto, conserva esta fracción de la velocidad
const COYOTE_MS = 80 // margen para saltar después de dejar el borde
const BUFFER_MS = 100 // margen para apretar salto antes de tocar el piso

class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private keys!: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space', Phaser.Input.Keyboard.Key>
  private lastGrounded = -Infinity
  private lastJumpPress = -Infinity

  constructor() {
    super('game')
  }

  create() {
    // La escena se reinicia al morir y Phaser reutiliza la instancia.
    this.lastGrounded = -Infinity
    this.lastJumpPress = -Infinity

    this.makePlaceholder('tile', TILE, TILE, 0xb5651d)
    createPlayerArt(this)

    const map = this.make.tilemap({
      data: LEVEL.map((row) => [...row].map((c) => (c === '#' ? 0 : -1))),
      tileWidth: TILE,
      tileHeight: TILE,
    })
    const ground = map.createLayer(0, map.addTilesetImage('tile')!, 0, 0)!
    ground.setCollision(0)

    this.player = this.physics.add.sprite(40, 180, 'player', 'idle')
    // Más angosto que el dibujo: el pelo y los pies no chocan.
    this.player.body!.setSize(8, 22).setOffset(4, 2)
    this.player.setCollideWorldBounds(true)
    this.player.setMaxVelocity(RUN_SPEED, 400)
    this.player.setDragX(FRICTION)
    this.physics.add.collider(this.player, ground as Phaser.Tilemaps.TilemapLayer)

    // Abajo queda abierto para poder caerse por los pozos.
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels, true, true, false, false)
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.player, true)

    this.keys = this.input.keyboard!.addKeys({
      left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D', up: 'UP', w: 'W', space: 'SPACE',
    }) as typeof this.keys
  }

  update(time: number) {
    const { left, right, a, d, up, w, space } = this.keys
    const jumpKeys = [up, w, space]
    const body = this.player.body as Phaser.Physics.Arcade.Body

    const dir = Number(right.isDown || d.isDown) - Number(left.isDown || a.isDown)
    this.player.setAccelerationX(dir * ACCEL)
    if (dir) this.player.setFlipX(dir < 0)

    if (body.blocked.down) this.lastGrounded = time
    // map + some: JustDown consume el evento, hay que consultar todas las teclas.
    if (jumpKeys.map((k) => Phaser.Input.Keyboard.JustDown(k)).some(Boolean)) this.lastJumpPress = time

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
      this.player.setFrame(body.blocked.down ? 'idle' : 'jump')
    }

    if (this.player.y > LEVEL.length * TILE + 32) this.scene.restart()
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
