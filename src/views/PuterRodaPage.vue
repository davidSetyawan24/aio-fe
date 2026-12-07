<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page pr-page" :class="{ wide }">
        <PageHeader eyebrow="Puter roda" back-to="/tabs/menu">Bingung milih?<br /><span>Biar roda yang mutusin.</span></PageHeader>

        <div class="pr-grid">
          <section :class="{ locked: spinning }">
            <div class="pr-label">Pilihan <small data-test="count">{{ countText }}</small></div>
            <div class="shell rise" style="--i: 2">
              <div class="core">
                <div class="pr-add">
                  <input ref="inputEl" v-model="draft" data-test="input" aria-label="Tambah pilihan" type="text" enterkeyhint="done" maxlength="40" autocomplete="off" placeholder="Ketik pilihan, terus Enter" @keydown.enter="onEnter" @paste="onPaste" />
                  <button data-test="add" aria-label="Tambah" :disabled="items.length >= MAX_OPTIONS" @click="submit"><PhPlus :size="18" weight="bold" /></button>
                </div>
                <p class="pr-hint" :class="{ bad: hint.bad }" data-test="hint">{{ hint.text }}</p>

                <div v-if="items.length" class="pr-chips">
                  <template v-for="it in items" :key="it.id">
                    <span v-if="it.out" class="pr-chip out" data-test="chip" title="Balikin ke roda" role="button" @click="restoreOne(it)"><span>{{ it.text }}</span><PhArrowCounterClockwise :size="14" weight="bold" /></span>
                    <span v-else class="pr-chip" data-test="chip" :style="{ background: tintOf(it) }"><span>{{ it.text }}</span><button data-test="del" aria-label="Hapus" @click="remove(it)"><PhX :size="14" weight="bold" /></button></span>
                  </template>
                </div>

                <div v-if="items.length" class="pr-foot">
                  <button v-if="outCount" class="pr-link" data-test="restore" @click="restoreAll"><PhArrowCounterClockwise :size="14" weight="bold" />Balikin semua</button>
                  <span v-else>Tap ✕ buat hapus</span>
                  <button class="pr-link red" data-test="clear" @click="clearAll">Hapus semua</button>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div class="pr-label">Roda</div>
            <div class="pr-stage">
              <div class="pr-wheel-col">
                <div class="pr-wheel-wrap rise" style="--i: 3">
                  <PuterRodaWheel :options="active" :rotation="rotation" :winner-id="winnerId" :spinning="spinning" :kick="kick" :celebrate="celebrate" :reduced="reduced" @spin="spin" />
                </div>
                <div v-if="showEmpty" class="pr-empty" data-test="empty">{{ items.length ? 'Tambah 1 lagi' : 'Isi pilihannya dulu' }}<span>Minimal 2 pilihan biar rodanya bisa diputer.</span></div>
                <div v-else-if="!winner" class="pr-go">
                  <button class="pr-pill" data-test="spin" :disabled="spinning" @click="spin">{{ spinning ? 'Lagi muter…' : 'Puter' }}<span class="ic"><PhArrowsClockwise :size="19" weight="bold" /></span></button>
                </div>
              </div>

              <div v-if="winner && !showEmpty" ref="resultEl" class="pr-result" data-test="result">
                <template v-if="lastOnly">
                  <div class="k">Tinggal satu nih</div>
                  <div class="name" data-test="winner">{{ winner.text }}</div>
                  <div class="sub">Yang lain udah lo buang semua.</div>
                  <div class="acts"><button class="pr-pill sm" data-test="restore" @click="restoreAll">Balikin semua<span class="ic"><PhArrowCounterClockwise :size="16" weight="bold" /></span></button></div>
                </template>
                <template v-else>
                  <div class="k">Roda bilang 🎉</div>
                  <div class="name" data-test="winner">{{ winner.text }}</div>
                  <div class="sub">Dari {{ active.length }} pilihan</div>
                  <div class="acts">
                    <button class="pr-pill sm ghost" data-test="again" @click="spin">Puter lagi<span class="ic"><PhArrowsClockwise :size="16" weight="bold" /></span></button>
                    <button class="pr-pill sm" data-test="drop" @click="dropWinner">Buang &amp; puter lagi<span class="ic"><PhX :size="16" weight="bold" /></span></button>
                  </div>
                  <button v-if="outCount" class="pr-link" data-test="restore" @click="restoreAll"><PhArrowCounterClockwise :size="14" weight="bold" />Balikin semua ({{ outCount }} dibuang)</button>
                </template>
              </div>
            </div>
          </section>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { IonContent, IonPage, onIonViewWillLeave } from '@ionic/vue'
