// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { webglAvailable } from '../webgl'

it('opens one probe context, releases it, and remembers the answer', () => {
  const loseContext = vi.fn()
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension: () => ({ loseContext }) } as never)
  for (let i = 0; i < 20; i++) expect(webglAvailable()).toBe(true)
  expect(getContext).toHaveBeenCalledTimes(1)
  expect(loseContext).toHaveBeenCalledTimes(1)
})
