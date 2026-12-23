export const HALF = 28
export const PLAYER_RADIUS = 0.4
export const MONSTER_RADIUS = 0.6

export const exit = { x: 0, z: 26 }
export const olives = [
  { x: 1.4, z: 16 },
  { x: 11, z: 15 },
  { x: 23, z: -5 },
  { x: 8, z: -24 },
  { x: -12, z: -14 },
  { x: -23, z: 6 },
]

// Long loading aisles face the entrance; the back runs cross the building.
export const boxes = [
  { x: 0, z: 0, w: 3, d: 3, h: 2.8, kind: 'crate' },
  { x: 0, z: -9, w: 4, d: 3, h: 2, kind: 'crate' },
  { x: 0, z: -18, w: 1.4, d: 1.4, h: 7, kind: 'pillar' },
]
for (const side of [-1, 1]) {
  boxes.push(
    { x: side * 5.5, z: 14, w: 3, d: 12, h: 5.5, kind: 'rack' },
    { x: side * 15.5, z: 14, w: 3, d: 12, h: 5.5, kind: 'rack' },
    { x: side * 23, z: side === 1 ? 12 : 16, w: 3, d: 4, h: 2.4, kind: 'crate' },
    { x: side * 12, z: 0, w: 12, d: 3, h: 5.5, kind: 'rack' },
    { x: side * 24, z: 1, w: 1.4, d: 1.4, h: 7, kind: 'pillar' },
    { x: side * 15, z: -9, w: 14, d: 3, h: 5.5, kind: 'rack' },
    { x: side * 15, z: -18, w: 14, d: 3, h: 5.5, kind: 'rack' },
  )
}

export function speed(sprinting) {
  return sprinting ? 8.6 : 5.2
}

// Sweep each axis separately so a blocked component slides along the face.
export function move(body, dx, dz, radius = PLAYER_RADIUS) {
  const limit = HALF - radius
  let x = Math.max(-limit, Math.min(limit, body.x + dx))
  let z = Math.max(-limit, Math.min(limit, body.z + dz))
  for (const b of boxes) {
    const depth = b.d / 2 + radius
    if (body.z <= b.z - depth || body.z >= b.z + depth) continue
    const edge = b.w / 2 + radius
    x = body.x < b.x ? Math.min(x, b.x - edge) : Math.max(x, b.x + edge)
  }
  for (const b of boxes) {
    const width = b.w / 2 + radius
    if (x <= b.x - width || x >= b.x + width) continue
    const edge = b.d / 2 + radius
    z = body.z < b.z ? Math.min(z, b.z - edge) : Math.max(z, b.z + edge)
  }
  body.x = x
  body.z = z
}
