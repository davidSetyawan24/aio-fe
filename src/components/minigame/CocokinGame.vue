<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import MiniGameStage from './MiniGameStage.vue'
import { GAMES, loadData, saveData, submitScore } from '@/lib/miniGame.js'
import { EMOJI, isPair, newDeck } from '@/lib/games/cocokin.js'

defineEmits(['exit'])

const game = GAMES.find((g) => g.key === 'cocokin')

const deck = ref(newDeck())
const open = ref([]) // id kartu yang lagi kebuka (belum cocok)
const matched = ref([]) // cocok: tetep kebuka & nggak bisa di-tap sejak detik cocok
const done = ref([]) // tanda visual cocok (nyala 200 ms abis cocok)
const nope = ref([])
const moves = ref(0)
const shown = ref(0) // detik yang ditampilin
const started = ref(false)
const finished = ref(false)
const paused = ref(false)
const result = ref(null)

const stats = computed(() => [
  { label: 'Langkah', value: moves.value },
  { label: 'Waktu', value: `${shown.value} dtk` },
])

let alive = true
let lock = false
let ms = 0 // waktu main yang udah kekumpul
let segStart = -1 // titik mulai segmen (performance.now, monoton); -1 = nggak jalan
let tick = 0
let timers = []
let pairs = 0

function later(fn, wait) {
  const id = setTimeout(() => {
    timers = timers.filter((x) => x !== id)
    if (alive) fn()
  }, wait)
  timers.push(id)
}

function clearTimers() {
  timers.forEach(clearTimeout)
  timers = []
  clearInterval(tick)
  tick = 0
}

function elapsed() {
  return ms + (segStart >= 0 ? performance.now() - segStart : 0)
}

function startSegment() {
  segStart = performance.now()
  clearInterval(tick)
  tick = setInterval(() => { shown.value = Math.floor(elapsed() / 1000) }, 250)
}

function stopSegment() {
  if (segStart >= 0) ms += performance.now() - segStart
  segStart = -1
  clearInterval(tick)
  tick = 0
}

function buzz(n) {
  try { navigator.vibrate?.(n) } catch { /* diem aja */ }
}

function restart() {
  clearTimers()
  deck.value = newDeck()
  open.value = []
  matched.value = []
  done.value = []
  nope.value = []
  moves.value = 0
  shown.value = 0
  started.value = false
  finished.value = false
  paused.value = false
  result.value = null
  lock = false
  ms = 0
  segStart = -1
  pairs = 0
}

function flip(card) {
  if (!alive) return
  // lanjut lewat keyboard (Enter/Spasi pas jeda): aktivasi pertama cuma ngelanjutin
  if (paused.value) {
    onResume()
    return
  }
  if (lock || finished.value) return
  if (open.value.includes(card.id) || matched.value.includes(card.id)) return
  if (!started.value) {
    started.value = true
    startSegment()
  }
  open.value = [...open.value, card.id]
  if (open.value.length < 2) return
  moves.value += 1
  const [a, b] = open.value.map((id) => deck.value[id])
  if (isPair(a, b)) {
    open.value = []
    matched.value = [...matched.value, a.id, b.id]
    later(() => {
      done.value = [...done.value, a.id, b.id]
      buzz(12)
    }, 200)
    pairs += 1
    if (pairs === EMOJI.length) win()
  } else {
    lock = true
    later(() => { nope.value = [a.id, b.id] }, 380)
    later(() => {
      open.value = []
      nope.value = []
      lock = false
    }, 850)
  }
}

// rekor disimpen pas pasangan terakhir kebuka; cuma kartu hasil yang ditunda
function win() {
  finished.value = true
  paused.value = false
  stopSegment()
  const secs = Math.max(1, Math.round(ms / 1000))
  shown.value = secs
  const sub = submitScore(loadData(), 'cocokin', secs)
  if (sub.isRecord) saveData(sub.data)
  const res = {
    emoji: '🎉',
    title: 'Beres semua!',
    value: `${secs} dtk`,
    sub: `${moves.value} langkah`,
    isRecord: sub.isRecord,
    recordText: !sub.isRecord && sub.best ? `Rekor ${sub.best} dtk` : '',
  }
  later(() => { result.value = res }, 700)
}

// jeda cuma kalau udah mulai dan belum beres
function onBackground() {
  if (!started.value || finished.value || paused.value) return
  paused.value = true
  stopSegment()
}

function onResume() {
  if (!paused.value) return
  paused.value = false
  startSegment()
}

onBeforeUnmount(() => {
  alive = false
  clearTimers()
})

const label = (c) => (open.value.includes(c.id) || matched.value.includes(c.id) ? c.e : 'Kartu ketutup')
</script>

<template>
  <MiniGameStage
    :game="game"
    :stats="stats"
    :result="result"
    :paused="paused"
    @exit="$emit('exit')"
    @again="restart"
    @resume="onResume"
    @background="onBackground"
  >
    <div class="mg-cc" data-test="cc-root">
      <div class="mg-cc-grid" data-test="cc-grid">
        <button
          v-for="c in deck"
          :key="c.id"
          type="button"
          class="mg-cc-card"
          :class="{ open: open.includes(c.id) || matched.includes(c.id), done: done.includes(c.id), nope: nope.includes(c.id) }"
          :aria-label="label(c)"
          :data-test="`cc-card-${c.id}`"
          @click="flip(c)"
        >
          <span class="mg-cc-in">
            <span class="mg-cc-b"><em>aio<span>.</span></em></span>
            <span class="mg-cc-f">{{ c.e }}</span>
          </span>
        </button>
      </div>
    </div>
  </MiniGameStage>
</template>

<style scoped>
.mg-cc { position: absolute; inset: 0; display: grid; place-items: center; padding: 14px; }
.mg-cc-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; width: min(100%, 520px, calc(100cqh - 28px)); }
.mg-cc-card { position: relative; display: block; aspect-ratio: 1; border: 0; padding: 0; background: transparent; perspective: 600px; cursor: pointer; font-family: inherit; }
.mg-cc-in { position: absolute; inset: 0; transition: transform .38s var(--spring); transform-style: preserve-3d; }
.mg-cc-card.open .mg-cc-in, .mg-cc-card.done .mg-cc-in { transform: rotateY(180deg); }
.mg-cc-f, .mg-cc-b { position: absolute; inset: 0; border-radius: 18px; display: grid; place-items: center; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.mg-cc-b { background: var(--ink); color: var(--lime); font-size: 22px; font-weight: 800; letter-spacing: -0.06em; white-space: nowrap; }
.mg-cc-b em { font-style: normal; white-space: nowrap; }
.mg-cc-b em span { color: var(--on-ink); }
:root.theme-dark .mg-cc-b { background: #141410; box-shadow: 0 0 0 1px var(--hair); }
:root.theme-dark .mg-cc-b em span { color: #FFFFFF; }
.mg-cc-f { background: var(--soft); transform: rotateY(180deg); font-size: clamp(26px, 9cqmin, 46px); }
.mg-cc-card.done .mg-cc-f { background: rgba(200, 240, 74, .35); box-shadow: inset 0 0 0 2px var(--lime); }
.mg-cc-card.nope .mg-cc-in { animation: mg-cc-nope .4s; }
@keyframes mg-cc-nope { 25% { transform: rotateY(180deg) translateX(-5px); } 75% { transform: rotateY(180deg) translateX(5px); } }
@media (prefers-reduced-motion: reduce) { .mg-cc-in { transition: none; } .mg-cc-card.nope .mg-cc-in { animation: none; } }
</style>
