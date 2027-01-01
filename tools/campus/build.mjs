// Writes the light campus atlas from the mapped data. Run it after any change to
// src/geography/data, the routes or the parking layouts, then run render.mjs.
//   node tools/campus/build.mjs
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { buildAtlas } = await server.ssrLoadModule('/src/geography/campusAtlas.ts')
const atlas = buildAtlas()
writeFileSync('src/campus/data/geometry/world.json', JSON.stringify(atlas))
await server.close()
console.log('world.json', JSON.stringify(atlas).length, 'bytes,', atlas.streets.length, 'streets')
