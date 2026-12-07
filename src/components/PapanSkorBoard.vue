<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { PhArrowClockwise, PhArrowCounterClockwise, PhArrowsLeftRight, PhMinus, PhX } from '@phosphor-icons/vue'
import {
  acceptTap, addPoint, displayName, isStarted, minusPoint, resetScores, swapSides, teamAt, undoPoint,
} from '../lib/scoreboard'
import { createWakeLock } from '../lib/wakeLock'
import { useMedia } from '../lib/media'

const props = defineProps({
  match: { type: Object, required: true },
})
const emit = defineEmits(['change', 'exit'])

const TOAST_MS = 1600
const reduced = useMedia('(prefers-reduced-motion: reduce)')
const wake = createWakeLock()

const halves = computed(() =>
  ['L', 'R'].map((side) => {
    const team = teamAt(props.match, side)
    return {
      side,
      team,
      name: displayName(props.match, team),
      score: props.match[team].score,
    }
  }),
)
const canUndo = computed(() => props.match.history.length > 0)

let lastAt = -Infinity
let fxId = 0
const fx = ref({ L: [], R: [] })
const pop = ref({ L: 0, R: 0 })

function dropFx(side, id) {
  fx.value[side] = fx.value[side].filter((f) => f.id !== id)
}

function onDown(side, e) {
  if (e.button !== undefined && e.button !== 0) return
  if (e.target?.closest?.('.ps-minus')) return
  const now = Date.now()
  if (!acceptTap(lastAt, now)) return
  lastAt = now
  wake.ensure()
  emit('change', addPoint(props.match, teamAt(props.match, side)))
  if (reduced.value) return
  const rect = e.currentTarget.getBoundingClientRect()
  const entry = { id: ++fxId, x: (e.clientX || 0) - rect.left, y: (e.clientY || 0) - rect.top }
  fx.value[side] = [...fx.value[side], entry]
  pop.value[side] += 1
  setTimeout(() => dropFx(side, entry.id), 900)
}

const toast = ref('')
const toastOn = ref(false)
let toastTimer = null
function say(text) {
  toast.value = text
  toastOn.value = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastOn.value = false }, TOAST_MS)
}

function minus(team) {
  if (props.match[team].score <= 0) return
  emit('change', minusPoint(props.match, team))
  say(`${displayName(props.match, team)} dikurangin 1`)
}

function undo() {
  const r = undoPoint(props.match)
  if (!r.team) return
  emit('change', r.match)
  say(`Poin ${displayName(props.match, r.team)} dibatalin`)
}

function swap() {
  emit('change', swapSides(props.match))
  say('Sisi ditukar')
}

const asking = ref(false)
const askSub = computed(() => `Skor ${props.match.a.score}–${props.match.b.score} bakal ilang.`)
function reset() {
  if (!isStarted(props.match)) {
    say('Masih 0–0')
    return
  }
  asking.value = true
}
function confirmReset() {
  asking.value = false
  emit('change', resetScores(props.match))
  say('Balik ke 0–0')
}

onMounted(() => { wake.start() })
onBeforeUnmount(() => {
  wake.stop()
  clearTimeout(toastTimer)
})
</script>

