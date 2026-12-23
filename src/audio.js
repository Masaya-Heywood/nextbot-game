// Original step sequencer. The bass and percussion close in with the Nextbot.
let ctx,
  master,
  step = 0,
  nextBeat = 0
export const settings = {
  volume: 55,
  muted: false,
  sensitivity: 50,
  ...JSON.parse(localStorage.getItem('olive-audio') || '{}'),
}

export function applySettings() {
  localStorage.setItem('olive-audio', JSON.stringify(settings))
  if (master) master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume / 100, ctx.currentTime, 0.02)
}

export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    applySettings()
  }
  if (ctx.state === 'suspended') ctx.resume()
}

function note(frequency, length, gain, type = 'sine', delay = 0, slide = 1) {
  if (!ctx || settings.muted) return
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  const start = ctx.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  osc.frequency.exponentialRampToValueAtTime(frequency * slide, start + length)
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(gain, start + 0.008)
  env.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(env).connect(master)
  osc.start(start)
  osc.stop(start + length)
}

export function sound(event) {
  if (event === 'click') note(530, 0.075, 0.15, 'triangle', 0, 1.4)
  if (event === 'hit') note(148, 0.42, 0.65, 'sawtooth', 0, 0.15)
  if (event === 'lost') note(185, 1.8, 0.32, 'triangle', 0, 0.16)
  const chime = event === 'won' ? [392, 494, 587, 784, 988] : event === 'pickup' ? [660, 988] : []
  chime.forEach((hz, i) => note(hz, 0.5, 0.35, 'sine', i * 0.09))
}

const bass = [55, 55, 82, 55, 65, 55, 98, 82, 55, 55, 82, 55, 73, 65, 62, 49]
export function music(distance, tier) {
  if (!ctx || ctx.currentTime < nextBeat) return
  const heat = Math.max(0, 1 - distance / 22)
  nextBeat = ctx.currentTime + 60 / (92 + tier * 8 + heat * 28) / 2
  if (step % 2 === 0) note(115, 0.29, 0.17 + heat * 0.5, 'sine', 0, 0.3)
  if (step % 2 === 0 || heat > 0.25) note(bass[step], 0.4, 0.1 + heat * 0.36, 'triangle')
  if (heat > 0.1) {
    note(3200, 0.035, heat * 0.06, 'square', 0.09, 0.4)
    if (step % 4 === 2) note(210, 0.19, heat * 0.16, 'sawtooth', 0, 0.25)
    if ([0, 3, 6, 9, 12, 14].includes(step)) note(bass[step] * 8, 0.18, heat * 0.13, 'square')
  }
  step = (step + 1) % bass.length
}
