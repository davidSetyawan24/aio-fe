<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MiniGameStage from './MiniGameStage.vue'
import { GAMES, loadData, saveData, submitScore } from '@/lib/miniGame.js'
import {
  BONUS_CHANCE, DURATION, MAX_TARGETS, baseRadius, fitTargets, hitTest, lifeFor, placeTarget, pointsFor, radiusAt, spawnEvery,
} from '@/lib/games/tangkep.js'
import { useThemeStore } from '@/stores/theme.js'

defineEmits(['exit'])

const game = GAMES.find((g) => g.key === 'tangkep')
const theme = useThemeStore()

const canvas = ref(null)
const barScale = ref(1)
const score = ref(0)
const combo = ref(0)
const best = ref(loadData().best.tangkep || 0)
const started = ref(false)
const paused = ref(false)
const low = ref(false)
const result = ref(null)
const stats = computed(() => [
  { label: 'Skor', value: score.value, hot: combo.value >= 6 },
  { label: 'Rekor', value: best.value },
])

// keadaan permainan (di luar reaktivitas Vue, dibaca tiap frame)
let alive = true
let over = false
let targets = []
let fx = []
let t = 0
let spawnIn = 0
let W = 0
let H = 0
let ctx = null
let raf = 0
let last = 0
let doneTimer = 0
let pending = null
let ro = null
let dirty = true
let colors = { text: '#141410', muted: '#8A8A80', ink: '#141410', lime: '#C8F04A', amber: '#F5A524' }

function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n, d) => cs.getPropertyValue(n).trim() || d
  colors = {
    text: v('--text', colors.text), muted: v('--muted', colors.muted), ink: v('--ink', colors.ink),
    lime: v('--lime', colors.lime), amber: v('--amber', colors.amber),
  }
}

function buzz(ms) {
  try { navigator.vibrate?.(ms) } catch { /* diem aja */ }
}

function updateBar() {
  const left = Math.max(0, DURATION - t)
  // dibulatin per 0,5% biar nggak render ulang tiap frame
  const scale = Math.ceil((left / DURATION) * 200) / 200
  if (barScale.value !== scale) barScale.value = scale
  const isLow = started.value && left < 10
  if (low.value !== isLow) low.value = isLow
}

function measure() {
  const c = canvas.value
  if (!c || !alive) return
  const r = c.getBoundingClientRect()
  const d = window.devicePixelRatio || 1
  if (r.width <= 0 || r.height <= 0) return
  c.width = Math.round(r.width * d)
  c.height = Math.round(r.height * d)
  ctx = ctx || c.getContext('2d')
  ctx?.setTransform(d, 0, 0, d, 0, 0)
  dirty = true
  W = r.width
  H = r.height
  targets = fitTargets(targets, W, H)
}

function restart() {
  clearTimeout(doneTimer)
  doneTimer = 0
  pending = null
  result.value = null
  paused.value = false
  started.value = false
  over = false
  targets = []
  fx = []
  t = 0
  spawnIn = 0
  dirty = true
  score.value = 0
  combo.value = 0
  best.value = loadData().best.tangkep || 0
  measure()
  updateBar()
}

function spawn() {
  const bonus = Math.random() < BONUS_CHANCE
  const r = baseRadius(W, H, bonus)
  const pos = placeTarget(targets, W, H, r)
  if (!pos) return
  const life = lifeFor(t, bonus)
  targets.push({ ...pos, r0: r, age: 0, life, bonus })
}

function tap(x, y) {
  if (!alive || over || paused.value || result.value) return
  if (!started.value) {
    started.value = true
    return
  }
  dirty = true
  const i = hitTest(targets, x, y)
  if (i < 0) {
    combo.value = 0
    fx.push({ kind: 'txt', x, y, a: 1, s: 'meleset', muted: true })
    return
  }
  const [hit] = targets.splice(i, 1)
  combo.value += 1
  const pts = pointsFor(hit.bonus, combo.value)
  score.value += pts
  fx.push({ kind: 'ring', x: hit.x, y: hit.y, r: radiusAt(hit), a: 1, col: hit.bonus ? colors.amber : colors.lime }, { kind: 'txt', x: hit.x, y: hit.y, a: 1, s: `+${pts}` })
  buzz(10)
}

// rekor disimpen pas game kelar; kartu hasil baru nongol abis jeda
function settle() {
  const sc = score.value
  const sub = submitScore(loadData(), 'tangkep', sc)
  if (sub.isRecord) saveData(sub.data)
  best.value = sub.best
  pending = {
    emoji: '⏱️',
    title: 'Waktunya abis!',
    value: sc,
    sub: 'poin',
    isRecord: sub.isRecord,
    recordText: !sub.isRecord && sub.best ? `Rekor ${sub.best}` : '',
  }
}

function finish() {
  if (!alive || !pending) return
  result.value = pending
  pending = null
}

