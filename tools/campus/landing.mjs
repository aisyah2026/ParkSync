// Writes where the route and the pins lie on the landing page pictures, and
// paints the evening picture of the Director Mode section. Run it after render.mjs.
//   node tools/campus/landing.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const raw = process.env.STILLS ?? 'node_modules/.cache/campus-stills'
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { landingArt } = await server.ssrLoadModule('/src/geography/landingArt.ts')
const { page, follow } = landingArt(JSON.parse(readFileSync('src/campus/data/geometry/world.json', 'utf8')))
await server.close()
writeFileSync('src/app/components/landing/artGeometry.json', JSON.stringify(page))
execFileSync('python3', ['tools/campus/evening.py', raw], { input: JSON.stringify(follow), stdio: ['pipe', 'inherit', 'inherit'] })
