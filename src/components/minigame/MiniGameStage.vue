<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  game: { type: Object, required: true },
  stats: { type: Array, default: () => [] },
  result: { type: Object, default: null },
  paused: { type: Boolean, default: false },
  // true = game yang nanganin Esc sendiri (mis. nutup dialog), Stage jangan keluar
  escBlocked: { type: Boolean, default: false },
})
const emit = defineEmits(['exit', 'again', 'resume', 'background', 'foreground'])

const arena = ref(null)
const againBtn = ref(null)
const uid = Math.random().toString(36).slice(2, 8)
const titleId = `mg-over-title-${uid}`

// kartu hasil: 400 ms pertama tombolnya dikunci (biar tap/Spasi yang lagi spam nggak kena "Main lagi"), abis itu fokus ke "Main lagi"
const locked = ref(false)
let lockTimer = 0
watch(() => props.result, (r) => {
  clearTimeout(lockTimer)
  lockTimer = 0
  locked.value = false
  if (!r) return
  locked.value = true
  lockTimer = setTimeout(async () => {
    lockTimer = 0
    locked.value = false
    await nextTick()
    againBtn.value?.focus({ preventScroll: true })
  }, 400)
})
function onAgain() {
  if (!locked.value) emit('again')
}
function onMenu() {
  if (!locked.value) emit('exit')
}

