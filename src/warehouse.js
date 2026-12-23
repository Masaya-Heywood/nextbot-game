import * as T from 'three'
import { HALF, boxes, exit } from '../world.js'

const size = HALF * 2
const height = 7

function paint(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function gradient() {
  return paint(128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'white')
    grad.addColorStop(0.35, '#ffffff80')
    grad.addColorStop(1, '#fff0')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
  })
}

function concrete(lights) {
  // Bake light pools and contact shadows into the floor once, even on low-end GPUs.
  const resolution = 2048
  return paint(resolution, resolution, (ctx) => {
    ctx.scale(resolution / size, resolution / size)
    ctx.translate(HALF, HALF)
    ctx.fillStyle = '#25303b'
    ctx.fillRect(-HALF, -HALF, size, size)
    ctx.fillStyle = '#dda845'
    for (const { x, z, w, d } of boxes) {
      ctx.strokeStyle = '#c48a27'
      ctx.lineWidth = 0.09
      ctx.strokeRect(x - w / 2 - 0.6, z - d / 2 - 0.6, w + 1.2, d + 1.2)
      ctx.fillStyle = '#070d13'
      ctx.shadowColor = '#010508'
      ctx.shadowBlur = 54
      ctx.fillRect(x - w / 2 - 0.12, z - d / 2 - 0.12, w + 0.24, d + 0.24)
      ctx.shadowBlur = 0
    }
    for (let i = -HALF; i < HALF; i += 4) {
      ctx.fillStyle = '#0c192577'
      ctx.fillRect(i, -HALF, 0.035, size)
      ctx.fillRect(-HALF, i, size, 0.035)
    }
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#f0bd50'
      ctx.fillRect(-0.08, 4 + i * 3, 0.16, 1.45)
    }
    ctx.globalCompositeOperation = 'screen'
    for (const [x, z] of lights) {
      const pool = ctx.createRadialGradient(x, z, 0, x, z, 8)
      pool.addColorStop(0, '#507789')
      pool.addColorStop(0.55, '#223d4c')
      pool.addColorStop(1, '#000')
      ctx.fillStyle = pool
      ctx.fillRect(x - 8, z - 8, 16, 16)
    }
    const pixels = ctx.getImageData(0, 0, resolution, resolution)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = Math.random() * 26 - 13
      for (let j = 0; j < 3; j++) pixels.data[i + j] += noise
    }
    ctx.putImageData(pixels, 0, 0)
  })
}

