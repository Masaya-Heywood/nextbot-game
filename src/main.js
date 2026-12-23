import './style.css'
import {
  CircleHelp,
  ChevronsRight,
  Footprints,
  Gamepad2,
  Heart,
  Maximize,
  Navigation2,
  Pause,
  Play,
  Settings,
  Timer,
  UsersRound,
  Volume2,
  VolumeX,
  X,
  Zap,
  Copy,
  createIcons,
} from 'lucide'
import { olives } from '../world.js'
import { Game } from '../game.js'
import { applySettings, settings, sound, unlock } from './audio.js'
import { bindInput, camera, lock, movement, resetInput } from './input.js'
import { clock, updateHud } from './hud.js'

const $ = (id) => document.getElementById(id)
const panel = $('panel')
const icons = {
  CircleHelp,
  ChevronsRight,
  Footprints,
  Gamepad2,
  Heart,
  Maximize,
  Navigation2,
  Pause,
  Play,
  Settings,
  Timer,
  UsersRound,
  Volume2,
  VolumeX,
  X,
  Zap,
  Copy,
}
const drawIcons = () => createIcons({ icons })
const button = (id, label, primary = false) =>
  `<button class="action ${primary ? 'primary' : ''}" id="${id}">${label}</button>`
const playing = () => state?.phase === 'playing' && !panel.open
let state, scene, socket, solo, id, cancel, toastTimeout
let seq = 0,
  previousFrame = 0,
  lastSend = 0,
  firstFrame = true

function toast(message) {
  clearTimeout(toastTimeout)
  $('toast').textContent = message
  $('toast').hidden = false
  toastTimeout = setTimeout(() => ($('toast').hidden = true), 3500)
}

function show(title, content, onCancel = () => panel.close()) {
  cancel = onCancel
  panel.innerHTML = `<header><h2 id="heading">${title}</h2>
    <button class="square" id="close" aria-label="Close"><i data-lucide="x"></i></button></header>${content}`
  $('close').onclick = cancel
  drawIcons()
  if (!panel.open) panel.showModal()
  panel.querySelector('.primary')?.focus()
}

panel.oncancel = (e) => {
  e.preventDefault()
  cancel()
}
panel.onclick = (e) => {
  if (e.target !== panel) return
  const rect = panel.getBoundingClientRect()
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    cancel()
}
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) {
      unlock()
      sound('click')
    }
  },
  true,
)

function soundIcon() {
  const label = settings.muted ? 'Unmute audio' : 'Mute audio'
  $('sound').title = label
  $('sound').setAttribute('aria-label', label)
  $('sound').innerHTML = `<i data-lucide="${settings.muted ? 'volume-x' : 'volume-2'}"></i>`
  drawIcons()
}
$('sound').onclick = () => {
  settings.muted = !settings.muted
  applySettings()
  soundIcon()
}
soundIcon()
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('Fullscreen is unavailable in this browser.')
  }
}

function preferences(done) {
  show(
    'Settings',
    [
      ['volume', 'Audio volume'],
      ['sensitivity', 'Look sensitivity'],
    ]
      .map(
        ([key, label]) =>
          `<label for="${key}">${label}<output id="${key}Value">${settings[key]}%</output></label>
    <input type="range" id="${key}" value="${settings[key]}" min="0" max="100">`,
      )
      .join('') + button('done', 'Done', true),
    done,
  )
  for (const key of ['volume', 'sensitivity']) {
    $(key).oninput = () => {
      settings[key] = $(key).valueAsNumber
      $(key + 'Value').value = `${settings[key]}%`
      if (key === 'volume') {
        settings.muted = false
        soundIcon()
        sound('click')
      }
      applySettings()
    }
  }
  $('done').onclick = done
}
$('settings').onclick = () => preferences(() => panel.close())

