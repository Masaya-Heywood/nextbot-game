import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { chase, distance } from '../navigation.js'
import { boxes, exit, HALF, MONSTER_RADIUS, move, olives, PLAYER_RADIUS, speed } from '../world.js'

function playing(count = 1) {
  const game = new Game(count === 1 ? '' : 'TEAM')
  for (let i = 1; i <= count; i++) game.join(String(i), `Player ${i}`)
  game.start()
  return game
}

test('movement sweeps against racks, slides along a face and stays in bounds', () => {
  const p = { x: 0, z: 12 }
  move(p, 20, 1)
  assert.deepEqual(p, { x: 4 - PLAYER_RADIUS, z: 13 })
  move(p, 1, 1)
  assert.deepEqual(p, { x: 4 - PLAYER_RADIUS, z: 14 })
  move(p, 0, 100)
  move(p, -100, 0)
  assert.deepEqual(p, { x: -HALF + PLAYER_RADIUS, z: HALF - PLAYER_RADIUS })
})

test('monster reaches every pickup, the exit and a wall-hugging player without clipping', () => {
  for (const goal of [...olives, exit, { x: 4 - PLAYER_RADIUS, z: 14 }]) {
    const bot = { x: 0, z: -13.5 }
    for (let i = 0; i < 400 && distance(bot, goal) > 1.25; i++) {
      chase(bot, goal, 0.2)
      for (const b of boxes) {
        assert.ok(Math.abs(bot.x - b.x) >= b.w / 2 + MONSTER_RADIUS - 1e-8 ||
          Math.abs(bot.z - b.z) >= b.d / 2 + MONSTER_RADIUS - 1e-8)
      }
    }
    assert.ok(distance(bot, goal) <= 1.25)
  }
})

test('input is bounded, expires, and cannot move or spend stamina while paused', () => {
  const game = playing()
  const [p] = game.state.players
  game.input(p.id, { x: 100, z: -100, sprint: true, seq: 12 })
  game.tick(0.1)
  assert.ok(Math.abs(distance(p, { x: 0, z: 24 }) - speed(true) * 0.1) < 1e-8)
  assert.equal(p.seq, 12)
  assert.ok(p.stamina < 100)
  game.input(p.id, { x: NaN, z: 1, seq: 13 })
  for (let i = 0; i < 4; i++) game.tick(0.1)
  const x = p.x
  assert.equal(p.seq, 12)
  game.tick(0.1)
  assert.equal(p.x, x)
  game.input(p.id, { x: 1, z: 0, seq: 14 })
  game.pause(true)
  const snapshot = structuredClone(game.state)
  game.tick(30)
  assert.deepEqual(game.state, snapshot)
  game.pause(false)
  for (let i = 0; i < 12; i++) game.tick(0.1)
  assert.equal(p.x, x)
  assert.equal(p.stamina, 100)
})

test('idle solo player has a head start, takes a small first hit, loses and can replay', () => {
  const game = playing()
  const initial = structuredClone(game.state)
  const [p] = game.state.players
  while (p.hp === 100 && game.state.time < 15) game.tick(1 / 30)
  assert.ok(game.state.time > 10)
  assert.equal(p.hp, 92)
  game.tick(0.1)
  assert.equal(p.hp, 92)
  while (game.state.time < 40 && game.state.phase === 'playing') game.tick(1 / 30)
  assert.equal(p.hp, 0)
  assert.equal(p.status, 'out')
  assert.equal(game.state.phase, 'lost')
  game.start()
  assert.deepEqual(game.state, initial)
})

test('danger increases speed and damage; the monster hunts the nearest live player', () => {
  for (const [index, damage] of [8, 14, 22, 30].entries()) {
    const game = playing(3)
    const s = game.state
    s.time = Math.max(3, index * 25)
    Object.assign(s.players[1], { x: 2, z: -13.5 })
    Object.assign(s.players[2], { x: -1, z: -13.5, status: 'out' })
    game.tick(0.1)
    assert.equal(s.tier, index + 1)
    assert.ok(Math.abs(s.monster.x - [0.44, 0.55, 0.67, 0.79][index]) < 1e-8)
    game.tick(0.1)
    assert.equal(s.players[1].hp, 100 - damage)
  }
})

test('shared pickups let each player escape, and an escape still counts after disconnect', () => {
  const game = playing(3)
  const s = game.state
  const [a, b, c] = s.players
  Object.assign(a, exit)
  for (const olive of olives) {
    Object.assign(b, olive)
    Object.assign(c, olive)
    game.tick(1 / 30)
  }
  assert.deepEqual(s.collected, [0, 1, 2, 3, 4, 5])
  assert.equal(a.status, 'escaped')
  assert.equal(s.phase, 'playing')
  game.leave(a.id)
  assert.equal(s.host, b.id)
  Object.assign(b, exit)
  game.tick(1 / 30)
  assert.equal(b.status, 'escaped')
  assert.equal(s.phase, 'playing')
  game.leave(b.id)
  Object.assign(c, s.monster, { hp: 1 })
  game.tick(1 / 30)
  assert.equal(s.phase, 'won')
  game.start()
  assert.equal(game.state.players.length, 1)
  assert.equal(game.state.players[0].hp, 100)
  assert.deepEqual(game.state.collected, [])
})

test('solo can collect all six and escape using only movement input', () => {
  const game = playing()
  const [p] = game.state.players
  const route = [
    olives[0], { x: 1.4, z: 5 }, { x: 11, z: 5 }, olives[1], { x: 11, z: 5 },
    { x: 20, z: 4 }, olives[2], { x: 25, z: -22 }, olives[3], { x: 5, z: -22 },
    { x: 5, z: -14 }, olives[4], { x: -24, z: -14 }, { x: -21, z: -4 },
    { x: -21, z: 5 }, olives[5], { x: -20, z: 5 }, { x: 0, z: 5 }, exit,
  ]
  let seq = 0
  for (const target of route) {
    while (distance(p, target) > 0.3 && game.state.phase === 'playing' && seq < 1800) {
      const length = distance(p, target)
      const x = (target.x - p.x) / length
      const z = (target.z - p.z) / length
      game.input(p.id, { x, z, sprint: true, seq: ++seq })
      game.tick(1 / 30)
      assert.ok(p.stamina >= 0 && p.stamina <= 100)
    }
  }
  assert.equal(game.state.phase, 'won')
  assert.equal(p.status, 'escaped')
})
