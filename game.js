import { chase, distance } from './navigation.js'
import { exit, move, olives, speed } from './world.js'

const danger = [
  { speed: 4.4, damage: 8 },
  { speed: 5.5, damage: 14 },
  { speed: 6.7, damage: 22 },
  { speed: 7.9, damage: 30 },
]

function spawn(id, name, index) {
  return {
    id, name, x: [0, -1.6, 1.6, 3.2][index], z: 24,
    hp: 100, stamina: 100, status: 'alive', seq: 0,
  }
}

function initialState(code) {
  return {
    type: 'state', code, host: null, phase: 'lobby', paused: false, time: 0, tier: 1,
    players: [], monster: { x: 0, z: -13.5 }, collected: [],
  }
}

export class Game {
  constructor(code) {
    this.state = initialState(code)
    this.controls = new Map()
    this.someoneEscaped = false
  }

  join(id, name) {
    const state = this.state
    state.host ??= id
    state.players.push(spawn(id, name, state.players.length))
  }

  leave(id) {
    const state = this.state
    this.controls.delete(id)
    state.players = state.players.filter(p => p.id !== id)
    state.host = state.players[0]?.id
    this.checkEnd()
  }

  start() {
    const { code, players } = this.state
    this.state = initialState(code)
    this.someoneEscaped = false
    this.state.phase = 'playing'
    for (const { id, name } of players) {
      this.join(id, name)
      this.controls.set(id, { hitAt: -2, sprintAt: -1, exhausted: false })
    }
  }

  pause(paused) {
    if (this.state.code || this.state.phase !== 'playing' || typeof paused !== 'boolean') return
    this.state.paused = paused
    for (const c of this.controls.values()) c.input = null
  }

  input(id, { x, z, sprint, seq }) {
    const { phase, paused, time } = this.state
    if (phase !== 'playing' || paused) return
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isSafeInteger(seq) || seq < 0) return
    const scale = Math.max(1, Math.hypot(x, z))
    this.controls.get(id).input = { x: x / scale, z: z / scale, sprint: sprint === true, seq, time }
  }

  movePlayer(p, dt) {
    const c = this.controls.get(p.id)
    const input = c.input
    const time = this.state.time
    let running = false
    if (input && time - input.time < 0.3) {
      const { x, z, sprint, seq } = input
      p.seq = seq
      running = sprint && !c.exhausted && (x !== 0 || z !== 0)
      const step = speed(running) * dt
      move(p, x * step, z * step)
    }
    if (running) {
      c.sprintAt = time
      p.stamina = Math.max(0, p.stamina - 22 * dt)
      if (!p.stamina) c.exhausted = true
    } else if (time - c.sprintAt >= 0.65) {
      p.stamina = Math.min(100, p.stamina + 14 * dt)
      if (p.stamina >= 25) c.exhausted = false
    }
  }

  tick(dt) {
    const s = this.state
    if (s.phase !== 'playing' || s.paused) return
    s.time += dt
    s.tier = Math.min(4, 1 + Math.floor(s.time / 25))
    const level = danger[s.tier - 1]
    const alive = s.players.filter(p => p.status === 'alive')
    for (const p of alive) {
      this.movePlayer(p, dt)
      olives.forEach((olive, index) => {
        if (!s.collected.includes(index) && distance(p, olive) <= 1.6) s.collected.push(index)
      })
    }

    let closest
    for (const p of alive) {
      if (s.collected.length === olives.length && distance(p, exit) <= 2.4) {
        p.status = 'escaped'
        this.someoneEscaped = true
      } else if (!closest || distance(p, s.monster) < distance(closest, s.monster)) {
        closest = p
      }
    }
    if (closest && s.time >= 3) chase(s.monster, closest, level.speed * dt)
    for (const p of alive) {
      const c = this.controls.get(p.id)
      const gap = distance(p, s.monster)
      if (p.status !== 'alive' || gap > 1.25 || s.time - c.hitAt < 1.25) continue
      c.hitAt = s.time
      p.hp = Math.max(0, p.hp - level.damage)
      if (p.hp === 0) p.status = 'out'
      else if (gap > 0) move(p, (p.x - s.monster.x) * 0.75 / gap, (p.z - s.monster.z) * 0.75 / gap)
    }
    this.checkEnd()
  }

  checkEnd() {
    const s = this.state
    if (s.phase === 'playing' && !s.players.some(p => p.status === 'alive')) {
      s.phase = this.someoneEscaped ? 'won' : 'lost'
    }
  }
}
