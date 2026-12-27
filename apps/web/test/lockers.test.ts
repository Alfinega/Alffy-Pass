import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { expect, it } from 'vitest'
import { lockerWall } from '../src/Lockers.tsx'

/** Babylon's engine without a screen. It checks the scene, not the look. */
const wall = (entries: number, width = 1020, height = 813) => {
  const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 })
  return { engine, ...lockerWall(engine, entries) }
}

it('shuts one door for every sealed entry, and never more than the wall holds', () => {
  for (const [entries, doors] of [[0, 0], [3, 3], [500, 42]] as const) {
    const { scene, pose } = wall(entries)
    pose(0)
    const hinges = scene.transformNodes.filter((n) => n.name === 'hinge')
    expect(hinges).toHaveLength(doors)
    expect(hinges.every((h) => h.rotation.y > 1)).toBe(true)
    pose(1)
    expect(hinges.every((h) => h.rotation.y === 0)).toBe(true)
    scene.render()
  }
})

it.each([[1020, 813], [900, 500], [390, 340]])('the whole wall fits a %i by %i picture', (width, height) => {
  const { engine, scene } = wall(5, width, height)
  scene.render()
  const view = scene.activeCamera!.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight())
  for (const corner of scene.getMeshByName('frame')!.getBoundingInfo().boundingBox.vectorsWorld) {
    const at = Vector3.Project(corner, Matrix.Identity(), scene.getTransformMatrix(), view)
    expect(at.x).toBeGreaterThan(0)
    expect(at.x).toBeLessThan(width)
    expect(at.y).toBeGreaterThan(0)
    expect(at.y).toBeLessThan(height)
  }
})
