import * as Phaser from 'phaser'
import { FONT, SMALL_FONT, createArt, drawMunicipalidad } from './art'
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
    drawMunicipalidad(this, DOOR_X, GROUND_Y)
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
}