export function warehouse(scene, glow) {
  scene.background = new T.Color(0x16323e)
  scene.fog = new T.FogExp2(0x193c4a, 0.041)
  scene.add(new T.HemisphereLight(0xdffaff, 0x738696, 1.55))
  const sun = new T.DirectionalLight(0xa9efff, 1.65)
  sun.position.set(6, 10, 4)
  scene.add(sun)

  // One instanced draw for all shelving, cargo, trim, walls and girders.
  const parts = []
  function block(x, y, z, w, h, d, color) {
    parts.push({ x, y, z, w, h, d, color })
  }
  function sign(text, x, y, z, angle, w, h, color = '#ecf4e9', bg = '#13212a') {
    const map = paint(256, 128, (ctx) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 256, 128)
      ctx.strokeStyle = ctx.fillStyle = color
      ctx.lineWidth = 5
      ctx.strokeRect(6, 6, 244, 116)
      ctx.textAlign = 'center'
      ctx.font = '900 88px sans-serif'
      ctx.fillText(text, 128, 96, 224)
    })
    const plaque = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    plaque.position.set(x, y, z)
    plaque.rotation.y = angle
    scene.add(plaque)
    return plaque
  }
  function halo(x, y, z, scale, color) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        opacity: 0.36,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    sprite.scale.set(scale, scale * 0.65, 1)
    sprite.position.set(x, y, z)
    scene.add(sprite)
    return sprite
  }
  const lights = []
  const steel = 0x263949,
    dark = 0x12202b,
    orange = 0xdb6c2a,
    yellow = 0xffba35
  block(0, height, 0, size, 0.2, size, dark)
  for (let i = -HALF; i <= HALF; i += 4) {
    block(i, height - 0.16, 0, 0.2, 0.34, size, steel)
    block(0, height - 0.25, i, size, 0.45, 0.18, steel)
    for (const s of [-1, 1]) {
      block(i, 3.5, s * HALF, 0.32, 7, 0.35, steel)
      block(s * HALF, 3.5, i, 0.35, 7, 0.32, steel)
    }
  }
  for (const s of [-1, 1]) {
    block(s * (HALF + 0.1), 3.5, 0, 0.2, 7, size, 0x3a5061)
    block(0, 3.5, s * (HALF + 0.1), size, 7, 0.2, 0x3a5061)
    for (const y of [0.28, 1.3, 4.7, 5.7]) {
      block(s * (HALF - 0.05), y, 0, 0.18, 0.14, size, y === 1.3 ? yellow : dark)
      block(0, y, s * (HALF - 0.05), size, 0.14, 0.18, y === 1.3 ? yellow : dark)
    }
    for (const z of [-20, -5, 10, 22]) {
      sign(
        s > 0 ? 'EXIT →' : '← EXIT',
        s * (HALF - 0.21),
        3,
        z,
        (-s * Math.PI) / 2,
        3,
        1.2,
        '#98fdd2',
        '#125047',
      )
    }
  }
  const lightMaterial = new T.MeshBasicMaterial({ color: 0xddffff })
  const strip = new T.BoxGeometry(3.5, 0.08, 0.42)
  for (const x of [-22, -11, 0, 11, 22]) {
    for (const z of [-23, -13, -5, 5, 15, 23]) {
      if (x !== 0 && (x + z) % 3 === 0) continue
      lights.push([x, z])
      block(x, 6.23, z, 3.7, 0.18, 0.56, dark)
      const lamp = new T.Mesh(strip, lightMaterial)
      lamp.position.set(x, 6.1, z)
      scene.add(lamp)
      halo(x, 5.98, z, 6, 0x85efff)
    }
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({ map: concrete(lights) }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  let aisle = 0
  for (const { x, z, w, d, h, kind } of boxes) {
    if (kind === 'pillar') {
      block(x, h / 2, z, w, h, d, steel)
      for (let i = 0; i < 7; i++)
        block(x, i * 0.23 + 0.12, z, w + 0.05, 0.23, d + 0.05, i % 2 ? dark : yellow)
      continue
    }
    if (kind === 'crate') {
      block(x, h / 2, z, w, h, d, 0x926440)
      for (const s of [-1, 1]) {
        block(x, h / 2 + s * (h / 2 - 0.15), z, w + 0.08, 0.23, d + 0.08, 0xd99f57)
        for (const t of [-1, 1])
          block(x + s * w * 0.44, h / 2, z + t * d * 0.44, 0.16 * w, h, 0.16 * d, 0xc38b53)
        block(x + s * w * 0.23, h / 2, z, 0.12, h + 0.05, d + 0.06, dark)
      }
      sign('↑↑', x, h * 0.6, z + d / 2 + 0.04, 0, 0.85, 0.6, dark, '#e2c68b')
      continue
    }
    const across = w > d
    const length = Math.max(w, d)
    function shelf(u, y, v, a, b, c, color) {
      if (across) block(x + u, y, z + v, a, b, c, color)
      else block(x + v, y, z + u, c, b, a, color)
    }
    const bays = Math.round(length / 3)
    const span = length / bays
    for (let i = 0; i <= bays; i++) {
      for (const side of [-1, 1]) {
        const u = -length / 2 + i * span
        shelf(u, h / 2, side * 1.43, 0.16, h, 0.18, steel)
        shelf(u, 0.4, side * 1.43, 0.24, 0.8, 0.24, yellow)
      }
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.2 + j * 1.8
      shelf(0, y, 0, length, 0.16, 3, orange)
      for (let i = 0; i < bays; i++) {
        const u = -length / 2 + (i + 0.5) * span
        const color = [0xa48057, 0x836046, 0x4f707e, 0xad8660, 0x79563e][(i + j + aisle) % 5]
        shelf(u, y + 0.14, 0, span - 0.2, 0.14, 2.76, 0x463327)
        const tall = (i + j) % 4 ? 1.38 : 1.02
        shelf(u, y + 0.2 + tall / 2, 0, span - 0.25, tall, 2.6, color)
        shelf(u, y + 0.2 + tall / 2, 0, 0.1, tall + 0.01, 2.62, 0x433931)
        for (const side of [-1, 1]) {
          shelf(u + 0.55, y + 0.74, side * 1.31, 0.42, 0.3, 0.02, 0xdad4b9)
          shelf(u + 0.55, y + 0.8, side * 1.33, 0.3, 0.055, 0.02, dark)
        }
      }
    }
    aisle++
    for (const side of [-1, 1]) {
      const label = String(aisle).padStart(2, '0')
      sign(
        label,
        x + (across ? side * (w / 2 + 0.08) : 0),
        3.9,
        z + (across ? 0 : side * (d / 2 + 0.08)),
        across ? (side * Math.PI) / 2 : side > 0 ? 0 : Math.PI,
        1.85,
        1,
        '#111d24',
        '#ffbc46',
      )
    }
  }

  const doorZ = HALF - 0.32
  block(exit.x, 2, doorZ, 5, 4, 0.2, dark)
  for (let i = 0; i < 14; i++) block(exit.x, 0.14 + i * 0.28, doorZ - 0.12, 4.65, 0.245, 0.1, steel)
  for (const s of [-1, 1]) block(exit.x + s * 2.5, 2, doorZ, 0.24, 4, 0.38, yellow)
  sign('EXIT', exit.x, 4.5, doorZ, Math.PI, 3, 1.1, '#eaffed', '#096047')
  const beacon = halo(exit.x, 3.9, doorZ - 0.5, 7, 0xff3211)
  const pad = new T.Mesh(
    new T.RingGeometry(1.64, 1.8, 48),
    new T.MeshBasicMaterial({ color: 0xbeff29, side: T.DoubleSide }),
  )
  pad.position.set(exit.x, 0.025, exit.z)
  pad.rotation.x = -Math.PI / 2
  scene.add(pad)

  const batch = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), parts.length)
  parts.forEach(({ x, y, z, w, h, d, color }, i) => {
    batch.setMatrixAt(i, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z))
    batch.setColorAt(i, new T.Color(color))
  })
  scene.add(batch)
  return (unlocked) => {
    pad.visible = unlocked
    beacon.material.color.set(unlocked ? 0xbeff29 : 0xff503c)
    beacon.material.opacity = unlocked ? 0.9 : 0.4
  }
}
