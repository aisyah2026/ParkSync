/// <reference types="node" />
import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

/**
 * Windows and macOS treat `Map.tsx` and `map.ts` as the same module name, so an
 * import without an extension can pick the wrong file there and the build
 * fails. Linux never notices. This check finds such pairs on every system.
 */
const IMPORTED = /\.(d\.ts|[cm]?[jt]sx?|json)$/

export function nameConflicts(files: string[]): string[][] {
  const groups = new Map<string, string[]>()
  for (const file of files) {
    if (!IMPORTED.test(file) || /\.json$/.test(file)) continue
    const key = file.replace(IMPORTED, '').toLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), file])
  }
  return [...groups.values()].filter((group) => group.length > 1)
}

/** Whole paths that differ only in upper and lower case, folders included. */
export function caseConflicts(files: string[]): string[] {
  const seen = new Map<string, string>()
  const out: string[] = []
  for (const file of files.flatMap((f) => f.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/')))) {
    const before = seen.get(file.toLowerCase())
    if (before && before !== file) out.push(`${before} and ${file}`)
    seen.set(file.toLowerCase(), file)
  }
  return out
}

const list = (folder: string) => (readdirSync(folder, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/'))

it('finds the pair that broke the Windows build', () => {
  expect(nameConflicts(['src/geography/Surroundings.tsx', 'src/geography/surroundings.ts'])).toHaveLength(1)
  expect(nameConflicts(['src/a/Map.tsx', 'src/b/map.ts', 'src/a/CampusMap.tsx'])).toEqual([])
  expect(caseConflicts(['src/Geo/a.ts', 'src/geo/b.ts'])).toEqual(['src/Geo and src/geo'])
})

it('has no module names that Windows or macOS would mix up', () => {
  expect(nameConflicts(list('src'))).toEqual([])
  expect(caseConflicts([...list('src'), ...list('public'), ...list('tools')])).toEqual([])
})
