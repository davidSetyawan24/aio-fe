<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MIN_OPTIONS, labelFit, segmentTint, wedgePath } from '../lib/wheel'

const props = defineProps({
  options: { type: Array, default: () => [] },
  rotation: { type: Number, default: 0 },
  winnerId: { type: Number, default: null },
  spinning: { type: Boolean, default: false },
  kick: { type: Number, default: 0 },
  celebrate: { type: Number, default: 0 },
  reduced: { type: Boolean, default: false },
})
const emit = defineEmits(['spin'])

const CX = 200
const CY = 200
const R = 186
const GHOST = [0, 1, 2, 3, 4, 5]
const COLORS = ['#C8F04A', '#141410', '#FFE9D6', '#DCEBFF', '#FFE0E6']

const n = computed(() => props.options.length)
const canSpin = computed(() => n.value >= MIN_OPTIONS && !props.spinning)
const dim = computed(() => props.winnerId != null && !props.spinning && props.options.some((o) => o.id === props.winnerId))
const transform = computed(() => `rotate(${props.rotation % 360} ${CX} ${CY})`)

const dots = Array.from({ length: 24 }, (_, i) => {
  const t = (i * 15 * Math.PI) / 180
  return { x: +(CX + (R + 5) * Math.sin(t)).toFixed(3), y: +(CY - (R + 5) * Math.cos(t)).toFixed(3), lime: i % 2 === 1 }
})

const labels = computed(() => {
  const a = 360 / n.value
  return props.options.map((o, i) => ({
    id: o.id,
    deg: n.value === 1 ? 0 : (i + 0.5) * a,
    win: o.id === props.winnerId || n.value === 1,
    ...labelFit(o.text, n.value),
  }))
})

function tap() {
  if (canSpin.value) emit('spin')
}

const pieces = ref([])
let timer = null
watch(() => props.celebrate, (v, old) => {
  if (!v || v === old || props.reduced) return
  pieces.value = Array.from({ length: 26 }, (_, i) => {
    const ang = Math.random() * Math.PI * 2
    const d = 120 + Math.random() * 120
    return { bg: COLORS[i % COLORS.length], x: Math.cos(ang) * d, y: Math.sin(ang) * d - 40, r: Math.random() * 540 }
  })
  clearTimeout(timer)
  timer = setTimeout(() => { pieces.value = [] }, 1100)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="pr-wrap">
    <svg class="pr-pointer" :class="{ kick: kick > 0 && !reduced }" :key="kick" data-test="pointer" viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">
      <path d="M17 40 L3 8 A15 15 0 1 1 31 8 Z" fill="#141410" />
      <circle cx="17" cy="13" r="5" fill="#C8F04A" />
    </svg>
    <div class="pr-burst" data-test="burst" aria-hidden="true">
      <i v-for="(p, i) in pieces" :key="i" :style="{ background: p.bg, '--x': p.x + 'px', '--y': p.y + 'px', '--r': p.r + 'deg' }" />
    </div>
    <svg class="pr-wheel" viewBox="0 0 400 400" role="img" aria-label="Roda pilihan">
      <circle class="pr-rim" :cx="CX" :cy="CY" :r="R + 10" />
      <circle v-for="(d, i) in dots" :key="i" :cx="d.x" :cy="d.y" r="2.2" :fill="d.lime ? '#C8F04A' : 'rgba(255,255,255,.55)'" />
      <circle class="pr-base" :cx="CX" :cy="CY" :r="R" />
      <g data-test="disc" class="pr-disc" :class="{ dim }" :transform="transform">
        <template v-if="n === 0">
          <path v-for="i in GHOST" :key="i" data-test="seg" class="pr-seg pr-ghost" :d="wedgePath(i, 6)" />
        </template>
        <template v-else-if="n === 1">
          <circle data-test="seg" class="pr-seg win" :cx="CX" :cy="CY" :r="R" />
        </template>
        <template v-else>
          <path v-for="(o, i) in options" :key="o.id" data-test="seg" class="pr-seg" :class="{ win: o.id === winnerId }"
            :d="wedgePath(i, n)" :style="o.id === winnerId ? null : { fill: segmentTint(i, n) }" />
        </template>
        <text v-for="l in labels" :key="l.id" data-test="label" class="pr-label" :class="{ win: l.win }"
          :transform="`rotate(${l.deg - 90} ${CX} ${CY})`" :x="CX + R - 16" :y="CY" text-anchor="end"
          dominant-baseline="central" :font-size="l.size" font-weight="800" fill="#141410" letter-spacing="-.3">{{ l.text }}</text>
      </g>
      <circle v-if="n === 0" class="pr-hub-ghost" :cx="CX" :cy="CY" r="40" />
      <g v-else data-test="hub" class="pr-hub" :class="{ off: !canSpin }" @click="tap">
        <circle :cx="CX" :cy="CY" r="42" fill="#141410" />
        <circle :cx="CX" :cy="CY" r="42" fill="none" stroke="#C8F04A" stroke-width="3" stroke-dasharray="4 6" />
        <text :x="CX" :y="CY + 6" text-anchor="middle" font-size="17" font-weight="800" fill="#C8F04A" letter-spacing="-.5">Puter</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.pr-wrap { --pr-rim: #141410; position: relative; width: 100%; aspect-ratio: 1; }
:root.theme-dark .pr-wrap { --pr-rim: #2A2A27; }
.pr-wheel { width: 100%; height: 100%; display: block; overflow: visible; }
.pr-rim { fill: var(--pr-rim); }
.pr-base { fill: var(--card); }
.pr-seg { stroke: var(--pr-rim); stroke-width: 1.5; transition: opacity .5s var(--spring), fill .5s var(--spring); }
.pr-ghost { fill: var(--soft); opacity: .7; }
.pr-seg.win { fill: var(--lime) !important; }
.pr-disc.dim .pr-seg:not(.win) { opacity: .28; }
.pr-disc.dim .pr-label:not(.win) { opacity: .35; }
.pr-label { transition: opacity .5s var(--spring); }
.pr-hub-ghost { fill: var(--card); stroke: var(--hair); }
.pr-hub { cursor: pointer; }
.pr-hub.off { cursor: default; }
.pr-pointer { position: absolute; left: 50%; top: -6px; width: 34px; height: 42px; margin-left: -17px; transform-origin: 50% 10px; z-index: 2; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, .25)); }
:root.theme-dark .pr-pointer path { stroke: rgba(255, 255, 255, .6); stroke-width: 1.5; }
.pr-pointer.kick { animation: pr-kick .16s ease-out; }
@keyframes pr-kick { 40% { transform: rotate(-22deg); } }
.pr-burst { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.pr-burst i { position: absolute; left: 50%; top: 50%; width: 9px; height: 9px; border-radius: 3px; animation: pr-fly 1s var(--spring) forwards; }
@keyframes pr-fly { to { transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; } }
</style>
