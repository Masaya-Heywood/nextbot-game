import { boxes, HALF, MONSTER_RADIUS } from './world.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// The monster's center must stay outside each expanded obstacle.
const obstacles = boxes.map(({ x, z, w, d }) => ({
  x, z, width: w / 2 + MONSTER_RADIUS, depth: d / 2 + MONSTER_RADIUS,
}))

// Separating axes for a segment and a rectangle: x, z, and the segment normal.
function visible(a, b) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  for (const { x, z, width, depth } of obstacles) {
    if (Math.min(a.x, b.x) >= x + width || Math.max(a.x, b.x) <= x - width) continue
    if (Math.min(a.z, b.z) >= z + depth || Math.max(a.z, b.z) <= z - depth) continue
    const cross = (x - a.x) * dz - (z - a.z) * dx
    if (Math.abs(cross) < width * Math.abs(dz) + depth * Math.abs(dx)) return false
  }
  return true
}

// Build one visibility graph for the fixed warehouse, shared by all rooms.
const corners = []
for (const { x, z, width, depth } of obstacles) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      corners.push({ x: x + sx * (width + 0.01), z: z + sz * (depth + 0.01) })
    }
  }
}
const neighbors = new Map(corners.map(a => [a, corners.filter(b => a !== b && visible(a, b))]))

// A player can stand a little closer to a wall than the monster can.
function reachableGoal(player) {
  const limit = HALF - MONSTER_RADIUS
  let x = Math.max(-limit, Math.min(limit, player.x))
  let z = Math.max(-limit, Math.min(limit, player.z))
  for (const box of obstacles) {
    const dx = x - box.x
    const dz = z - box.z
    const overlapX = box.width - Math.abs(dx)
    const overlapZ = box.depth - Math.abs(dz)
    if (overlapX <= 0 || overlapZ <= 0) continue
    if (overlapX < overlapZ) x = box.x + Math.sign(dx) * box.width
    else z = box.z + Math.sign(dz) * box.depth
  }
  return { x, z }
}

// A* only needs to return the first turn; the player may move by next tick.
function waypoint(start, goal) {
  if (visible(start, goal)) return goal
  const open = new Map()
  const visited = new Set()
  function offer(point, cost, first) {
    if (visited.has(point) || cost >= (open.get(point)?.cost ?? Infinity)) return
    open.set(point, { cost, first, estimate: cost + distance(point, goal) })
  }
  for (const corner of corners) {
    if (visible(start, corner)) offer(corner, distance(start, corner), corner)
  }
  while (open.size) {
    let best
    for (const [point, route] of open) {
      if (!best || route.estimate < open.get(best).estimate) best = point
    }
    const { cost, first } = open.get(best)
    if (visible(best, goal)) return first
    open.delete(best)
    visited.add(best)
    for (const next of neighbors.get(best)) {
      offer(next, cost + distance(best, next), first)
    }
  }
  return start
}

export function chase(monster, player, step) {
  // Leave room for the player to see the attacker at contact.
  step = Math.min(step, distance(monster, player) - 1)
  if (step <= 0) return
  const target = waypoint(monster, reachableGoal(player))
  const length = distance(monster, target)
  if (length <= step) {
    monster.x = target.x
    monster.z = target.z
  } else {
    monster.x += (target.x - monster.x) * step / length
    monster.z += (target.z - monster.z) * step / length
  }
}
