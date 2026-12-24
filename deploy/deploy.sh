#!/usr/bin/env bash
# Publica el juego y el servidor de métricas. Corre desde esta máquina: el repo es público y no guarda claves.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=root@munipa.danielpadula.com

pnpm test
pnpm build
# Copia de la base antes de tocar nada: tiene correos, por eso va fuera del repo.
(umask 077; mkdir -p ~/Backups/munipa)
ssh "$HOST" 'cd /var/lib/munipa && rm -f copia.db && /opt/munipa/node -e "new (require(\"node:sqlite\").DatabaseSync)(\"munipa.db\").exec(\"VACUUM INTO \x27copia.db\x27\")"'
rsync --chmod=F600 "$HOST:/var/lib/munipa/copia.db" ~/Backups/munipa/"$(date +%F-%H%M%S)".db
ssh "$HOST" 'rm /var/lib/munipa/copia.db'
# Primero los assets nuevos y después el index; los viejos quedan para quien ya tenía la página abierta.
rsync -rtz --chmod=D755,F644 dist/assets "$HOST:/opt/munipa/dist/"
rsync -rtz --chmod=D755,F644 dist/ "$HOST:/opt/munipa/dist/"
rsync -rtz --chmod=D755,F644 server "$HOST:/opt/munipa/"
ssh "$HOST" 'systemctl restart munipa && sleep 2 && systemctl is-active munipa'
curl -fsS -o /dev/null -w 'sitio: %{http_code}\n' https://munipa.danielpadula.com/