import { PhArrowCounterClockwise, PhArrowsClockwise, PhPlus, PhX } from '@phosphor-icons/vue'
import PageHeader from '@/components/PageHeader.vue'
import PuterRodaWheel from '@/components/PuterRodaWheel.vue'
import { useMedia } from '@/lib/media.js'
import { HINT_DEFAULT, MAX_OPTIONS, MIN_OPTIONS, addHint, addOptions, randomIndex, randomJitter, segmentAt, segmentTint, splitPasted, stopRotation } from '@/lib/wheel.js'
import { SPIN_MS, SPIN_MS_REDUCED, runSpin } from '@/lib/wheelSpin.js'

const wide = useMedia('(min-width: 1100px)')
const reduced = useMedia('(prefers-reduced-motion: reduce)')

const items = ref([])
const draft = ref('')
const hint = ref({ text: HINT_DEFAULT, bad: false })
const rotation = ref(0)
const spinning = ref(false)
const winnerId = ref(null)
const lastOnly = ref(false)
const kick = ref(0)
const celebrate = ref(0)
const inputEl = ref(null)
const resultEl = ref(null)

const active = computed(() => items.value.filter((i) => !i.out))
const outCount = computed(() => items.value.length - active.value.length)
const winner = computed(() => items.value.find((i) => i.id === winnerId.value) ?? null)
const showEmpty = computed(() => active.value.length < MIN_OPTIONS && !lastOnly.value)
const countText = computed(() => (items.value.length ? `${active.value.length} di roda${outCount.value ? ` · ${outCount.value} dibuang` : ''}` : ''))
const tintOf = (it) => segmentTint(active.value.indexOf(it), active.value.length)

function clearResult() {
  winnerId.value = null
  lastOnly.value = false
}

function addMany(texts) {
  const r = addOptions(items.value, texts)
  items.value = r.items
  hint.value = addHint(r, r.items.length)
  clearResult()
}

function submit() {
  const el = inputEl.value
  const value = el ? el.value : draft.value
  if (spinning.value) return
  if (value.trim()) addMany([value])
  draft.value = ''
  if (el) {
    el.value = ''
    el.focus()
  }
}
function onEnter(e) {
  if (e.isComposing || e.keyCode === 229) return
  e.preventDefault()
  submit()
}
function onPaste(e) {
  if (spinning.value) { e.preventDefault(); return }
  const text = e.clipboardData?.getData('text') ?? ''
  if (!/\n/.test(text)) return
  e.preventDefault()
  addMany(splitPasted(text))
}

function remove(it) {
  if (spinning.value) return
  items.value = items.value.filter((i) => i.id !== it.id)
  hint.value = { text: '', bad: false }
  clearResult()
}
function restoreOne(it) {
  if (spinning.value) return
  it.out = false
  clearResult()
}
function restoreAll() {
  if (spinning.value) return
  items.value.forEach((i) => { i.out = false })
  clearResult()
}
function clearAll() {
  if (spinning.value) return
  items.value = []
  hint.value = { text: HINT_DEFAULT, bad: false }
  clearResult()
}

