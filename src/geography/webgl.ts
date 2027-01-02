let webgl: boolean | null = null
let software = false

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
    software = !!context && drawnBySoftware(context)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webgl = false
  }
  return webgl
}

/** Whether a graphics card draws the 3D campus. Without one it works, but far too slowly to open with. */
export const webglReliable = () => webglAvailable() && !software

/** Some browsers do not tell. They count as having a graphics card. */
function drawnBySoftware(context: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const info = context.getExtension('WEBGL_debug_renderer_info')
    return !!info && /swiftshader|llvmpipe|software|basic render/i.test(String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)))
  } catch {
    return false
  }
}
