import * as T from 'three'
import { boxes, HALF, olives } from '../world.js'
import { gradient, warehouse } from './warehouse.js'

const up = new T.Vector3(0, 1, 0)
const lime = 0xb9ff18

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geometry, material)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

function shadow(parent, map, width, length) {
  const mat = new T.MeshBasicMaterial({ map, color: 0x000000, transparent: true, depthWrite: false })
  mesh(parent, new T.PlaneGeometry(width, length), mat, 0, 0.018).rotation.x = -Math.PI / 2
}

function collectible(scene, map, pos) {
  const group = new T.Group()
  scene.add(group)
  group.position.set(pos.x, 0, pos.z)
  const green = new T.MeshBasicMaterial({ color: lime })
  const fruit = mesh(
    group,
    new T.SphereGeometry(0.4, 24, 16),
    new T.MeshPhongMaterial({ color: 0xa4d900, emissive: 0x628000, shininess: 45 }),
    0,
    1,
  )
  fruit.scale.y = 1.3
  fruit.rotation.z = -0.55
  mesh(
    fruit,
    new T.SphereGeometry(0.17, 16, 12),
    new T.MeshBasicMaterial({ color: 0xff4737 }),
    0,
    0.33,
  ).scale.y = 0.6
  const aura = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: lime,
      opacity: 0.65,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  aura.scale.set(3.2, 3.2, 1)
  group.add(aura)
  mesh(
    group,
    new T.PlaneGeometry(4, 4),
    new T.MeshBasicMaterial({
      map,
      color: lime,
      opacity: 0.45,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0.02,
  ).rotation.x = -Math.PI / 2
  mesh(group, new T.RingGeometry(0.69, 0.74, 40), green, 0, 0.035).rotation.x = -Math.PI / 2
  const motes = Array.from({ length: 10 }, (_, i) =>
    mesh(group, new T.OctahedronGeometry(0.035), green, Math.sin(i * 4) * 0.65, 0, Math.cos(i * 4) * 0.65),
  )
  return (time, collected) => {
    group.visible = !collected
    fruit.position.y = aura.position.y = 1.05 + Math.sin(time * 3) * 0.12
    fruit.rotation.y = time * 2
    motes.forEach((m, i) => {
      m.position.y = (time + i * 0.23) % 2.3
    })
  }
}

function runner(scene, map, index) {
  const root = new T.Group()
  const body = new T.Group()
  scene.add(root)
  root.add(body)
  shadow(root, map, 2.2, 1.65)
  const black = new T.MeshPhongMaterial({ color: 0x040609, specular: 0x293b47 })
  const rim = new T.MeshBasicMaterial({
    color: [0xa3eeff, 0xffc646, 0xec99ff, 0x9affb3][index],
    side: T.BackSide,
  })
  const white = new T.MeshBasicMaterial({ color: 0xffffff })
  function part(parent, geo, x, y, z = 0) {
    const obj = mesh(parent, geo, black, x, y, z)
    mesh(obj, geo, rim).scale.setScalar(1.06)
    return obj
  }
  const head = part(body, new T.SphereGeometry(0.34, 20, 16), 0, 1.85)
  const limbs = []
  part(body, new T.CapsuleGeometry(0.13, 0.64), 0, 1.18)
  for (const s of [-1, 1]) {
    mesh(head, new T.SphereGeometry(0.1, 12, 8), white, s * 0.14, 0, 0.3).scale.set(1, 0.49, 0.35)
    const arm = new T.Group()
    arm.rotation.z = s * 0.4
    arm.position.set(s * 0.09, 1.45, 0)
    body.add(arm)
    part(arm, new T.CapsuleGeometry(0.08, 0.4), 0, -0.2)
    part(arm, new T.CapsuleGeometry(0.08, 0.32), 0, -0.53, 0.1).rotation.x = -0.69
    part(arm, new T.SphereGeometry(0.115), 0, -0.68, 0.22)
    const leg = new T.Group()
    leg.position.set(s * 0.07, 0.86, 0)
    leg.rotation.z = s * 0.16
    body.add(leg)
    part(leg, new T.CapsuleGeometry(0.094, 0.71), 0, -0.37)
    part(leg, new T.CapsuleGeometry(0.12, 0.18), 0, -0.74, 0.05).rotation.x = Math.PI / 2
    limbs.push({ arm, leg, s })
  }
  let stride = 0
  return {
    root,
    animate(x, z, dt, reset) {
      const dx = x - root.position.x,
        dz = z - root.position.z
      const distance = reset ? 0 : Math.hypot(dx, dz)
      const moving = Math.min(1, distance / (dt * 2 + 0.0001))
      if (reset) body.rotation.y = Math.PI
      if (moving > 0.04) {
        const diff = Math.atan2(dx, dz) - body.rotation.y
        body.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 20)
      }
      stride += distance * 2.35
      root.position.set(x, 0, z)
      body.position.y = Math.abs(Math.sin(stride)) * 0.1 * moving
      for (const { arm, leg, s } of limbs) {
        arm.rotation.x = s * Math.sin(stride) * moving
        leg.rotation.x = -arm.rotation.x * 0.9
      }
    },
  }
}

function cameraBounds() {
  const walls = [
    { x: 0, z: HALF, w: HALF * 2, d: 0.8 },
    { x: 0, z: -HALF, w: HALF * 2, d: 0.8 },
    { x: HALF, z: 0, w: 0.8, d: HALF * 2 },
    { x: -HALF, z: 0, w: 0.8, d: HALF * 2 },
  ]
  return [...boxes, ...walls].map(
    ({ x, z, w, d, h = 7 }) =>
      new T.Box3(
        new T.Vector3(x - w / 2 - 0.18, 0, z - d / 2 - 0.18),
        new T.Vector3(x + w / 2 + 0.18, h + 0.15, z + d / 2 + 0.18),
      ),
  )
}

export function createScene(container) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  container.append(renderer.domElement)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(68, 1, 0.055, 90)
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio, 1800 / innerWidth))
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  addEventListener('resize', resize)
  const bounds = cameraBounds()
  const glow = gradient()
  const updateDoor = warehouse(scene, glow)
  const pickups = olives.map((p) => collectible(scene, glow, p))
  const players = Array.from({ length: 4 }, (_, i) => runner(scene, glow, i))
  const monster = new T.Group()
  const texture = new T.TextureLoader().load(`${import.meta.env.BASE_URL}nextbot.png`)
  texture.colorSpace = T.SRGBColorSpace
  const bot = new T.Sprite(new T.SpriteMaterial({ map: texture, alphaTest: 0.15 }))
  bot.scale.set(3.05, 3.45, 1)
  monster.add(bot)
  shadow(monster, glow, 4.5, 3.2)
  scene.add(monster)

  let distance = 4.65
  const look = new T.Ray()
  const hit = new T.Vector3()
  const offset = new T.Vector3()
  function draw(state, focus, view, dt, reset) {
    const follow = 1 - Math.exp(-dt * 18)
    players.forEach(({ root, animate }, i) => {
      const player = state.players[i]
      root.visible = player?.status === 'alive'
      if (!root.visible) return
      const snap = reset || root.name !== player.id
      root.name = player.id
      const blend = snap ? 1 : follow
      animate(
        T.MathUtils.lerp(root.position.x, player.x, blend),
        T.MathUtils.lerp(root.position.z, player.z, blend),
        dt,
        snap,
      )
    })
    const tracked = players[state.players.findIndex((p) => p.id === focus.id)].root
    const yaw = view.yaw + (view.behind ? Math.PI : 0)
    look.origin.copy(tracked.position)
    look.origin.y = 1.53
    look.direction.set(-Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(Math.cos(view.pitch))
    look.direction.y = Math.sin(view.pitch)
    let limit = Math.min(4.65, 4.25 / Math.max(0.01, look.direction.y))
    for (const box of bounds) {
      if (look.intersectBox(box, hit)) limit = Math.min(limit, hit.distanceTo(look.origin) - 0.08)
    }
    distance = Math.max(0.08, Math.min(limit, distance + dt * 10))
    tracked.visible = distance > 1.05
    look.at(distance, camera.position)
    camera.up.copy(up)
    camera.lookAt(look.origin)
    monster.position.lerp(offset.set(state.monster.x, 0, state.monster.z), reset ? 1 : follow)
    // A pursuer directly between the camera and runner must not block the escape route.
    const behind = offset.subVectors(monster.position, tracked.position).dot(look.direction)
    bot.material.opacity = behind > 0.3 && behind < distance ? 0.27 : 1
    bot.position.y = 1.88 + Math.sin(state.time * 6) * 0.16
    bot.material.rotation = Math.sin(state.time * 4) * 0.075
    pickups.forEach((update, i) => update(state.time, state.collected.includes(i)))
    updateDoor(state.collected.length === olives.length)
    renderer.render(scene, camera)
  }
  return { draw }
}