function onKey(e) {
  if (e.key === 'Escape' && !e.repeat && !props.escBlocked) emit('exit')
}
function onVisibility() {
  emit(document.hidden ? 'background' : 'foreground')
}
// jeda: pointerdown ditelan, lanjut baru pas click biar lapisan tetep ada sepanjang gesture (nggak bocor ke game)
function onPauseDown(e) {
  e.stopPropagation()
  e.preventDefault()
}
function onResume(e) {
  e.stopPropagation()
  emit('resume')
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  clearTimeout(lockTimer)
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <Teleport to="ion-app">
    <div class="mg-stage" data-test="mg-stage">
      <div class="mg-head">
        <button type="button" class="mg-back" aria-label="Balik ke Mini game" data-test="mg-exit" @click="emit('exit')">‹ Mini game</button>
        <div class="mg-name" data-test="mg-title">{{ game.emoji }} {{ game.name }}</div>
        <div class="mg-stats">
          <div
            v-for="(s, i) in stats.slice(0, 2)"
            :key="i"
            class="mg-stat"
            :class="{ 'mg-hot': s.hot }"
            :data-test="`mg-stat-${i}`"
          ><small>{{ s.label }}</small><b>{{ s.value }}</b></div>
        </div>
      </div>
      <div ref="arena" class="mg-arena" data-test="mg-arena"><slot /></div>

      <div v-if="paused" class="mg-pause" data-test="mg-pause" @pointerdown="onPauseDown" @click="onResume">
        <div class="mg-pause-box"><b>Lagi jeda</b><span>Tap buat lanjut</span></div>
      </div>

      <div v-if="result" class="mg-over" role="dialog" aria-modal="true" :aria-labelledby="titleId" data-test="mg-result">
        <div class="mg-shell"><div class="mg-core">
          <div class="mg-bigem">{{ result.emoji }}</div>
          <h2 :id="titleId">{{ result.title }}</h2>
          <div class="mg-num">{{ result.value }}</div>
          <div class="mg-sub">{{ result.sub }}</div>
          <span v-if="result.isRecord || result.recordText" class="mg-chip" data-test="mg-record">{{ result.isRecord ? 'Rekor baru 🎉' : result.recordText }}</span>
          <div class="mg-btns" :class="{ 'mg-locked': locked }">
            <button ref="againBtn" type="button" class="mg-pill" data-test="mg-again" @click="onAgain">Main lagi <span class="mg-ic">↻</span></button>
            <button type="button" class="mg-pill mg-ghost" data-test="mg-menu" @click="onMenu">Balik ke Mini game</button>
          </div>
        </div></div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.mg-stage {
  --spring: cubic-bezier(.32, .72, 0, 1);
  position: fixed; inset: 0; z-index: 20000; display: flex; flex-direction: column; background: var(--app-bg);
  padding: calc(env(safe-area-inset-top) + 8px) max(14px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 12px) max(14px, env(safe-area-inset-left));
  font-family: inherit; color: var(--text); -webkit-tap-highlight-color: transparent;
  touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  animation: mg-in .35s var(--spring) both;
}
@keyframes mg-in { from { opacity: 0; } }
.mg-head { position: relative; z-index: 60; display: flex; align-items: center; gap: 10px; padding: 0 2px 10px; width: 100%; max-width: 760px; margin: 0 auto; box-sizing: border-box; }
.mg-back {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; padding: 6px 0;
  font-family: inherit; font-size: 14px; font-weight: 700; color: var(--muted); cursor: pointer;
}
.mg-name { flex: 1; min-width: 0; font-size: 17px; font-weight: 800; letter-spacing: -0.02em; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mg-stats { display: flex; gap: 6px; flex-shrink: 0; }
.mg-stat { min-width: 58px; padding: 5px 10px 6px; border-radius: 14px; background: var(--card); box-shadow: 0 0 0 1px var(--hair); text-align: center; }
.mg-stat small { display: block; font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; color: var(--muted); }
.mg-stat b { display: block; font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.15; }
.mg-stat.mg-hot { background: var(--ink); }
.mg-stat.mg-hot b { color: var(--lime); }
:root.theme-dark .mg-stat.mg-hot { background: #141410; box-shadow: 0 0 0 1px var(--hair); }
.mg-arena {
  position: relative; flex: 1; min-height: 0; width: 100%; max-width: 760px; margin: 0 auto; box-sizing: border-box;
  border-radius: 26px; background: var(--card); box-shadow: 0 0 0 1px var(--hair), var(--lift); overflow: hidden;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; container-type: size;
}

/* jeda: nutup arena, tombol keluar di header tetep di atasnya (z-index header 60 > 50) */
.mg-pause {
  position: absolute; inset: 0; z-index: 50; display: grid; place-items: center; touch-action: none;
  background: rgba(11, 11, 10, .5); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: mg-fade .25s both;
}
.mg-pause-box { text-align: center; color: #F3F2EE; padding-top: 60px; }
.mg-pause-box b { display: block; font-size: 24px; font-weight: 800; letter-spacing: -0.03em; }
.mg-pause-box span { display: block; margin-top: 4px; font-size: 13.5px; font-weight: 600; color: #A3A39B; }

.mg-over {
  position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; padding: 24px;
  background: rgba(11, 11, 10, .42); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: mg-fade .25s both;
}
@keyframes mg-fade { from { opacity: 0; } }
@keyframes mg-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } }
.mg-shell { width: min(360px, 100%); background: var(--shell); border-radius: 30px; padding: 5px; box-shadow: 0 0 0 1px var(--hair); animation: mg-rise .45s var(--spring) both; }
.mg-core { background: var(--card); border-radius: 25px; box-shadow: var(--inner-hi), var(--lift); padding: 22px 20px 18px; text-align: center; }
.mg-bigem { font-size: 40px; }
.mg-core h2 { margin: 6px 0 2px; font-size: 24px; font-weight: 800; letter-spacing: -0.03em; }
.mg-num { font-size: 56px; font-weight: 800; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; line-height: 1.05; margin: 8px 0 2px; }
.mg-sub { font-size: 13px; font-weight: 600; color: var(--muted); }
.mg-chip { display: inline-flex; align-items: center; height: 24px; margin-top: 10px; padding: 0 9px; border-radius: 99px; background: rgba(200, 240, 74, .28); color: var(--text); font-size: 11.5px; font-weight: 700; }
:root.theme-dark .mg-chip { background: rgba(200, 240, 74, .16); color: var(--lime); }
.mg-btns { display: grid; gap: 8px; margin-top: 18px; }
.mg-btns.mg-locked { pointer-events: none; }
.mg-pill {
  display: flex; align-items: center; justify-content: space-between; height: 52px; padding: 0 6px 0 20px; border: 0; border-radius: 99px;
  background: var(--ink); color: var(--on-ink); font-family: inherit; font-size: 15px; font-weight: 800; cursor: pointer; transition: transform .2s var(--spring);
}
.mg-pill:active { transform: scale(.97); }
.mg-ic { width: 40px; height: 40px; border-radius: 99px; background: var(--lime); color: var(--lime-ink); display: grid; place-items: center; font-size: 17px; }
.mg-pill.mg-ghost { justify-content: center; background: var(--soft); color: var(--text); padding: 0 20px; }
@media (hover: hover) {
  .mg-back:hover { color: var(--text); }
  .mg-pill:hover { transform: translateY(-1px); }
}
@media (prefers-reduced-motion: reduce) {
  .mg-stage, .mg-pause, .mg-over, .mg-shell { animation: none; }
  .mg-pill { transition: none; }
}
</style>
