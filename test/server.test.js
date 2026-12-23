import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { attachMultiplayer } from '../server.js'

async function startServer(t) {
  const server = createServer()
  attachMultiplayer(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const clients = []
  t.after(() => {
    for (const ws of clients) ws.terminate()
    server.close()
  })
  return async function connect() {
    const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws`)
    clients.push(ws)
    const messages = on(ws, 'message')
    await once(ws, 'open')
    return {
      send: data => ws.send(JSON.stringify(data)),
      close: () => ws.close(),
      async read(type, match = () => true) {
        while (true) {
          const { value } = await messages.next()
          const message = JSON.parse(value[0])
          if (message.type === type && match(message)) return message
        }
      },
    }
  }
}

test('solo starts immediately, acknowledges movement, and supports pause and resume', { timeout: 5000 }, async t => {
  const connect = await startServer(t)
  const solo = await connect()
  solo.send({ type: 'solo', name: '  Alex ' })
  const { id } = await solo.read('welcome')
  const state = await solo.read('state')
  assert.equal(typeof id, 'string')
  assert.equal(state.code, '')
  assert.equal(state.phase, 'playing')
  assert.equal(state.host, id)
  assert.equal(state.players[0].name, 'Alex')
  solo.send({ type: 'input', x: 0, z: -1, sprint: true, seq: 9 })
  const moved = await solo.read('state', s => s.players[0].seq === 9)
  assert.ok(moved.players[0].z < state.players[0].z)
  solo.send({ type: 'pause', paused: true })
  const paused = await solo.read('state', s => s.paused)
  const other = await connect()
  other.send({ type: 'join', code: id })
  assert.match((await other.read('error')).message, /not found/)
  solo.send({ type: 'pause', paused: false })
  const resumed = await solo.read('state', s => !s.paused)
  assert.equal(paused.time, resumed.time)
  assert.deepEqual(paused.players, resumed.players)
  await solo.read('state', s => s.time > paused.time)
})

test('rooms enforce capacity, host start, late join, disconnect and multiplayer pause rules', { timeout: 5000 }, async t => {
  const connect = await startServer(t)
  const [host, guest, third, fourth, extra] = await Promise.all(Array.from({ length: 5 }, connect))
  host.send({ type: 'create', name: 'Host' })
  const { id } = await host.read('welcome')
  const lobby = await host.read('state')
  assert.equal(lobby.phase, 'lobby')
  assert.equal(lobby.host, id)
  assert.match(lobby.code, /^[A-Z]{4}$/)
  const join = { type: 'join', code: lobby.code.toLowerCase(), name: 'Guest' }
  guest.send(join)
  const guestId = (await guest.read('welcome')).id
  assert.notEqual(id, guestId)
  guest.send({ type: 'start' })
  assert.match((await guest.read('error')).message, /host/)
  third.send(join)
  fourth.send(join)
  await host.read('state', s => s.players.length === 4)
  extra.send(join)
  assert.match((await extra.read('error')).message, /full/)
  host.close()
  await guest.read('state', s => s.host === guestId && s.players.length === 3)
  guest.send({ type: 'start' })
  const round = await third.read('state', s => s.phase === 'playing')
  assert.equal(new Set(round.players.map(p => p.x)).size, 3)
  guest.send({ type: 'pause', paused: true })
  guest.send({ type: 'input', x: 1, z: 0, seq: 5 })
  const updated = await fourth.read('state', s => s.players[0].seq === 5)
  assert.equal(updated.paused, false)
  assert.ok(updated.players[0].x > round.players[0].x)
  assert.equal(updated.players[1].x, round.players[1].x)
  extra.send(join)
  assert.match((await extra.read('error')).message, /started/)
})
