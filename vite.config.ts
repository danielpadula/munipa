import { defineConfig } from 'vite'

// En desarrollo, las métricas van al servidor local si está prendido (`pnpm server`).
const proxy = { '/api': 'http://127.0.0.1:8005', '/tablero': 'http://127.0.0.1:8005' }
export default defineConfig({ server: { proxy }, preview: { proxy } })