let handle = null
function spin() {
  const list = active.value
  const n = list.length
  if (spinning.value || n < MIN_OPTIONS) return
  spinning.value = true
  clearResult()
  const index = randomIndex(n)
  const picked = list[index]
  const to = stopRotation(rotation.value, n, index, randomJitter(), reduced.value ? 1 : 6)
  let lastSeg = segmentAt(rotation.value, n)
  const mine = runSpin({
    from: rotation.value,
    to,
    duration: reduced.value ? SPIN_MS_REDUCED : SPIN_MS,
    onFrame(r) {
      rotation.value = r
      const seg = segmentAt(r, n)
      if (seg !== lastSeg) { lastSeg = seg; kick.value++ }
    },
  })
  handle = mine
  mine.done.then(() => {
    if (handle !== mine) return
    handle = null
    spinning.value = false
    winnerId.value = picked.id
    celebrate.value++
    nextTick(() => {
      const el = resultEl.value
      if (!el) return
      const bar = document.querySelector('ion-tab-bar')?.getBoundingClientRect()
      const limit = bar && bar.height > 0 ? bar.top - 12 : window.innerHeight - 16
      if (el.getBoundingClientRect().bottom > limit) el.scrollIntoView({ behavior: reduced.value ? 'auto' : 'smooth', block: 'end' })
    })
  })
}

function dropWinner() {
  const w = winner.value
  if (!w || spinning.value) return
  w.out = true
  clearResult()
  const left = active.value
  if (left.length >= MIN_OPTIONS) return spin()
  if (left.length === 1) {
    winnerId.value = left[0].id
    lastOnly.value = true
  }
}

onIonViewWillLeave(() => { if (spinning.value) handle?.finish() })
onBeforeUnmount(() => { handle?.cancel(); handle = null })
</script>

<style scoped>
.pr-page { padding-bottom: 16px; }
.pr-page:not(.wide) { max-width: 620px; }
.pr-label { display: flex; justify-content: space-between; align-items: baseline; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .16em; color: var(--muted); margin: 22px 8px 10px; }
.pr-label small { font-size: 11.5px; letter-spacing: 0; text-transform: none; font-weight: 600; }

.pr-add { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 16px; border-radius: 18px; background: var(--soft); }
.pr-add:focus-within { box-shadow: inset 0 0 0 2px var(--ink); }
.pr-add input { flex: 1; min-width: 0; height: 40px; border: 0; outline: 0; background: transparent; font: inherit; font-size: 16px; font-weight: 600; color: var(--text); }
.pr-add input::placeholder { color: var(--muted); }
.pr-add button { flex-shrink: 0; width: 40px; height: 40px; border: 0; border-radius: 14px; background: var(--ink); color: var(--on-ink); display: grid; place-items: center; cursor: pointer; }
.pr-add button:disabled { opacity: .3; cursor: default; }
.pr-hint { font-size: 12px; font-weight: 600; color: var(--muted); margin: 9px 4px 0; min-height: 16px; }
.pr-hint.bad { color: var(--red); }
.pr-chips { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 12px; }
.pr-chip { display: inline-flex; align-items: center; gap: 2px; max-width: 100%; height: 36px; padding: 0 4px 0 13px; border-radius: 99px; font-size: 13.5px; font-weight: 700; color: #141410; animation: pr-pop .45s var(--spring) both; }
.pr-chip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pr-chip button { flex-shrink: 0; width: 28px; height: 28px; border: 0; border-radius: 99px; background: transparent; color: rgba(20, 20, 16, .5); display: grid; place-items: center; cursor: pointer; }
.pr-chip.out { background: var(--soft); color: var(--muted); padding-right: 13px; cursor: pointer; }
.pr-chip.out > span { text-decoration: line-through; }
.pr-chip.out svg { margin-left: 6px; flex-shrink: 0; }
.locked .pr-chip button, .locked .pr-chip.out, .locked .pr-add { pointer-events: none; opacity: .5; }
.pr-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; padding-top: 12px; box-shadow: inset 0 1px 0 var(--hair); font-size: 12.5px; font-weight: 600; color: var(--muted); }
.pr-link { border: 0; background: transparent; padding: 6px 2px; font: inherit; font-size: 13px; font-weight: 700; color: var(--text); cursor: pointer; display: inline-flex; align-items: center; gap: 5px; }
.pr-link.red { color: var(--red); }
@keyframes pr-pop { from { opacity: 0; transform: scale(.85); } }