$('guide').onclick = () => {
  show(
    'How to play',
    `
    <p>Run through all <strong>${olives.length} glowing olives</strong> to unlock the warehouse exit. Your team shares pickups. Each survivor must get back to the exit by the starting point.</p>
    <p>Follow the <strong>green dot</strong> on your detector. It points to the nearest olive, then the exit. The red dot warns you when the Nextbot is close.</p>
    <p>It gets faster and hits harder every 25 seconds. Save some stamina for the chase!</p>
    <div class="line"></div>
    <div class="keys">
      <span>Controls</span><b>Keyboard</b><b>Xbox</b>
      <span>Move</span><span>WASD</span><span>Left stick</span>
      <span>Look</span><span>Mouse / ← →</span><span>Right stick</span>
      <span>Sprint</span><span>Shift</span><span>RT</span>
      <span>Look back</span><span>Space</span><span>LB</span>
      <span>Menu</span><span>Esc / P</span><span>Menu</span>
    </div>${button('gotIt', 'Got it', true)}`,
  )
  $('gotIt').onclick = () => panel.close()
}

function multiplayer(error = '') {
  show(
    'Multiplayer',
    `
    <p>Team up with up to three friends.</p>
    <p id="error" role="alert"></p>
    <label for="name">Display name</label>
    <input id="name" maxlength="16" autocomplete="off" placeholder="Player">
    ${button('host', 'Create room', true)}
    <div class="line"></div>
    <label for="code">Join with a room code</label>
    <form class="row" id="join">
      <input id="code" maxlength="4" placeholder="ABCD" pattern="[a-zA-Z]{4}" required autocomplete="off">
      <button class="action">Join</button>
    </form>`,
  )
  $('error').textContent = error
  $('name').value = localStorage.getItem('olive-name') ?? ''
  $('host').onclick = () => connect('create')
  $('join').onsubmit = (e) => {
    e.preventDefault()
    connect('join', $('code').value)
  }
}

function lobby() {
  const host = state.host === id
  show(
    'Team lobby',
    `
    <p>Share this room code with your team:</p>
    <div class="row"><strong id="roomCode" class="code"></strong>
    <button id="copy" class="square" aria-label="Copy code"><i data-lucide="copy"></i></button></div>
    <div class="line"></div>
    <p>Players · ${state.players.length} / 4</p><div id="roster"></div>
    ${host ? button('start', 'Start game', true) : '<p>Waiting for the host to start…</p>'}
    ${button('leave', 'Leave room')}`,
    leave,
  )
  $('roomCode').textContent = state.code
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(state.code)
      $('copy').textContent = '✓'
    } catch {
      window.getSelection().selectAllChildren($('roomCode'))
    }
  }
  for (const p of state.players) {
    const row = document.createElement('div')
    row.className = 'player'
    row.textContent = p.name + (p.id === id ? ' (you)' : '')
    if (p.id === state.host) {
      const tag = document.createElement('span')
      tag.textContent = 'Host'
      row.append(tag)
    }
    $('roster').append(row)
  }
  if (host) $('start').onclick = () => send({ type: 'start' })
  $('leave').onclick = leave
}

function results() {
  const won = state.phase === 'won'
  const host = state.host === id
  const escaped = state.players.filter((p) => p.status === 'escaped')
  show(
    won ? 'Extraction complete' : 'Caught!',
    `
    <p>${won ? 'The team escaped the warehouse!' : 'The Nextbot caught every runner.'}</p>
    <div class="player">Time <span>${clock(state.time)}</span></div>
    <div class="player">Olives <span>${state.collected.length} / ${olives.length}</span></div>
    <div class="player">Escaped <span>${escaped.length} / ${state.players.length}</span></div>
    ${host ? button('retry', 'Play again', true) : '<p>Waiting for the host to restart…</p>'}
    ${button('leave', 'Main menu')}`,
    leave,
  )
  if (host) $('retry').onclick = () => (solo ? startSolo() : send({ type: 'start' }))
  $('leave').onclick = leave
}

function pause() {
  if (state?.phase !== 'playing') return
  resetInput()
  solo?.pause(true)
  show(
    state.code ? 'Game menu' : 'Paused',
    `
    ${state.code ? '<p>The multiplayer round is still running.</p>' : ''}
    ${button('resume', 'Resume', true)}
    ${button('adjust', 'Settings')}${button('leave', 'Leave game')}`,
    resume,
  )
  document.exitPointerLock?.()
  $('resume').onclick = resume
  $('adjust').onclick = () => preferences(pause)
  $('leave').onclick = leave
}