// dt = animasi (di-clamp 50 ms), play = waktu main beneran (di-clamp 250 ms)
function step(dt, play) {
  for (const f of fx) {
    f.a -= dt * 2.2
    if (f.kind === 'ring') f.r += dt * 90
    else f.y -= dt * 40
  }
  if (fx.length) {
    fx = fx.filter((f) => f.a > 0)
    dirty = true
  }
  if (!started.value || over) return
  dirty = true
  t += play
  updateBar()
  if (DURATION - t <= 0) {
    over = true
    targets = []
    combo.value = 0
    settle()
    doneTimer = setTimeout(finish, 400)
    return
  }
  spawnIn -= play
  if (spawnIn <= 0 && targets.length < MAX_TARGETS) {
    spawn()
    spawnIn = spawnEvery(t)
  }
  for (const g of targets) g.age += play
  const gone = targets.filter((g) => g.age >= g.life)
  if (gone.length) {
    combo.value = 0
    for (const g of gone) fx.push({ kind: 'txt', x: g.x, y: g.y, a: 1, s: '✕', muted: true })
    targets = targets.filter((g) => g.age < g.life)
  }
}

function draw() {
  if (!ctx || !dirty) return
  dirty = false
  ctx.clearRect(0, 0, W, H)
  for (const g of targets) {
    const r = radiusAt(g)
    ctx.beginPath()
    ctx.arc(g.x, g.y, r, 0, Math.PI * 2)
    ctx.fillStyle = g.bonus ? colors.amber : colors.lime
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = colors.ink
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(g.x, g.y, r * 0.38, 0, Math.PI * 2)
    ctx.fillStyle = colors.ink
    ctx.fill()
    if (g.bonus) {
      ctx.fillStyle = colors.amber
      ctx.font = `800 ${r * 0.5}px 'Plus Jakarta Sans'`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('3', g.x, g.y + 1)
    }
  }
  for (const f of fx) {
    ctx.globalAlpha = Math.max(0, f.a)
    if (f.kind === 'ring') {
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
      ctx.lineWidth = 3
      ctx.strokeStyle = f.col
      ctx.stroke()
    } else {
      ctx.fillStyle = f.muted ? colors.muted : colors.text
      ctx.font = `800 ${f.muted ? 14 : 20}px 'Plus Jakarta Sans'`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(f.s, f.x, f.y)
    }
    ctx.globalAlpha = 1
  }
  if (started.value && !over && combo.value >= 3) {
    ctx.fillStyle = colors.text
    ctx.font = `800 15px 'Plus Jakarta Sans'`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`Combo ×${combo.value}`, 18, 28)
  }
}

function loop(now) {
  if (!alive) return
  const raw = (now - last) / 1000
  last = now
  if (!paused.value) step(Math.min(0.05, raw), Math.min(0.25, raw))
  draw()
  raf = requestAnimationFrame(loop)
}

function onPointerDown(e) {
  e.preventDefault()
  const r = canvas.value.getBoundingClientRect()
  tap(e.clientX - r.left, e.clientY - r.top)
}

// jeda cuma kalau game udah jalan dan belum abis
function onBackground() {
  if (started.value && !over && !result.value) paused.value = true
}

// combo kebaca di canvas → gambar ulang pas berubah
watch(combo, () => { dirty = true })
watch(() => theme.resolved, async () => {
  await nextTick()
  if (!alive) return
  readColors()
  dirty = true
})

onMounted(() => {
  readColors()
  measure()
  updateBar()
  if (typeof ResizeObserver !== 'undefined' && canvas.value?.parentElement) {
    ro = new ResizeObserver(() => measure())
    ro.observe(canvas.value.parentElement)
  }
  last = performance.now()
  raf = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  alive = false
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
    <canvas ref="canvas" class="mg-tk-cv" data-test="tk-canvas" aria-label="Papan Tangkep" @pointerdown="onPointerDown"></canvas>
    <div class="mg-tk-bar" :class="{ 'mg-low': low }" data-test="tk-bar"><i :style="{ transform: `scaleX(${barScale})` }" data-test="tk-bar-fill"></i></div>
    <div v-if="!started" class="mg-tk-hint" data-test="tk-hint">Tap buat mulai · 60 detik</div>
  </MiniGameStage>
</template>

<style scoped>
.mg-tk-cv { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.mg-tk-bar { position: absolute; left: 16px; right: 16px; top: 12px; height: 6px; border-radius: 9px; background: var(--soft); overflow: hidden; pointer-events: none; }
.mg-tk-bar i { display: block; height: 100%; width: 100%; background: var(--lime); border-radius: 9px; transform-origin: left; }
.mg-tk-bar.mg-low i { background: var(--red); }
.mg-tk-hint {
  position: absolute; left: 50%; top: 30px; transform: translateX(-50%); padding: 8px 14px; border-radius: 99px;
  background: var(--ink); color: var(--on-ink); font-size: 12.5px; font-weight: 700; white-space: nowrap; pointer-events: none;
  animation: mg-tk-bob 1.6s ease-in-out infinite;
}
@keyframes mg-tk-bob { 50% { transform: translateX(-50%) translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .mg-tk-hint { animation: none; } }
</style>
