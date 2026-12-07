<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import MiniGameStage from './MiniGameStage.vue'
import { GAMES, addPecahin, loadData, saveData } from '@/lib/miniGame.js'
import { gridFor, tintAt, waveDelay } from '@/lib/games/pecahin.js'

defineEmits(['exit'])

const game = GAMES.find((g) => g.key === 'pecahin')

const root = ref(null)
const grid = ref({ cols: 0, rows: 0, size: 0 })
// gen dipakai di key: ganti gen = elemen dibuat ulang = animasi grow mulai dari awal
const bubs = ref([])
const count = ref(0)
let data = loadData()
const total = ref(data.pecahinTotal)

const stats = computed(() => [
  { label: 'Pecah', value: count.value },
  { label: 'Total', value: total.value.toLocaleString('id-ID') },
])

let alive = true
let left = 0
let refillTimer = 0
let ro = null
let seq = 0 // naik terus: tiap generasi gelembung (build/refill) dapet key baru
const held = new Set()

function buzz(n) {
  try { navigator.vibrate?.(n) } catch { /* diem aja */ }
}

function build(g) {
  clearTimeout(refillTimer)
  refillTimer = 0
  grid.value = g
  const n = g.cols * g.rows
  const gen = ++seq
  bubs.value = Array.from({ length: n }, (_, i) => ({
    i,
    popped: false,
    gen,
    delay: ((i % g.cols) + Math.floor(i / g.cols)) * 25,
  }))
  left = n
}

function measure() {
  if (!alive || !root.value) return
  const r = root.value.getBoundingClientRect()
  if (!r.width || !r.height) return
  const g = gridFor(r.width, r.height)
  const cur = grid.value
  if (g.cols === cur.cols && g.rows === cur.rows && g.size === cur.size) return
  build(g)
}

function refill(from) {
  refillTimer = 0
  if (!alive) return
  const cols = grid.value.cols
  const gen = ++seq
  bubs.value = bubs.value.map((b) => ({ ...b, popped: false, gen, delay: waveDelay(b.i, from, cols) }))
  left = bubs.value.length
}

function pop(i) {
  const b = bubs.value[i]
  if (!b || b.popped) return
  b.popped = true
  buzz(6)
  count.value += 1
  data = addPecahin(data)
  saveData(data)
  total.value = data.pecahinTotal
  left -= 1
  if (left === 0) {
    refillTimer = setTimeout(() => refill(i), 450)
  }
}

function hit(e) {
  const t = document.elementFromPoint(e.clientX, e.clientY)
  if (!t || !t.classList?.contains('mg-pc-bub')) return
  const i = Number(t.dataset.i)
  if (Number.isInteger(i)) pop(i)
}

function onDown(e) {
  e.preventDefault()
  if (e.pointerType === 'mouse' && e.button !== 0) return // klik kanan/tengah nggak ngitung
  held.add(e.pointerId)
  // event move/up tetep nyampe ke root walau elemen gelembung diganti (tumbuh lagi / bangun ulang)
  try { root.value?.setPointerCapture?.(e.pointerId) } catch { /* diem aja */ }
  hit(e)
}

function onMove(e) {
  // jari: move cuma muncul pas nempel. mouse/pen: harus lagi ditahan (buttons) — hover nggak mecahin
  if (e.pointerType === 'touch' || (held.has(e.pointerId) && e.buttons !== 0)) hit(e)
}

function onUp(e) {
  held.delete(e.pointerId)
}

onMounted(async () => {
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  await nextTick()
  if (!alive || !root.value) return
  ro = new ResizeObserver(measure)
  ro.observe(root.value)
  measure()
})

onBeforeUnmount(() => {
  alive = false
  clearTimeout(refillTimer)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onUp)
  ro?.disconnect()
})
</script>

<template>
  <MiniGameStage :game="game" :stats="stats" :result="null" :paused="false" @exit="$emit('exit')">
    <div
      ref="root"
      class="mg-pc"
      data-test="pc-root"
      role="group"
      aria-label="Gelembung — tap atau usap buat mecahin"
      :style="{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.size}px)` }"
      @pointerdown="onDown"
      @pointermove="onMove"
    >
      <div
        v-for="b in bubs"
        :key="`${b.i}-${b.gen}`"
        class="mg-pc-bub"
        :class="{ 'mg-pc-pop': b.popped, 'mg-pc-grow': !b.popped }"
        :data-i="b.i"
        :data-test="`pc-bub-${b.i}`"
        :style="{ width: `${grid.size}px`, height: `${grid.size}px`, background: tintAt(b.i, grid.cols), animationDelay: `${b.delay}ms` }"
        aria-hidden="true"
      />
    </div>
  </MiniGameStage>
</template>

<style scoped>
.mg-pc { position: absolute; inset: 0; display: grid; gap: 10px; align-content: center; justify-content: center; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.mg-pc-bub { border-radius: 50%; position: relative; transition: transform .35s var(--spring), opacity .2s; box-shadow: inset -4px -6px 10px rgba(20, 20, 15, .08), inset 0 0 0 1px rgba(20, 20, 15, .05), 0 6px 12px -8px rgba(20, 20, 15, .35); }
.mg-pc-bub::after { content: ''; position: absolute; left: 20%; top: 14%; width: 30%; height: 22%; border-radius: 50%; background: rgba(255, 255, 255, .75); filter: blur(1px); }
:root.theme-dark .mg-pc-bub:not(.mg-pc-pop) { opacity: .92; }
.mg-pc-bub.mg-pc-pop { transform: scale(.2); opacity: 0; }
.mg-pc-bub.mg-pc-pop::before { content: ''; position: absolute; inset: -20%; border-radius: 50%; border: 3px solid var(--lime); animation: mg-pc-ring .35s ease-out forwards; }
.mg-pc-bub.mg-pc-grow { animation: mg-pc-grow .45s var(--spring) both; }
@keyframes mg-pc-ring { from { transform: scale(.5); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
@keyframes mg-pc-grow { from { transform: scale(0); } }
@media (prefers-reduced-motion: reduce) {
  .mg-pc-bub.mg-pc-grow { animation: none; }
  .mg-pc-bub.mg-pc-pop::before { animation: none; opacity: 0; }
  .mg-pc-bub { transition: opacity .2s; }
  .mg-pc-bub.mg-pc-pop { transform: none; }
}
</style>
