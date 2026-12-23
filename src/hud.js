import { exit, olives } from '../world.js'
import { sound, music } from './audio.js'
import { camera, controllerConnected } from './input.js'

const $ = (id) => document.getElementById(id)
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
const levels = ['Low', 'Rising', 'High', 'Extreme']
let noticeEnd = 0,
  hitTime = -1

export function clock(t) {
  return [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')
}

function notice(message, time) {
  $('notice').textContent = message
  noticeEnd = time + 2.3
}

function mark(id, player, target) {
  const angle =
    Math.atan2(target.x - player.x, player.z - target.z) - camera.yaw - (camera.behind ? Math.PI : 0)
  const r = Math.min(43, 12 + distance(player, target) * 1.7)
  $(id).style.left = `${50 + r * Math.sin(angle)}%`
  $(id).style.top = `${50 - r * Math.cos(angle)}%`
}

export function updateHud(state, previous, me, focus) {
  const { time, tier, collected, monster, players } = state
  const remaining = olives.filter((_, i) => !collected.includes(i))
  const nearest = remaining.sort((a, b) => distance(a, focus) - distance(b, focus))[0] ?? exit
  const gap = distance(monster, focus)
  if (!previous) {
    notice(`Find all ${olives.length} olives`, time)
    hitTime = -1
  } else {
    if (previous.tier !== tier) notice(`Danger: ${levels[tier - 1]}`, time)
    if (previous.collected.length < collected.length) {
      sound('pickup')
      notice(remaining.length ? 'Olive collected!' : 'Exit open! Follow the green dot', time)
    }
    if (me.hp < previous.players.find((p) => p.id === me.id)?.hp) {
      hitTime = time
      sound('hit')
    }
  }
  if (time > noticeEnd) $('notice').textContent = ''
  $('hurt').style.opacity = Math.max(0, 1 - (time - hitTime) * 2, (7 - gap) * 0.065)
  $('count').textContent = `${collected.length} / ${olives.length}`
  $('task').textContent = remaining.length ? 'Collect olives' : 'Reach the exit'
  $('timer').textContent = clock(time)
  $('danger').textContent = gap < 5 ? 'Run!' : `Risk: ${levels[tier - 1]}`
  $('danger').style.color = gap < 5 ? '#ff5442' : ['#bcfb29', '#ffc26d', '#ff8b41', '#ff5442'][tier - 1]
  $('hp').textContent = focus.hp
  $('health').style.width = `${focus.hp}%`
  $('stamina').style.width = `${focus.stamina}%`
  $('spectate').textContent =
    me.status === 'alive' ? '' : `${me.status === 'escaped' ? 'Escaped' : 'Caught'} · Watching ${focus.name}`
  $('party').innerText = players
    .filter((p) => p.id !== me.id)
    .map((p) => `${p.name} · ${p.status === 'alive' ? p.hp + ' HP' : p.status}`)
    .join('\n')
  mark('target', focus, nearest)
  mark('enemy', focus, monster)
  $('enemy').hidden = gap > 20
  $('range').textContent = `${remaining.length ? 'Olive' : 'Exit'} · ${Math.ceil(distance(focus, nearest))} m`
  $('hint').textContent =
    time > 8
      ? ''
      : controllerConnected()
        ? 'Left stick: move · Right stick: look · RT: sprint'
        : `WASD: move · ${document.pointerLockElement ? 'Mouse' : 'Drag'}: look · Shift: sprint`
  music(gap, tier)
}
