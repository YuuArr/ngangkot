// Menyalin worker MapLibre ke public/ agar bisa dimuat apa adanya oleh browser.
// Bundler Next tidak mengemas worker modul MapLibre, jadi peta memanggil setWorkerUrl().
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const dist = dirname(require.resolve('maplibre-gl/dist/maplibre-gl.mjs'))
const out = join(process.cwd(), 'public', 'maplibre')
mkdirSync(out, { recursive: true })
copyFileSync(join(dist, 'maplibre-gl-worker.mjs'), join(out, 'maplibre-gl-worker.mjs'))
