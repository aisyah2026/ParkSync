let webgl: boolean | null = null

/**
 * Whether the browser can draw 3D. Asked once and remembered: each probe opens a
 * graphics context, and a browser closes the oldest ones when there are too
 * many, which would take down the campus itself.
 */
export function webglAvailable(): boolean {
  if (webgl !== null) return webgl
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    webgl = Boolean(context)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webgl = false
  }
  return webgl
}
