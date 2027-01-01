// Renders the pictures of the campus that the app, the 2D campus, Director Mode
// and the landing page show, from the same 3D campus. Needs Playwright with
// Chromium and the Python package Pillow.
//   node tools/campus/render.mjs [--missing] [part of an id ...]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')) }
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const scale = Number(process.argv.find((a) => a.startsWith('--scale='))?.slice(8) ?? 2)
const raw = process.env.STILLS ?? 'node_modules/.cache/campus-stills'
mkdirSync(raw, { recursive: true })
const list = 'src/campus/data/geometry/viewpoints.json'
const atlas = JSON.parse(readFileSync('src/campus/data/geometry/world.json', 'utf8'))
/** Every point of a street or a route, once. `hidden` counts in this order. */
const points = [...new Map([...atlas.streets, ...Object.values(atlas.driving).map((d) => d.line), ...Object.values(atlas.walking).map((w) => w.line), atlas.search.line, ...Object.values(atlas.detours).map((d) => d.line)].flat().map((p) => [p.join(','), p])).values()]

const server = await createServer({ server: { port: 4190, hmr: false, watch: null }, logLevel: 'error' })
await server.listen()
const { campusViews } = await server.ssrLoadModule('/src/geography/campusViews.ts')
const missing = process.argv.includes('--missing')
const specs = campusViews(atlas).filter((v) => (!only.length || only.some((part) => v.id.includes(part))) && !(missing && existsSync(`${raw}/${v.id}.png`)))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('page', e.message))
await page.goto('http://localhost:4190/dev/still')
await page.waitForFunction(() => window.__still, null, { timeout: 60000 })
/** Runs of hidden points as "first-length". */
const runs = (hidden) => { const out = []; for (const i of hidden) { const last = out.at(-1); if (last && last[0] + last[1] === i) last[1] += 1; else out.push([i, 1]) } return out.map(([a, n]) => (n > 1 ? `${a}-${n}` : `${a}`)).join(' ') }
for (const spec of specs) {
  const began = Date.now()
  // Drawn larger than needed and made smaller afterwards, which smooths every edge.
  const k = Math.min(scale, 6400 / spec.width)
  const shot = await page.evaluate(([s, p]) => window.__still(s, p), [{ ...spec, width: Math.round(spec.width * k), height: Math.round(spec.height * k) }, points])
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png').slice(22))
  writeFileSync(`${raw}/${spec.id}.png`, Buffer.from(data, 'base64'))
  const views = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {}
  if (!/-bare$|^island-/.test(spec.id)) {
    views[spec.id] = { width: spec.width, height: spec.height, matrix: shot.matrix.map((row, i) => row.map((v) => Number((i < 2 ? v / k : v).toPrecision(9)))), hidden: runs(shot.hidden) }
    writeFileSync(list, JSON.stringify(Object.fromEntries(Object.entries(views).sort(([a], [b]) => (a < b ? -1 : 1)))))
  }
  console.log(spec.id, `${((Date.now() - began) / 1000).toFixed(0)} s`, 'hidden', shot.hidden.length)
}
await browser.close()
await server.close()
if (!process.argv.includes('--raw')) execFileSync('python3', ['tools/campus/export.py', raw, ...specs.map((s) => s.id)], { stdio: 'inherit' })