function resume() {
  solo?.pause(false)
  panel.close()
  lock()
}

function send(msg) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg))
}

function leave() {
  const old = socket
  socket = state = solo = null
  old?.close()
  resetInput()
  document.exitPointerLock?.()
  panel.close()
  $('game').hidden = true
  $('menu').hidden = false
  document.activeElement?.blur()
}

function startSolo() {
  solo.start()
  receive(structuredClone(solo.state))
}

let connectionAttempt = 0
async function connect(type, code = '') {
  const attempt = ++connectionAttempt
  const name = $('name')?.value.trim() || 'Player'
  if (type !== 'solo') localStorage.setItem('olive-name', name)
  show('Connecting…', '<p>Opening the warehouse…</p>', leave)
  try {
    if (!scene) {
      const { createScene } = await import('./scene.js')
      scene ??= createScene($('view'))
    }
  } catch (error) {
    console.error(error)
    leave()
    toast('Unable to load the warehouse. Check WebGL 2 support and reload.')
    return
  }
  if (attempt !== connectionAttempt || !panel.open || cancel !== leave) return
  if (type === 'solo') {
    solo = new Game('')
    id = 'solo'
    solo.join(id, name)
    return startSolo()
  }
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  socket = ws
  ws.onopen = () => {
    if (socket === ws) send({ type, name, code })
  }
  ws.onmessage = (e) => {
    if (socket !== ws) return
    const msg = JSON.parse(e.data)
    if (msg.type === 'error') {
      leave()
      multiplayer(msg.message)
    }
    if (msg.type === 'welcome') id = msg.id
    if (msg.type === 'state') receive(msg)
  }
  ws.onclose = () => {
    if (socket !== ws) return
    leave()
    toast(
      location.hostname.endsWith('github.io')
        ? 'GitHub Pages hosts solo play. Multiplayer needs the Node server.'
        : 'Multiplayer server unavailable. Reconnect or try Play Solo.',
    )
  }
}

function receive(next) {
  const prev = state
  state = next
  if (next.phase === 'lobby') return lobby()
  if (next.phase !== 'playing') {
    document.exitPointerLock?.()
    if (prev?.phase !== next.phase) sound(next.phase)
    return results()
  }
  const starting = prev?.phase !== 'playing'
  if (starting) {
    panel.close()
    $('menu').hidden = true
    $('game').hidden = false
    resetInput()
    camera.yaw = 0
    camera.pitch = 0.32
    seq = 0
    firstFrame = true
    lock()
  }
  const me = next.players.find((p) => p.id === id)
  const focus = me.status === 'alive' ? me : next.players.find((p) => p.status === 'alive')
  updateHud(next, starting ? null : prev, me, focus)
}

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.5, (now - previousFrame) / 1000)
  previousFrame = now
  if (state?.phase !== 'playing' || solo?.state.paused) return
  const me = state.players.find((p) => p.id === id)
  const focus = me.status === 'alive' ? me : state.players.find((p) => p.status === 'alive')
  if (playing()) {
    const input = movement(Math.min(dt, 0.1))
    if (solo) {
      // Preserve the chase clock on slower devices without stepping through walls or pickups.
      const steps = Math.ceil(dt * 30)
      for (let i = 0; i < steps; i++) {
        solo.input(id, { ...input, seq: ++seq })
        solo.tick(dt / steps)
      }
      receive(structuredClone(solo.state))
      if (!playing()) return
    } else if (me === focus && now - lastSend >= 16) {
      send({ type: 'input', ...input, seq: ++seq })
      lastSend = now
    }
  }
  scene.draw(state, focus, camera, dt, firstFrame)
  firstFrame = false
}

$('pause').onclick = pause
$('solo').onclick = () => connect('solo')
$('multi').onclick = () => multiplayer()
bindInput(playing, pause, () => {
  if (panel.open) cancel()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing() && !state.code) pause()
})
requestAnimationFrame(frame)
