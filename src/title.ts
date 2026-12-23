import * as Phaser from 'phaser'
import { FONT, SMALL_FONT, createArt } from './art'
import { TILE } from './level'
import { takeJump } from './touch'

const GROUND_Y = 13 * TILE
const DOOR_X = 188

/** La portada: ella corriendo a la municipalidad hasta que alguien le da a jugar. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title')
  }

  create() {
    createArt(this)
    this.drawMunicipalidad()
    for (let x = 0; x < 256; x += TILE) {
      for (const y of [GROUND_Y, GROUND_Y + TILE]) this.add.image(x, y, 'tiles', 'ground').setOrigin(0)
    }

    const girl = this.add.sprite(-10, GROUND_Y - 12, 'player').play('run')
    this.tweens.add({ targets: girl, x: DOOR_X, duration: 2600, repeat: -1, repeatDelay: 900, onRepeat: () => girl.setVisible(true), onUpdate: () => girl.setVisible(girl.x < DOOR_X) })

    const text = (y: number, message: string, fontFamily: string, size: number, color = '#ffffff') =>
      this.add.text(128, y, message, { fontFamily, fontSize: `${size}px`, color }).setOrigin(0.5)
    text(43, 'MUNIPA', FONT, 32, '#6d3d11')
    text(40, 'MUNIPA', FONT, 32, '#ffd23e')
    text(66, 'SON LAS 7:30 Y ENTRÁS A LAS 8', SMALL_FONT, 8)

    const play = text(92, '> JUGAR <', FONT, 8)
    this.time.addEvent({ delay: 500, loop: true, callback: () => play.setVisible(!play.visible) })
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    text(106, isTouch ? 'TOCÁ LA PANTALLA' : 'FLECHAS: MOVERSE   ESPACIO: SALTAR', SMALL_FONT, 8)

    takeJump() // descarta un toque viejo
    const start = () => this.scene.start('game')
    for (const key of ['SPACE', 'ENTER', 'UP', 'W']) this.input.keyboard!.once(`keydown-${key}`, start)
    this.input.once('pointerdown', start)
  }

  update() {
    if (takeJump().pressed) this.scene.start('game')
  }

  private drawMunicipalidad() {
    const g = this.add.graphics()
    const [left, top, width] = [140, 144, 96]
    const wall = 0xe9dfc7
    const shade = 0xc4b591
    // Torre con el reloj, que marca la hora de entrada.
    g.fillStyle(wall).fillRect(174, 120, 28, 24)
    g.fillStyle(shade).fillRect(172, 118, 32, 3)
    g.fillStyle(0xffffff).fillRect(182, 125, 12, 12)
    g.fillStyle(0x1a1020).fillRect(187, 127, 2, 5).fillRect(185, 131, 2, 2).fillRect(183, 133, 2, 2)
    // Edificio, cornisa y escalón.
    g.fillStyle(wall).fillRect(left, top, width, GROUND_Y - top)
    g.fillStyle(shade).fillRect(left - 3, top, width + 6, 4).fillRect(left - 3, GROUND_Y - 4, width + 6, 4)
    g.fillStyle(0x6d3d11).fillRect(DOOR_X - 8, GROUND_Y - 30, 16, 30)
    g.fillStyle(0x4a6f9c)
    for (const x of [148, 164, 204, 220]) g.fillRect(x, 170, 8, 16)
    this.add.text(DOOR_X, 157, 'MUNICIPALIDAD', { fontFamily: SMALL_FONT, fontSize: '8px', color: '#1a1020' }).setOrigin(0.5)
  }
}
