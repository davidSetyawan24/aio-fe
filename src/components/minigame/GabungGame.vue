<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import MiniGameStage from './MiniGameStage.vue'
import { GAMES, loadData, saveData } from '@/lib/miniGame.js'
import { N, canMove, fromBoard, move, spawn, toBoard } from '@/lib/games/gabung.js'

defineEmits(['exit'])

const game = GAMES.find((g) => g.key === 'gabung')
const uid = Math.random().toString(36).slice(2, 8)
const askId = `mg-gb-ask-${uid}`
const ANIM = 120 // ms: lama animasi geser (visual aja, logika udah beres di handler input)

const root = ref(null)
const noBtn = ref(null)
const m = ref({ side: 0, gap: 0, cell: 0 })
const still = ref(false) // true sebentar pas ukuran berubah: kotak jangan "meluncur"
// yang dirender: kotak hidup + kotak "mati" (yang digabung) sementara. v = angka yang lagi KELIHATAN.
const view = ref([])
const score = ref(0)
const asking = ref(false)
const result = ref(null)
const bestStored = ref(loadData().best.gabung)

// logika (sinkron, nggak reaktif)
let tiles = []
let nextId = 1
let startBest = 0
let holdsRecord = false
let busy = false
let over = false
let alive = true
let animTimer = 0
let resultTimer = 0
let stillTimer = 0
let ro = null
let swipeId = null
let sx = 0
let sy = 0

const stats = computed(() => [
  { label: 'Skor', value: score.value.toLocaleString('id-ID') },
  { label: 'Rekor', value: Math.max(bestStored.value, score.value).toLocaleString('id-ID') },
])

function buzz(n) {
  try { navigator.vibrate?.(n) } catch { /* diem aja */ }
}

// nulis simpenan: baca dulu yang terbaru biar data game lain nggak ketimpa
function persist(clear) {
  const d = loadData()
  d.gabung = clear ? null : { board: toBoard(tiles), score: score.value }
  if (score.value > d.best.gabung) d.best.gabung = score.value
  saveData(d)
  bestStored.value = d.best.gabung
}

function clearSave() {
  const d = loadData()
  d.gabung = null
  saveData(d)
  bestStored.value = d.best.gabung
  return d
}

function item(t, cls = '') {
  return { id: t.id, v: t.v, r: t.r, c: t.c, cls, dead: false }
}

function clearTimers() {
  clearTimeout(animTimer)
  clearTimeout(resultTimer)
  animTimer = 0
  resultTimer = 0
}

function newBoard() {
  clearTimers()
  tiles = []
  // nextId sengaja nggak di-reset: id kotak terus naik biar elemen kotak lama nggak kepake ulang (kotak baru nggak meluncur)
  for (let i = 0; i < 2; i++) {
    const t = spawn(tiles, nextId++)
    if (t) tiles.push(t)
  }
  view.value = tiles.map((t) => item(t, 'new'))
  score.value = 0
  busy = false
  over = false
  asking.value = false
  result.value = null
  holdsRecord = false
  startBest = clearSave().best.gabung
}

function resume(save) {
  tiles = fromBoard(save.board)
  nextId = tiles.length + 1
  view.value = tiles.map((t) => item(t))
  score.value = save.score
}

function measure() {
  if (!alive || !root.value) return
  const r = root.value.getBoundingClientRect()
  const side = Math.max(0, Math.floor(Math.min(r.width - 28, r.height - 80, 520)))
  if (side === m.value.side) return
  const gap = Math.round(side * 0.03)
  const cell = (side - gap * (N + 1)) / N
  m.value = { side, gap, cell }
  still.value = true
  clearTimeout(stillTimer)
  stillTimer = setTimeout(() => { stillTimer = 0; still.value = false }, 60)
}

const px = (i) => m.value.gap + i * (m.value.cell + m.value.gap)
function tileStyle(t) {
  const len = String(t.v).length
  return {
    width: `${m.value.cell}px`,
    height: `${m.value.cell}px`,
    transform: `translate(${px(t.c)}px, ${px(t.r)}px)`,
    fontSize: `${m.value.cell * (len <= 2 ? 0.42 : len === 3 ? 0.34 : len === 4 ? 0.27 : 0.22)}px`,
    zIndex: t.dead ? 0 : 1,
  }
}
const cellStyle = (i) => {
  const r = Math.floor(i / N)
  const c = i % N
  return { width: `${m.value.cell}px`, height: `${m.value.cell}px`, left: `${px(c)}px`, top: `${px(r)}px` }
}

