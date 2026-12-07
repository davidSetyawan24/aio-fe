<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MiniGameStage from './MiniGameStage.vue'
import { GAMES, loadData, saveData, submitScore } from '@/lib/miniGame.js'
import { drop, moveBlock, newTower, rescaleTower, speedFor } from '@/lib/games/tumpuk.js'
import { useThemeStore } from '@/stores/theme.js'

defineEmits(['exit'])

const game = GAMES.find((g) => g.key === 'tumpuk')
const theme = useThemeStore()

const canvas = ref(null)
const score = ref(0)
const best = ref(loadData().best.tumpuk || 0)
const started = ref(false)
const paused = ref(false)
const result = ref(null)
const stats = computed(() => [
  { label: 'Tinggi', value: score.value },
  { label: 'Rekor', value: best.value },
])

// keadaan permainan (di luar reaktivitas Vue, dibaca tiap frame)
let alive = true
let tower = null
let falls = []
let cam = 0
let dead = false
let flash = 0
let flashText = ''
let W = 0
let H = 0
let BH = 28
let ctx = null
let raf = 0
let last = 0
let doneTimer = 0
let pending = null
let ro = null
let dirty = true
let colors = { text: '#141410', soft: '#ECEBE6', ink: '#141410', lime: '#C8F04A' }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n, d) => cs.getPropertyValue(n).trim() || d
  colors = { text: v('--text', colors.text), soft: v('--soft', colors.soft), ink: v('--ink', colors.ink), lime: v('--lime', colors.lime) }
}
const isDark = () => theme.resolved === 'dark'

function buzz(ms) {
  try { navigator.vibrate?.(ms) } catch { /* diem aja */ }
}

function blockColor(i) {
  const t = (i % 28) / 28
  const hue = 74 + 74 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2))
  return `hsl(${hue} ${isDark() ? 70 : 80}% ${isDark() ? 52 : 58}%)`
}

function measure() {
  const c = canvas.value
  if (!c || !alive) return
  const r = c.getBoundingClientRect()
  const d = window.devicePixelRatio || 1
  const w = r.width
  const h = r.height
  if (w <= 0 || h <= 0) return
  c.width = Math.round(w * d)
  c.height = Math.round(h * d)
  ctx = ctx || c.getContext('2d')
  ctx?.setTransform(d, 0, 0, d, 0, 0)
  dirty = true
  H = h
  BH = Math.round(clamp(h / 20, 22, 36))
  if (!tower) {
    W = w
    tower = newTower(w)
  } else if (w !== W) {
    tower = rescaleTower(tower, w)
    falls = falls.map((f) => ({ ...f, x: (f.x * w) / W, w: (f.w * w) / W }))
    W = w
  }
}

function restart() {
  clearTimeout(doneTimer)
  doneTimer = 0
  pending = null
  result.value = null
  paused.value = false
  started.value = false
  dead = false
  falls = []
  cam = 0
  flash = 0
  dirty = true
  score.value = 0
  best.value = loadData().best.tumpuk || 0
  tower = null
  measure()
}

function tap() {
  if (!alive || dead || paused.value || result.value || !tower?.cur) return
  started.value = true
  const i = tower.stack.length
  const res = drop(tower)
  tower = res.tower
  for (const f of res.fallen) falls.push({ x: f.x, w: f.w, i, dy: 0, vy: 0, col: blockColor(i) })
  if (res.outcome === 'miss') {
    dead = true
    buzz(40)
    settle()
    doneTimer = setTimeout(finish, 900)
    return
  }
  if (res.outcome === 'perfect') {
    flash = 1
    const p = tower.perfect
    flashText = p >= 3 ? `Pas ×${p}! Melebar ✨` : p === 2 ? 'Pas ×2!' : 'Pas!'
    buzz(15)
  } else {
    buzz(8)
  }
  score.value = tower.score
}

// rekor disimpen pas roboh; kartu hasil baru nongol abis jeda
function settle() {
  const sc = tower ? tower.score : score.value
  const sub = submitScore(loadData(), 'tumpuk', sc)
  if (sub.isRecord) saveData(sub.data)
  best.value = sub.best
  pending = {
    emoji: '💥',
    title: 'Menaranya roboh!',
    value: sc,
    sub: 'tingkat',
    isRecord: sub.isRecord,
    recordText: !sub.isRecord && sub.best ? `Rekor ${sub.best}` : '',
  }
}

function finish() {
  if (!alive || !pending) return
  result.value = pending
  pending = null
}

