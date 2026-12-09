// Génère les icônes de l'application à partir de assets/icon-artwork.svg.
// Usage : npm run icons   (les fichiers produits dans public/ sont versionnés)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const art = readFileSync(new URL('../assets/icon-artwork.svg', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/, '')
const BG = '#1E5B3A'

// Icône standard : carré arrondi.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${BG}"/>${art}</svg>`
// Maskable : fond plein bord à bord, motif réduit pour rester dans la zone sûre (cercle de 80 %).
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${BG}"/><g transform="translate(256 256) scale(0.72) translate(-256 -248)">${art}</g></svg>`
// Apple : fond plein (iOS/macOS arrondissent eux-mêmes), motif un peu réduit.
const apple = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${BG}"/><g transform="translate(256 256) scale(0.86) translate(-256 -248)">${art}</g></svg>`

const out = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url))
const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(out(file))

writeFileSync(out('favicon.svg'), rounded + '\n')
await Promise.all([
  png(rounded, 192, 'pwa-192.png'),
  png(rounded, 512, 'pwa-512.png'),
  png(maskable, 512, 'pwa-512-maskable.png'),
  png(apple, 180, 'apple-touch-icon.png'),
  png(rounded, 32, 'favicon-32.png'),
])
console.log('Icônes générées dans public/')