function slide(dir) {
  if (busy || over || asking.value || result.value || !m.value.side) return
  const res = move(tiles, dir)
  if (!res.moved) return
  tiles = res.tiles
  score.value += res.gained
  const sp = spawn(tiles, nextId++)
  if (sp) tiles.push(sp)
  const stuck = !canMove(tiles)
  persist(stuck)
  busy = true
  if (stuck) over = true

  // visual: kotak yang digabung meluncur ke tujuan (angka lama), sisanya pindah ke sel baru
  const byId = new Map(tiles.map((t) => [t.id, t]))
  const merges = res.merges
  const dying = new Map(merges.map((x) => [x.fromId, x.intoId]))
  view.value = view.value.map((v) => {
    const intoId = dying.get(v.id)
    const t = byId.get(intoId ?? v.id)
    return t ? { ...v, r: t.r, c: t.c, cls: '', dead: dying.has(v.id) } : v
  })
  if (merges.length) buzz(8)

  animTimer = setTimeout(() => {
    animTimer = 0
    if (!alive) return
    const grown = new Set(merges.map((x) => x.intoId))
    const next = view.value.filter((v) => !v.dead).map((v) => (grown.has(v.id) ? { ...v, v: byId.get(v.id).v, cls: 'merged' } : v))
    if (sp) next.push(item(sp, 'new'))
    view.value = next
    busy = false
    if (stuck) finish()
  }, ANIM)
}

function finish() {
  resultTimer = setTimeout(() => {
    resultTimer = 0
    if (!alive) return
    asking.value = false
    const topV = Math.max(...tiles.map((t) => t.v))
    result.value = {
      emoji: '🧩',
      title: 'Mentok!',
      value: score.value.toLocaleString('id-ID'),
      sub: `poin · angka paling gede ${topV}`,
      isRecord: score.value > 0 && (holdsRecord || score.value > startBest),
      recordText: bestStored.value ? `Rekor ${bestStored.value.toLocaleString('id-ID')}` : '',
    }
  }, 500)
}

function restart() {
  if (!alive) return
  if (score.value > 0 && !result.value) {
    asking.value = true
    nextTick(() => noBtn.value?.focus({ preventScroll: true }))
    return
  }
  newBoard()
}

function confirmRestart() {
  newBoard()
}

const DIRS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyA: 'L', KeyD: 'R', KeyW: 'U', KeyS: 'D' }
function onKey(e) {
  if (e.code === 'Escape' || e.key === 'Escape') {
    if (asking.value && !e.repeat) asking.value = false
    return
  }
  const dir = DIRS[e.code]
  if (!dir || e.metaKey || e.ctrlKey || e.altKey) return
  e.preventDefault() // panah yang diabaikan pun ditahan, biar halaman di belakang nggak ke-scroll
  if (e.repeat || result.value || asking.value) return
  slide(dir)
}

function onDown(e) {
  if (asking.value || result.value) return
  // pointerup/cancel yang hilang nggak boleh ngebekuin swipe: pointer primer baru ngambil alih
  if (swipeId !== null && !e.isPrimary) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (e.target?.closest?.('button, [role="dialog"]')) return
  swipeId = e.pointerId
  sx = e.clientX
  sy = e.clientY
  try { root.value?.setPointerCapture?.(e.pointerId) } catch { /* diem aja */ }
}
function onUp(e) {
  if (e.pointerId !== swipeId) return
  swipeId = null
  const dx = e.clientX - sx
  const dy = e.clientY - sy
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
  slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'))
}
function onCancel(e) {
  if (e.pointerId === swipeId) swipeId = null
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  const d = loadData()
  const save = d.gabung
  if (save && canMove(fromBoard(save.board))) {
    resume(save)
    holdsRecord = d.best.gabung <= save.score
    startBest = d.best.gabung
  } else {
    newBoard()
  }
  await nextTick()
  if (!alive || !root.value) return
  ro = new ResizeObserver(measure)
  ro.observe(root.value)
  measure()
})

onBeforeUnmount(() => {
  alive = false
  clearTimers()
  clearTimeout(stillTimer)
  window.removeEventListener('keydown', onKey)
  ro?.disconnect()
})
</script>

<template>
  <MiniGameStage
    :game="game"
    :stats="stats"
    :result="result"
    :paused="false"
    :esc-blocked="asking"
    @exit="$emit('exit')"
    @again="newBoard"
  >
    <div
      ref="root"
      class="mg-gb"
      data-test="gb-root"
      @pointerdown="onDown"
      @pointerup="onUp"
      @pointercancel="onCancel"
      @lostpointercapture="onCancel"
    >
      <div
        class="mg-gb-board"
        :class="{ 'mg-gb-still': still }"
        role="group"
        aria-label="Papan Gabung — geser buat ngegabungin angka"
        data-test="gb-board"
        :style="{ width: `${m.side}px`, height: `${m.side}px` }"
      >
        <div v-for="i in N * N" :key="`c${i}`" class="mg-gb-cell" :style="cellStyle(i - 1)" />
        <div
          v-for="t in view"
          :key="t.id"
          class="mg-gb-tile"
          :class="[t.cls && `mg-gb-${t.cls}`, { 'mg-gb-dead': t.dead, 'mg-gb-top': t.v >= 1024 }]"
          :data-v="t.v"
          :style="tileStyle(t)"
          aria-hidden="true"
        ><span>{{ t.v }}</span></div>
      </div>
      <div class="mg-gb-foot" data-test="gb-foot">
        <span>Geser pakai jempol (atau panah keyboard)</span>
        <button type="button" data-test="gb-again" @click="restart">Ulang</button>
      </div>

      <div
        v-if="asking"
        class="mg-gb-ask"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="askId"
        data-test="gb-ask"
        @click.self="asking = false"
      >
        <div class="mg-gb-box">
          <b :id="askId">Mulai ulang?</b>
          <span>Papan sekarang dibuang.</span>
          <div class="mg-gb-row">
            <button ref="noBtn" type="button" class="mg-gb-no" data-test="gb-ask-no" @click="asking = false">Batal</button>
            <button type="button" class="mg-gb-yes" data-test="gb-ask-yes" @click="confirmRestart">Ulang</button>
          </div>
        </div>
      </div>
    </div>
  </MiniGameStage>