function step(dt) {
  if (tower?.cur) tower = { ...tower, cur: moveBlock(tower.cur, dt, speedFor(tower.score, W), W) }
  for (const f of falls) { f.vy += 1800 * dt; f.dy += f.vy * dt }
  falls = falls.filter((f) => f.dy < H + 200)
  const len = tower ? tower.stack.length : 1
  const target = Math.max(0, (len + 1) * BH - H * 0.55)
  const camMoved = Math.abs(target - cam) > 0.01
  cam = camMoved ? cam + (target - cam) * Math.min(1, dt * 6) : target
  const flashed = flash > 0
  flash = Math.max(0, flash - dt * 1.2)
  // cuma gambar ulang kalau ada yang gerak (hemat GPU pas jeda / kartu hasil)
  if (tower?.cur || falls.length || camMoved || flashed) dirty = true
}

function rr(x, y, w, h, r) {
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r)
  else ctx.rect(x, y, w, h)
}

function draw() {
  if (!ctx || !tower || !dirty) return
  dirty = false
  const baseY = H - 46 + cam
  const yOf = (i) => baseY - (i + 1) * BH
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = colors.soft
  ctx.fillRect(0, baseY, W, H)
  tower.stack.forEach((b, i) => {
    const y = yOf(i)
    if (y > H || y < -BH) return
    ctx.fillStyle = i === 0 ? colors.ink : blockColor(i)
    rr(b.x, y + 1, b.w, BH - 2, 7)
    ctx.fill()
    if (i === 0) {
      ctx.fillStyle = colors.lime
      ctx.font = `800 ${BH * 0.5}px 'Plus Jakarta Sans'`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('aio.', b.x + b.w / 2, y + BH / 2)
    }
  })
  if (tower.cur) {
    const y = yOf(tower.stack.length)
    ctx.fillStyle = blockColor(tower.stack.length)
    rr(tower.cur.x, y + 1, tower.cur.w, BH - 2, 7)
    ctx.fill()
    ctx.strokeStyle = isDark() ? 'rgba(255,255,255,.35)' : 'rgba(20,20,16,.18)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  for (const f of falls) {
    ctx.globalAlpha = 0.85
    ctx.fillStyle = f.col
    rr(f.x, yOf(f.i) + f.dy + 1, f.w, BH - 2, 7)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  if (flash > 0) {
    const top = tower.stack[tower.stack.length - 1]
    ctx.globalAlpha = flash
    ctx.fillStyle = colors.text
    ctx.font = `800 18px 'Plus Jakarta Sans'`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(flashText, top.x + top.w / 2, yOf(tower.stack.length - 1) - BH - 14 - (1 - flash) * 20)
    ctx.globalAlpha = 1
  }
}

function loop(now) {
  if (!alive) return
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (!paused.value) step(dt)
  draw()
  raf = requestAnimationFrame(loop)
}

function onKey(e) {
  if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return
  const el = e.target
  if (el?.closest?.('.mg-stage') && el.closest('button, input, textarea, select, a')) return
  if (result.value) return
  e.preventDefault()
  if (paused.value) paused.value = false
  else tap()
}

// jeda cuma kalau game masih jalan (bukan pas jeda sebelum kartu hasil / kartu hasil)
function onBackground() {
  if (!dead && !result.value) paused.value = true
}

function onPointerDown(e) {
  e.preventDefault()
  tap()
}

watch(() => theme.resolved, async () => {
  await nextTick()
  if (!alive) return
  readColors()
  dirty = true
})

onMounted(() => {
  readColors()
  window.addEventListener('keydown', onKey)
  measure()
  if (typeof ResizeObserver !== 'undefined' && canvas.value?.parentElement) {
    ro = new ResizeObserver(() => measure())
    ro.observe(canvas.value.parentElement)
  }
  last = performance.now()
  raf = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  alive = false
  window.removeEventListener('keydown', onKey)
  cancelAnimationFrame(raf)
  clearTimeout(doneTimer)
  ro?.disconnect()
})
</script>

<template>
  <MiniGameStage
    :game="game"
    :stats="stats"
    :result="result"
    :paused="paused"
    @exit="$emit('exit')"
    @again="restart"
    @resume="paused = false"
    @background="onBackground"
  >
    <canvas ref="canvas" class="mg-tp-cv" data-test="tp-canvas" aria-label="Papan Tumpuk" @pointerdown="onPointerDown"></canvas>
    <div v-if="!started" class="mg-tp-hint" data-test="tp-hint">Tap di mana aja buat jatuhin balok</div>
  </MiniGameStage>
</template>

<style scoped>
.mg-tp-cv { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.mg-tp-hint {
  position: absolute; left: 50%; top: 18px; transform: translateX(-50%); padding: 8px 14px; border-radius: 99px;
  background: var(--ink); color: var(--on-ink); font-size: 12.5px; font-weight: 700; white-space: nowrap; pointer-events: none;
  animation: mg-tp-bob 1.6s ease-in-out infinite;
}
@keyframes mg-tp-bob { 50% { transform: translateX(-50%) translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .mg-tp-hint { animation: none; } }
</style>
