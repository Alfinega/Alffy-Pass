'use client'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { useEffect, useRef, useState } from 'react'

const COLUMNS = 7
const ROWS = 6
const CLOSE_MS = 900

/** A wall of lockers. One dark, shut door for every sealed entry on this device; the rest stand empty. */
export function Lockers({ entries }: { entries: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [flat, setFlat] = useState(false)
  useEffect(() => {
    try {
      return canvas.current ? draw(canvas.current, entries) : undefined
    } catch {
      setFlat(true) // no WebGL in this browser
    }
  }, [entries])
  return flat ? <FlatLockers entries={entries} /> : <canvas ref={canvas} className="art" aria-hidden="true" />
}

function FlatLockers({ entries }: { entries: number }) {
  return (
    <svg className="art" viewBox={`-1 -1 ${COLUMNS + 2} ${ROWS + 2}`} aria-hidden="true">
      <rect x={-0.08} y={-0.08} width={COLUMNS + 0.16} height={ROWS + 0.16} rx={0.08} fill="#d18f00" />
      {Array.from({ length: COLUMNS * ROWS }, (_, i) => (
        <g key={i} transform={`translate(${i % COLUMNS} ${Math.floor(i / COLUMNS)})`}>
          <rect x={0.07} y={0.07} width={0.86} height={0.86} rx={0.04} fill={i < entries ? '#1f1a10' : '#8f6200'} />
          {i < entries && <circle cx={0.74} cy={0.5} r={0.085} fill="#ffb81c" />}
        </g>
      ))}
    </svg>
  )
}

function draw(canvas: HTMLCanvasElement, entries: number) {
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: false }, true)
  const { scene, pose } = lockerWall(engine, entries)

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const start = performance.now()
  const frame = () => {
    const t = still ? 1 : Math.min(1, (performance.now() - start) / CLOSE_MS)
    pose(t)
    scene.render()
    if (t === 1 && scene.isReady()) engine.stopRenderLoop(frame) // nothing moves after this, so stop drawing
  }
  engine.runRenderLoop(frame)

  const resize = new ResizeObserver(() => {
    engine.resize()
    scene.render()
  })
  resize.observe(canvas)
  return () => {
    resize.disconnect()
    engine.dispose()
  }
}

export function lockerWall(engine: AbstractEngine, entries: number) {
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  scene.detachControl()

  const camera = new FreeCamera('camera', new Vector3(-2.4, 1.2, -11), scene)
  camera.setTarget(Vector3.Zero())
  camera.fov = 0.62
  new HemisphericLight('sky', new Vector3(0, 1, -0.6), scene).intensity = 0.85
  new DirectionalLight('sun', new Vector3(0.5, -0.7, 1), scene).intensity = 0.55

  const paint = (name: string, hex: string) => {
    const material = new StandardMaterial(name, scene)
    material.diffuseColor = Color3.FromHexString(hex)
    material.specularColor = Color3.Black()
    return material
  }
  const wall = paint('wall', '#d18f00')
  const inside = paint('inside', '#8f6200')
  const ink = paint('ink', '#1f1a10')
  const brass = paint('brass', '#ffb81c')

  const frame = CreateBox('frame', { width: COLUMNS + 0.16, height: ROWS + 0.16, depth: 0.5 }, scene)
  frame.position.z = 0.3
  frame.material = wall

  const hinges: TransformNode[] = []
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const x = (i % COLUMNS) - (COLUMNS - 1) / 2
    const y = (ROWS - 1) / 2 - Math.floor(i / COLUMNS)
    const hole = CreateBox('hole', { width: 0.86, height: 0.86, depth: 0.02 }, scene)
    hole.position.set(x, y, 0.045)
    hole.material = inside
    if (i >= entries) continue
    const hinge = new TransformNode('hinge', scene)
    hinge.position.set(x - 0.43, y, 0)
    const door = CreateBox('door', { width: 0.86, height: 0.86, depth: 0.09 }, scene)
    door.parent = hinge
    door.position.x = 0.43
    door.material = ink
    const knob = CreateCylinder('knob', { diameter: 0.17, height: 0.09 }, scene)
    knob.parent = door
    knob.position.set(0.24, 0, -0.08)
    knob.rotation.x = Math.PI / 2
    knob.material = brass
    hinges.push(hinge)
  }

  /** Doors shut one after another. `t` runs from 0 to 1. */
  const pose = (t: number) =>
    hinges.forEach((hinge, i) => {
      const own = Math.min(1, Math.max(0, t * 2 - i / hinges.length))
      hinge.rotation.y = 1.9 * (1 - own) ** 3
    })

  return { scene, pose }
}
