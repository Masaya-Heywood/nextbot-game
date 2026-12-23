import { settings, unlock } from './audio.js'

const keys = new Set()
const view = document.querySelector('#view')
const stick = document.querySelector('#stick')
const run = document.querySelector('#run')
const touch = { x: 0, y: 0 }
let drag,
  previous = [],
  lastAxis = 0,
  pad
export const controllerConnected = () => Boolean(pad)
export const camera = { yaw: 0, pitch: 0.32, behind: false }
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const axis = (n) => (Math.abs(n) > 0.16 ? n : 0)
const pressed = (i) => pad?.buttons[i]?.pressed

function turn(x, y) {
  const scale = 0.35 + settings.sensitivity * 0.013
  camera.yaw += x * scale
  camera.pitch = clamp(camera.pitch + y * scale, -0.075, 0.93)
}

export function resetInput() {
  keys.clear()
  drag = null
  touch.x = touch.y = 0
  stick.firstElementChild.style.transform = ''
  run.classList.remove('active')
  camera.behind = false
}

export function lock() {
  if (!matchMedia('(pointer:fine)').matches || pad || document.pointerLockElement) return
  view.requestPointerLock?.()?.catch(() => {}) // Drag and arrow keys also work in embedded browsers.
}

export function bindInput(isPlaying, pause, back) {
  addEventListener('keydown', (e) => {
    unlock()
    if (!isPlaying()) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    keys.add(e.code)
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', resetInput)
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && isPlaying()) pause()
  })
  view.addEventListener('pointerdown', (e) => {
    if (!isPlaying()) return
    view.setPointerCapture(e.pointerId)
    if (e.pointerType === 'mouse') lock()
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  view.addEventListener('lostpointercapture', () => {
    drag = null
  })
  document.addEventListener('pointermove', (e) => {
    if (!isPlaying()) return
    if (document.pointerLockElement) turn(e.movementX * 0.0028, e.movementY * 0.0028)
    else if (drag?.id === e.pointerId) {
      turn((e.clientX - drag.x) * 0.007, (e.clientY - drag.y) * 0.007)
      drag.x = e.clientX
      drag.y = e.clientY
    }
  })
  stick.onpointerdown = (e) => stick.setPointerCapture(e.pointerId)
  stick.onpointermove = (e) => {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const rect = stick.getBoundingClientRect()
    touch.x = clamp((e.clientX - rect.left - rect.width / 2) / 36, -1, 1)
    touch.y = clamp((e.clientY - rect.top - rect.height / 2) / 36, -1, 1)
    stick.firstElementChild.style.transform = `translate(${touch.x * 36}px,${touch.y * 36}px)`
  }
  stick.onlostpointercapture = () => {
    touch.x = touch.y = 0
    stick.firstElementChild.style.transform = ''
  }
  run.onclick = () => run.classList.toggle('active')

  function poll() {
    const current = navigator.getGamepads?.().find(Boolean)
    if (Boolean(current) !== Boolean(pad)) {
      document.querySelector('#padState').textContent = current
        ? 'Controller connected'
        : 'Controller supported'
      previous = []
    }
    pad = current
    if (!pad) return
    const tapped = (i) => pressed(i) && !previous[i]
    const direction = Math.sign(axis(pad.axes[1]))
    if (tapped(0) || tapped(9)) unlock()
    if (isPlaying()) {
      if (tapped(9)) pause()
    } else if (tapped(1) || tapped(9)) back()
    else {
      const panel = document.querySelector('dialog[open]') ?? document.querySelector('#menu')
      const items = [...panel.querySelectorAll('button:not(:disabled),input')]
      const old = items.indexOf(document.activeElement)
      const delta =
        (direction && direction !== lastAxis ? direction : 0) || Number(tapped(13)) - Number(tapped(12))
      if (delta || tapped(0)) {
        panel.querySelector('.pad')?.classList.remove('pad')
        const el = items[old < 0 ? 0 : (old + delta + items.length) % items.length]
        el?.focus()
        el?.classList.add('pad')
        if (tapped(0)) el?.click()
      }
      if (document.activeElement.type === 'range' && (tapped(14) || tapped(15))) {
        const slider = document.activeElement
        slider.valueAsNumber += tapped(14) ? -5 : 5
        slider.dispatchEvent(new Event('input'))
      }
    }
    previous = pad.buttons.map((b) => b.pressed)
    lastAxis = direction
  }
  // Embedded browsers can disable Gamepad access via Permissions Policy.
  try {
    poll()
    // Sample short button presses independently of the WebGL frame rate.
    if (navigator.getGamepads) setInterval(poll, 1000 / 60)
  } catch {
    document.querySelector('#padState').textContent = 'Keyboard & mouse'
  }
}

export function movement(dt) {
  const key = (code) => Number(keys.has(code))
  const right = key('KeyD') - key('KeyA') + axis(pad?.axes[0]) + touch.x
  const forward = key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown') - axis(pad?.axes[1]) - touch.y
  turn((key('ArrowRight') - key('ArrowLeft') + axis(pad?.axes[2])) * dt * 2.7, axis(pad?.axes[3]) * dt * 1.8)
  camera.behind = keys.has('Space') || !!pressed(4)
  const sprint =
    keys.has('ShiftLeft') || keys.has('ShiftRight') || !!pressed(7) || run.classList.contains('active')
  const sin = Math.sin(camera.yaw),
    cos = Math.cos(camera.yaw)
  const scale = Math.max(1, Math.hypot(right, forward))
  return { x: (right * cos + forward * sin) / scale, z: (right * sin - forward * cos) / scale, sprint }
}