<template>
  <Teleport to="ion-app">
    <div class="ps-board" data-test="board">
      <div
        v-for="h in halves"
        :key="h.side"
        class="ps-half"
        :class="h.team === 'a' ? 'ps-a' : 'ps-b'"
        :data-side="h.side"
        :data-test="`half-${h.side}`"
        @pointerdown="onDown(h.side, $event)"
      >
        <button
          class="ps-minus"
          type="button"
          aria-label="Kurangin satu poin"
          :disabled="h.score <= 0"
          :data-test="`minus-${h.side}`"
          @click="minus(h.team)"
        ><PhMinus weight="bold" /></button>
        <div class="ps-nm" :data-test="`name-${h.side}`">{{ h.name }}</div>
        <div class="ps-num">
          <div
            :key="pop[h.side]"
            class="ps-sc"
            :class="{ 'ps-pop': pop[h.side] > 0 && !reduced }"
            :data-test="`score-${h.side}`"
          >{{ h.score }}</div>
        </div>
        <template v-for="f in fx[h.side]" :key="f.id">
          <span class="ps-ripple" :style="{ left: f.x + 'px', top: f.y + 'px' }" />
          <span class="ps-plus" :style="{ left: f.x + 'px', top: f.y + 'px' }">+1</span>
        </template>
      </div>
      <div class="ps-seam" />
      <div class="ps-ctrl">
        <button type="button" class="ps-undo" :disabled="!canUndo" data-test="undo" @click="undo"><PhArrowCounterClockwise weight="bold" />Batal</button>
        <button type="button" data-test="swap" @click="swap"><PhArrowsLeftRight />Tukar</button>
        <button type="button" data-test="reset" @click="reset"><PhArrowClockwise />Ulang</button>
        <button type="button" data-test="exit" @click="emit('exit')"><PhX />Keluar</button>
      </div>
      <div class="ps-toast" :class="{ 'ps-on': toastOn }" role="status" data-test="toast">{{ toast }}</div>
      <div v-if="asking" class="ps-ask" data-test="ask">
        <div class="ps-box">
          <b>Ulang dari 0–0?</b>
          <span>{{ askSub }}</span>
          <div class="ps-row">
            <button type="button" class="ps-no" data-test="ask-no" @click="asking = false">Nggak jadi</button>
            <button type="button" class="ps-yes" data-test="ask-yes" @click="confirmReset">Ulang</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.ps-board {
  --spring: cubic-bezier(.32, .72, 0, 1);
  --team-a: #141410; --team-a-ink: #F3F2EE; --team-b: #C8F04A; --team-b-ink: #141410;
  position: fixed; inset: 0; z-index: 20000; display: grid; grid-template-columns: 1fr 1fr; background: #000;
  touch-action: manipulation; user-select: none; -webkit-user-select: none;
  font-family: inherit; letter-spacing: -0.01em;
  animation: ps-boardIn .45s var(--spring) both;
}
:root.theme-dark .ps-board { --team-a: #1E1E1B; }
@keyframes ps-boardIn { from { opacity: 0; transform: scale(1.03); } }
@media (orientation: portrait) { .ps-board { grid-template-columns: none; grid-template-rows: 1fr 1fr; } }

.ps-half {
  position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; cursor: pointer;
  padding: calc(env(safe-area-inset-top) + 16px) 20px calc(env(safe-area-inset-bottom) + 86px);
}
.ps-half.ps-a { background: var(--team-a); color: var(--team-a-ink); }
.ps-half.ps-b { background: var(--team-b); color: var(--team-b-ink); }
@media (orientation: portrait) {
  .ps-half[data-side='L'] { padding-bottom: 14px; }
  .ps-half[data-side='R'] { padding-top: 16px; }
}
.ps-nm {
  max-width: 100%; padding: 0 52px; box-sizing: border-box; font-size: clamp(16px, 4.2vmin, 30px); font-weight: 800;
  letter-spacing: -0.02em; opacity: .8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ps-minus {
  position: absolute; top: calc(env(safe-area-inset-top) + 12px); width: 52px; height: 52px; border: 0; border-radius: 99px;
  display: grid; place-items: center; font-size: 24px; cursor: pointer; z-index: 2; padding: 0;
  transition: transform .25s var(--spring), opacity .25s;
}
.ps-half[data-side='L'] .ps-minus { left: max(14px, env(safe-area-inset-left)); }
.ps-half[data-side='R'] .ps-minus { right: max(14px, env(safe-area-inset-right)); }
@media (orientation: portrait) {
  .ps-half[data-side='L'] .ps-minus, .ps-half[data-side='R'] .ps-minus { left: auto; right: max(14px, env(safe-area-inset-right)); }
  .ps-half[data-side='R'] .ps-minus { top: 12px; }
}
.ps-a .ps-minus { background: rgba(255, 255, 255, .12); color: #F3F2EE; }
.ps-b .ps-minus { background: rgba(20, 20, 16, .1); color: #141410; }
.ps-minus:active { transform: scale(.88); }
.ps-minus:disabled { opacity: .25; cursor: default; }
.ps-num { flex: 1; min-height: 0; width: 100%; container-type: size; display: grid; place-items: center; }
.ps-sc {
  font-size: min(92cqh, 50cqw); font-weight: 800; letter-spacing: -0.06em; line-height: .78; font-variant-numeric: tabular-nums;
}
.ps-sc.ps-pop { animation: ps-pop .42s var(--spring); }
@keyframes ps-pop { 30% { transform: scale(1.1); } }
.ps-ripple {
  position: absolute; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 99px; pointer-events: none;
  animation: ps-ripple .6s ease-out forwards;
}
.ps-a .ps-ripple { background: rgba(255, 255, 255, .18); }
.ps-b .ps-ripple { background: rgba(20, 20, 16, .14); }
@keyframes ps-ripple { to { transform: scale(18); opacity: 0; } }
.ps-plus { position: absolute; pointer-events: none; font-size: 34px; font-weight: 800; animation: ps-plus .8s var(--spring) forwards; }
@keyframes ps-plus { from { opacity: 1; transform: translate(-50%, -50%); } to { opacity: 0; transform: translate(-50%, -150%); } }

.ps-ctrl {
  position: absolute; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 14px); transform: translateX(-50%);
  display: flex; gap: 2px; padding: 5px; border-radius: 99px; z-index: 3;
  background: rgba(20, 20, 16, .82); backdrop-filter: blur(18px) saturate(1.5); -webkit-backdrop-filter: blur(18px) saturate(1.5);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, .08), 0 18px 40px -14px rgba(0, 0, 0, .55);
}
.ps-ctrl button {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 62px; height: 54px;
  border: 0; border-radius: 99px; background: transparent; color: #F3F2EE; font-family: inherit; font-size: 10.5px; font-weight: 700;
  cursor: pointer; padding: 0; transition: transform .25s var(--spring), opacity .25s;
}
.ps-ctrl button svg { font-size: 21px; width: 21px; height: 21px; }
.ps-ctrl button:active { transform: scale(.9); background: rgba(255, 255, 255, .08); }
.ps-ctrl button:disabled { opacity: .3; cursor: default; }
.ps-ctrl .ps-undo:not(:disabled) svg { color: #C8F04A; }

.ps-toast {
  position: absolute; left: 50%; top: calc(env(safe-area-inset-top) + 64px); transform: translate(-50%, -10px); z-index: 4;
  padding: 10px 16px; border-radius: 99px; background: rgba(20, 20, 16, .9); color: #F3F2EE; font-size: 13.5px; font-weight: 700;
  white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity .25s, transform .35s var(--spring);
}
.ps-toast.ps-on { opacity: 1; transform: translate(-50%, 0); }
@media (orientation: portrait) { .ps-toast { top: auto; bottom: calc(env(safe-area-inset-bottom) + 84px); } }

.ps-ask {
  position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; background: rgba(0, 0, 0, .55);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: ps-fade .25s both;
}
@keyframes ps-fade { from { opacity: 0; } }
.ps-box {
  width: min(340px, calc(100vw - 40px)); padding: 22px; border-radius: 28px; background: #171715; color: #F3F2EE; text-align: center;
  animation: ps-rise .45s var(--spring) both;
}
@keyframes ps-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } }
.ps-box b { display: block; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
.ps-box span { display: block; font-size: 13.5px; font-weight: 600; color: #A3A39B; margin-top: 6px; }
.ps-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
.ps-row button { height: 50px; border: 0; border-radius: 99px; font-family: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
.ps-row .ps-no { background: rgba(255, 255, 255, .1); color: #F3F2EE; }
.ps-row .ps-yes { background: #C8F04A; color: #1C2400; }

.ps-seam { position: absolute; z-index: 2; background: rgba(255, 255, 255, .14); pointer-events: none; }
@media (orientation: landscape) { .ps-seam { left: 50%; top: 0; bottom: 0; width: 1px; } }
@media (orientation: portrait) { .ps-seam { top: 50%; left: 0; right: 0; height: 1px; } }

@media (prefers-reduced-motion: reduce) {
  .ps-sc.ps-pop, .ps-ripple, .ps-plus, .ps-board { animation: none; }
}
</style>
