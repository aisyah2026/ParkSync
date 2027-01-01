// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Campus3DView } from '../Campus3DView'
import { MapCredit } from '../MapCredit'
import { ViewControls } from '../panels/ViewControls'
import { ViewDock, type DockSize } from '../panels/ViewDock'
import { viewModes } from '../viewModes'

// jsdom does not scroll.
Element.prototype.scrollTo = () => undefined
afterEach(cleanup)

describe('campus page controls', () => {
  it.each<DockSize>(['stacked', 'labels', 'compact', 'full'])('names all seven views in the %s size', (size) => {
    render(<ViewDock size={size} value="overview" onChange={() => undefined} />)
    for (const { label } of viewModes) expect(screen.getByRole('radio', { name: label })).toBeTruthy()
  })

  it('leads back to the 2D campus when the browser has no WebGL', () => {
    const onClose = vi.fn()
    render(<Campus3DView landmarkId={null} onClose={onClose} />)
    expect(screen.getByText('3D view unavailable')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to the 2D campus' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('hides the layer button where layers do not apply', () => {
    const none = () => undefined
    render(<ViewControls onZoomIn={none} onZoomOut={none} onRecenter={none} onTurn={null} turnLabel="" fullscreen={{ active: false, supported: false, toggle: none }} layersOpen={false} onLayers={null} />)
    expect(screen.queryByRole('button', { name: 'Show layers' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeTruthy()
  })

  it('credits both map sources with links', () => {
    render(<MapCredit />)
    expect(screen.getByRole('link', { name: 'OpenStreetMap contributors' }).getAttribute('href')).toBe('https://www.openstreetmap.org/copyright')
    expect(screen.getByRole('link', { name: 'Overture Maps' })).toBeTruthy()
  })
})