</template>

<style scoped>
.mg-gb { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 14px; box-sizing: border-box; touch-action: none; user-select: none; -webkit-user-select: none; }
.mg-gb-board { position: relative; flex-shrink: 0; border-radius: 22px; background: var(--soft); touch-action: none; }
.mg-gb-cell { position: absolute; border-radius: 14px; background: rgba(20, 20, 15, .05); }
:root.theme-dark .mg-gb-cell { background: rgba(255, 255, 255, .04); }
.mg-gb-tile {
  position: absolute; left: 0; top: 0; display: grid; place-items: center; border-radius: 14px; font-weight: 800; letter-spacing: -0.04em; font-variant-numeric: tabular-nums;
  transition: transform .11s ease-out; will-change: transform;
}
.mg-gb-still .mg-gb-tile { transition: none; }
.mg-gb-tile span { display: block; }
.mg-gb-new span { animation: mg-gb-grow .3s var(--spring) both; }
.mg-gb-merged span { animation: mg-gb-bump .25s var(--spring); }
@keyframes mg-gb-grow { from { transform: scale(0); } }
@keyframes mg-gb-bump { 50% { transform: scale(1.18); } }
.mg-gb-tile[data-v="2"] { background: #FFFFFF; color: #141410; }
.mg-gb-tile[data-v="4"] { background: #E4F7C4; color: #141410; }
.mg-gb-tile[data-v="8"] { background: #D7F48A; color: #141410; }
.mg-gb-tile[data-v="16"] { background: #C8F04A; color: #1C2400; }
.mg-gb-tile[data-v="32"] { background: #A9DC2C; color: #1C2400; }
.mg-gb-tile[data-v="64"] { background: #6CC43F; color: #FFFFFF; }
.mg-gb-tile[data-v="128"] { background: #2BA864; color: #FFFFFF; }
.mg-gb-tile[data-v="256"] { background: #1E7F4A; color: #FFFFFF; }
.mg-gb-tile[data-v="512"] { background: #141410; color: #C8F04A; }
.mg-gb-tile.mg-gb-top { background: #141410; color: #C8F04A; box-shadow: 0 0 0 2px #C8F04A, 0 0 24px rgba(200, 240, 74, .45); }
:root.theme-dark .mg-gb-tile[data-v="2"] { background: #2C2C29; color: #F2F2EE; }
:root.theme-dark .mg-gb-tile[data-v="4"] { background: #3A4A1A; color: #F2F2EE; }
:root.theme-dark .mg-gb-tile[data-v="8"] { background: #5B7420; color: #F2F2EE; }
:root.theme-dark .mg-gb-tile[data-v="512"], :root.theme-dark .mg-gb-tile.mg-gb-top { background: #000; }
.mg-gb-foot { display: flex; gap: 8px; align-items: center; font-size: 12.5px; font-weight: 600; color: var(--muted); }
.mg-gb-foot button { border: 0; background: var(--soft); color: var(--text); border-radius: 99px; height: 34px; padding: 0 14px; font-family: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }

.mg-gb-ask {
  position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; background: rgba(0, 0, 0, .55);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: mg-gb-fade .25s both;
}
@keyframes mg-gb-fade { from { opacity: 0; } }
.mg-gb-box { width: min(320px, calc(100% - 40px)); padding: 22px; border-radius: 28px; background: #171715; color: #F3F2EE; text-align: center; animation: mg-gb-rise .45s var(--spring) both; }
@keyframes mg-gb-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } }
.mg-gb-box b { display: block; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
.mg-gb-box span { display: block; font-size: 13.5px; font-weight: 600; color: #A3A39B; margin-top: 6px; }
.mg-gb-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
.mg-gb-row button { height: 50px; border: 0; border-radius: 99px; font-family: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
.mg-gb-no { background: rgba(255, 255, 255, .1); color: #F3F2EE; }
.mg-gb-yes { background: #C8F04A; color: #1C2400; }
@media (prefers-reduced-motion: reduce) {
  .mg-gb-tile { transition: none; }
  .mg-gb-new span, .mg-gb-merged span, .mg-gb-ask, .mg-gb-box { animation: none; }
}
</style>
