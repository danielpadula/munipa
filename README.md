# Munipa

Jugar: https://danielpadula.github.io/munipa/

Plataformero 2D web. Phaser + TypeScript + Vite.

```bash
pnpm install
pnpm dev
pnpm test
pnpm zip    # arma munipa.zip para subir a itch.io
```

Mover: flechas o A/D. Saltar: espacio, arriba o W (mantener = más alto). En el celular aparecen botones en pantalla.

- `src/level.ts`: el nivel, dibujado en ASCII
- `src/main.ts`: el juego; las constantes de arriba ajustan el movimiento
- `src/title.ts`: la portada
- `src/art.ts`: los dibujos, también en ASCII
- `src/clock.ts`: la hora del juego
- `src/touch.ts`: los controles táctiles
