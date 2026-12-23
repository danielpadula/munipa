# Munipa

Jugar: https://danielpadula.github.io/munipa/

Plataformero 2D web. Phaser + TypeScript + Vite.

```bash
pnpm install
pnpm dev
pnpm test
pnpm zip    # arma munipa.zip para subir a itch.io
```

Mover: flechas o A/D. Saltar: espacio, arriba o W (mantener = más alto).

- `src/level.ts`: el nivel, dibujado en ASCII
- `src/main.ts`: el juego; las constantes de arriba ajustan el movimiento
- `src/art.ts`: los dibujos, también en ASCII
- `src/clock.ts`: la hora del juego