.pr-stage { display: grid; gap: 18px; }
.pr-wheel-col { display: grid; gap: 18px; }
.pr-wheel-wrap { width: 100%; max-width: 440px; margin: 0 auto; }
.pr-go { display: flex; justify-content: center; }
.pr-pill { display: inline-flex; align-items: center; gap: 12px; height: 56px; padding: 0 8px 0 26px; border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; transition: transform .3s var(--spring), opacity .3s; }
.pr-pill .ic { width: 42px; height: 42px; border-radius: 99px; background: var(--lime); color: var(--lime-ink); display: grid; place-items: center; }
.pr-pill:active { transform: scale(.97); }
.pr-pill:disabled { opacity: .35; cursor: default; }
.pr-pill.ghost { background: var(--soft); color: var(--text); }
.pr-pill.ghost .ic { background: var(--card); color: var(--text); }
.pr-pill.sm { height: 48px; font-size: 14.5px; padding-left: 18px; gap: 10px; }
.pr-pill.sm .ic { width: 34px; height: 34px; }

.pr-result { position: relative; overflow: hidden; padding: 22px; border-radius: 25px; background: #141410; color: #F3F2EE; animation: pr-rise .7s var(--spring) both; scroll-margin-bottom: calc(88px + env(safe-area-inset-bottom)); }
.pr-result::before { content: ''; position: absolute; right: -70px; top: -90px; width: 260px; height: 260px; border-radius: 99px; background: radial-gradient(circle, rgba(200, 240, 74, .3), transparent 65%); }
.pr-result > * { position: relative; }
.pr-result .k { font-size: 12.5px; font-weight: 700; opacity: .6; }
.pr-result .name { font-size: 38px; font-weight: 800; letter-spacing: -0.04em; line-height: 1.08; color: var(--lime); margin-top: 4px; overflow-wrap: anywhere; }
.pr-result .sub { font-size: 12.5px; font-weight: 600; opacity: .55; margin-top: 6px; }
.pr-result .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.pr-result .pr-pill { background: var(--lime); color: var(--lime-ink); }
.pr-result .pr-pill .ic { background: #141410; color: var(--lime); }
.pr-result .pr-pill.ghost { background: rgba(255, 255, 255, .1); color: #F3F2EE; }
.pr-result .pr-pill.ghost .ic { background: rgba(255, 255, 255, .12); color: #F3F2EE; }
.pr-result .pr-link { color: rgba(243, 242, 238, .75); margin-top: 10px; }
.pr-empty { text-align: center; font-size: 14px; font-weight: 700; margin-top: -4px; }
.pr-empty span { display: block; font-size: 12.5px; font-weight: 600; color: var(--muted); margin-top: 3px; }
@keyframes pr-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } }

@media (min-width: 768px) {
  .pr-wheel-wrap { max-width: 520px; }
  .pr-result { scroll-margin-bottom: 16px; }
}
@media (min-width: 1100px) {
  .pr-grid { display: grid; grid-template-columns: minmax(360px, 1fr) minmax(0, 2fr); gap: 0 28px; align-items: start; }
  .pr-grid > section:first-child .pr-label { margin-top: 0; }
  .pr-stage { grid-template-columns: minmax(0, 1fr) minmax(340px, 520px); align-items: center; gap: 28px 40px; }
  .pr-wheel-wrap { max-width: min(100%, calc(100vh - 260px)); }
  .pr-result .name { font-size: 48px; }
}
@media (min-width: 1100px) and (max-width: 1499px) { .pr-stage { grid-template-columns: 1fr; } }
@media (hover: hover) {
  .pr-link:hover { opacity: .7; }
}
</style>
