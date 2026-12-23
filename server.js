import { randomInt } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'
import { WebSocket, WebSocketServer } from 'ws'
import { Game } from './game.js'

function roomCode(rooms) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code
  do {
    code = Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('')
  } while (rooms.has(code))
  return code
}

function broadcast(room) {
  const snapshot = JSON.stringify(room.game.state)
  for (const ws of room.sockets) {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 64 * 1024) ws.send(snapshot)
  }
}

export function attachMultiplayer(server, dev = false) {
  const rooms = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 })
  server.on('upgrade', (req, socket, head) => {
    const path = req.url.split('?')[0]
    if (dev && path === '/vite-hmr') return
    if (path !== '/ws') return socket.destroy()
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws))
  })

  let nextId = 0
  wss.on('connection', ws => {
    const id = String(++nextId)
    let room
    const error = message => ws.send(JSON.stringify({ type: 'error', message }))
    ws.on('error', () => ws.terminate())
    ws.on('message', data => {
      let msg
      try {
        msg = JSON.parse(data)
      } catch {
        return error('Invalid message.')
      }
      if (!msg || typeof msg.type !== 'string') return error('Invalid message.')
      if (!room) {
        if (msg.type === 'join') {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : ''
          const target = rooms.get(code)
          if (!target || !target.game.state.code) return error('Room not found.')
          if (target.game.state.phase !== 'lobby') return error('Game already started.')
          if (target.sockets.size >= 4) return error('Room is full.')
          room = target
        } else if (msg.type === 'create' || msg.type === 'solo') {
          const code = msg.type === 'solo' ? '' : roomCode(rooms)
          room = { game: new Game(code), sockets: new Set() }
          rooms.set(code || id, room)
        } else {
          return error('Create or join a room first.')
        }
        const name = typeof msg.name === 'string' ? msg.name.trim().slice(0, 16) : ''
        room.sockets.add(ws)
        room.game.join(id, name || 'Player')
        if (msg.type === 'solo') room.game.start()
        ws.send(JSON.stringify({ type: 'welcome', id }))
      } else if (msg.type === 'input') {
        return room.game.input(id, msg)
      } else if (msg.type === 'start') {
        if (room.game.state.host !== id) return error('Only the host can start.')
        if (room.game.state.phase === 'playing') return error('Game already started.')
        room.game.start()
      } else if (msg.type === 'pause') {
        if (room.game.state.code) return
        room.game.pause(msg.paused)
      } else {
        return error('Invalid message.')
      }
      broadcast(room)
    })
    ws.on('close', () => {
      if (!room) return
      room.sockets.delete(ws)
      room.game.leave(id)
      if (room.sockets.size === 0) rooms.delete(room.game.state.code || id)
      else broadcast(room)
    })
  })

  let last = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    for (const room of rooms.values()) {
      const { game } = room
      if (game.state.phase !== 'playing' || game.state.paused) continue
      game.tick(dt)
      broadcast(room)
    }
  }, 1000 / 30)
  server.on('close', () => clearInterval(timer))
}

export async function createGameServer(dev = false) {
  const server = createServer()
  if (dev) {
    const vite = await import('vite')
    const app = await vite.createServer({
      server: { middlewareMode: true, ws: { server, path: '/vite-hmr' } },
    })
    server.on('request', app.middlewares)
  } else {
    server.on('request', sirv('dist'))
  }
  attachMultiplayer(server, dev)
  return server
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await createGameServer(process.argv.includes('--dev'))
  const port = Number(process.env.PORT || 5173)
  server.listen(port, '0.0.0.0', () => console.log(`Game listening on port ${server.address().port}`))
}
