/**
 * A koi drawn once, for pictures that move by CSS alone (the delivery section, which is never
 * hydrated): the same geometry as the pond, laid along a gentle curve, nose at the origin,
 * heading along +x. Place it with a transform.
 */
import { koiShape, type KoiShape, type Point } from './geometry'
import { PATCHES, type Variety } from './formation'
import { SEGMENTS } from './sim'

export function stillKoi(width: number, variety: Variety, bend = 0.25, phase = 0): KoiShape {
  const length = width * 7.4
  const spine: Point[] = []
  for (let i = 0; i < SEGMENTS; i += 1) {
    const s = i / (SEGMENTS - 1)
    spine.push({ x: -s * length, y: Math.sin(s * Math.PI) * bend * width * 1.6 * s })
  }
  return koiShape(spine, width, phase, PATCHES[variety])
}
