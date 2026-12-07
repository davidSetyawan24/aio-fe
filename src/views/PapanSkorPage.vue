<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page ps-page" :class="{ wide }">
        <PageHeader eyebrow="Papan skor" back-to="/tabs/menu">Siapa lawan siapa?<br /><span>Kasih HP-nya ke temen, dia yang mencetin.</span></PageHeader>
        <div class="ps-grid">
          <section>
            <template v-if="live">
              <div class="ps-label">Lagi jalan</div>
              <div class="ps-live rise" style="--i: 2" data-test="live">
                <div class="ps-k"><i></i>Skor terakhir</div>
                <div class="ps-vs">
                  <div class="ps-t"><b data-test="live-score-a">{{ match.a.score }}</b><span data-test="live-name-a">{{ displayName(match, 'a') }}</span></div>
                  <div class="ps-dash">–</div>
                  <div class="ps-t b"><b data-test="live-score-b">{{ match.b.score }}</b><span data-test="live-name-b">{{ displayName(match, 'b') }}</span></div>
                </div>
                <div class="ps-go">
                  <button class="ps-pill sm" data-test="resume" @click="resume">Lanjutin<span class="ic"><PhPlay :size="16" weight="bold" /></span></button>
                  <button class="ps-pill sm ghost" data-test="drop" @click="drop">Buang<span class="ic"><PhTrash :size="16" /></span></button>
                </div>
              </div>
            </template>

            <div class="ps-label">Pertandingan baru</div>
            <div class="shell rise" style="--i: 2">
              <div class="core">
                <div class="ps-mini" aria-hidden="true">
                  <div class="a"><div class="nm" data-test="mini-a">{{ nameA.trim() || 'Tim A' }}</div><div class="sc">0</div></div>
                  <div class="b"><div class="nm" data-test="mini-b">{{ nameB.trim() || 'Tim B' }}</div><div class="sc">0</div></div>
                </div>
                <div class="ps-names">
                  <label class="ps-field"><span class="sw a"></span><input v-model="nameA" data-test="name-a" ref="inputA" type="text" placeholder="Tim A" :maxlength="NAME_MAX" enterkeyhint="next" autocomplete="off" aria-label="Nama tim kiri" @keydown.enter="onEnterA" /><small>kiri</small></label>
                  <label class="ps-field"><span class="sw b"></span><input v-model="nameB" data-test="name-b" ref="inputB" type="text" placeholder="Tim B" :maxlength="NAME_MAX" enterkeyhint="done" autocomplete="off" aria-label="Nama tim kanan" @keydown.enter="onEnterB" /><small>kanan</small></label>
                </div>
                <p class="ps-hint">Nama boleh dikosongin.</p>
                <div class="ps-go">
                  <button class="ps-pill" data-test="start" @click="start">Mulai<span class="ic"><PhPlay :size="19" weight="bold" /></span></button>
                </div>
              </div>
            </div>
          </section>
          <section>
            <div class="ps-label">Cara pakai</div>
            <div class="shell rise" style="--i: 3">
              <div class="core ps-howto">
                <div class="ps-how"><div class="av" style="background: #E4F7C4"><PhHandTap :size="20" /></div><div><b>Tap sisi yang dapet poin</b><span>Di mana aja di setengah layar itu.</span></div></div>
                <div class="ps-how"><div class="av" style="background: #FFE9D6"><PhArrowCounterClockwise :size="20" /></div><div><b>Salah? Batal atau −</b><span>Batal narik poin terakhir, − ngurangin sisi itu.</span></div></div>
                <div class="ps-how"><div class="av" style="background: #DCEBFF"><PhArrowsLeftRight :size="20" /></div><div><b>Pindah lapangan? Tukar</b><span>Skornya ikut pindah sisi.</span></div></div>
                <div class="ps-how"><div class="av" style="background: #F3E1FF"><PhDeviceRotate :size="20" /></div><div><b>Miringin HP</b><span>Biar kiri-kanan layar sama kayak lapangan.</span></div></div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <PapanSkorBoard v-if="open && match" :match="match" @change="onChange" @exit="open = false" />
    </ion-content>
  </ion-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { IonContent, IonPage, onIonViewWillLeave } from '@ionic/vue'
import { PhArrowCounterClockwise, PhArrowsLeftRight, PhDeviceRotate, PhHandTap, PhPlay, PhTrash } from '@phosphor-icons/vue'
import PageHeader from '@/components/PageHeader.vue'
import PapanSkorBoard from '@/components/PapanSkorBoard.vue'
import { useMedia } from '@/lib/media.js'
import { NAME_MAX, clearMatch, displayName, isStarted, loadMatch, newMatch, saveMatch } from '@/lib/scoreboard.js'

const wide = useMedia('(min-width: 1100px)')
const match = ref(loadMatch())
const open = ref(false)
const nameA = ref('')
const nameB = ref('')
const inputA = ref(null)
const inputB = ref(null)

const live = computed(() => !!match.value && isStarted(match.value))

const composing = (e) => e.isComposing || e.keyCode === 229

function onEnterA(e) {
  if (composing(e)) return
  e.preventDefault()
  inputB.value?.focus()
}
function onEnterB(e) {
  if (composing(e)) return
  e.preventDefault()
  inputB.value?.blur()
}
function openBoard() {
  document.activeElement?.blur?.()
  open.value = true
}
function resume() {
  openBoard()
}
function start() {
  match.value = newMatch(nameA.value, nameB.value)
  saveMatch(match.value)
  openBoard()
}
function drop() {
  clearMatch()
  match.value = null
}
function onChange(m) {
  match.value = m
  saveMatch(m)
}

onIonViewWillLeave(() => { open.value = false })
</script>

<style scoped>
.ps-page { padding-bottom: 16px; }
.ps-page:not(.wide) { max-width: 620px; }
.ps-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .16em; color: var(--muted); margin: 22px 8px 10px; }

.ps-mini { display: grid; grid-template-columns: 1fr 1fr; height: 128px; border-radius: 20px; overflow: hidden; }
.ps-mini > div { display: flex; flex-direction: column; justify-content: space-between; padding: 12px 14px; min-width: 0; }
.ps-mini .a { background: #141410; color: #F3F2EE; }
.ps-mini .b { background: #C8F04A; color: #141410; }
.ps-mini .nm { font-size: 13px; font-weight: 700; opacity: .75; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-mini .sc { font-size: 54px; font-weight: 800; letter-spacing: -0.05em; line-height: .9; font-variant-numeric: tabular-nums; }
:root.theme-dark .ps-mini .a { background: #1E1E1B; }

.ps-names { display: grid; gap: 8px; margin-top: 14px; }
.ps-field { display: flex; align-items: center; gap: 10px; padding: 0 16px; height: 52px; border-radius: 18px; background: var(--soft); }
.ps-field:focus-within { box-shadow: inset 0 0 0 2px var(--ink); }
.ps-field .sw { flex-shrink: 0; width: 14px; height: 14px; border-radius: 5px; }
.ps-field .sw.a { background: #141410; box-shadow: 0 0 0 1px rgba(255, 255, 255, .15); }
.ps-field .sw.b { background: var(--lime); }
.ps-field input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; font: inherit; font-size: 16px; font-weight: 600; color: var(--text); }
.ps-field input::placeholder { color: var(--muted); }
.ps-field small { font-size: 11.5px; font-weight: 600; color: var(--muted); }
.ps-hint { font-size: 12px; font-weight: 600; color: var(--muted); margin: 10px 4px 0; }

.ps-go { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.ps-pill { display: inline-flex; align-items: center; gap: 12px; height: 56px; padding: 0 8px 0 26px; border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; transition: transform .3s var(--spring); }
.ps-pill .ic { width: 42px; height: 42px; border-radius: 99px; background: var(--lime); color: var(--lime-ink); display: grid; place-items: center; }
.ps-pill:active { transform: scale(.97); }
.ps-pill.ghost { background: var(--soft); color: var(--text); }
.ps-pill.ghost .ic { background: var(--card); color: var(--text); }
.ps-pill.sm { height: 48px; font-size: 14.5px; padding-left: 18px; gap: 10px; }
.ps-pill.sm .ic { width: 34px; height: 34px; }

.ps-live { position: relative; overflow: hidden; padding: 20px; border-radius: 25px; background: #141410; color: #F3F2EE; }
.ps-live::before { content: ''; position: absolute; right: -70px; top: -90px; width: 260px; height: 260px; border-radius: 99px; background: radial-gradient(circle, rgba(200, 240, 74, .28), transparent 65%); }
.ps-live > * { position: relative; }
.ps-k { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 700; opacity: .65; }
.ps-k i { width: 7px; height: 7px; border-radius: 9px; background: var(--lime); animation: ps-blink 1.6s infinite; }
@keyframes ps-blink { 50% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .ps-k i { animation: none; } }
.ps-vs { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; margin-top: 12px; }
.ps-t { min-width: 0; }
.ps-t:last-child { text-align: right; }
.ps-t b { display: block; font-size: 44px; font-weight: 800; letter-spacing: -0.05em; line-height: 1; font-variant-numeric: tabular-nums; }
.ps-t span { display: block; font-size: 13px; font-weight: 700; opacity: .7; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-t.b b { color: var(--lime); }
.ps-dash { font-size: 22px; font-weight: 800; opacity: .35; }
.ps-live .ps-pill { background: var(--lime); color: var(--lime-ink); }
.ps-live .ps-pill .ic { background: #141410; color: var(--lime); }
.ps-live .ps-pill.ghost { background: rgba(255, 255, 255, .1); color: #F3F2EE; }
.ps-live .ps-pill.ghost .ic { background: rgba(255, 255, 255, .12); color: #F3F2EE; }

.ps-howto { display: grid; gap: 2px; }
.ps-how { display: flex; align-items: center; gap: 12px; padding: 10px 4px; }
.ps-how + .ps-how { box-shadow: inset 0 1px 0 var(--hair); }
.ps-how .av { flex-shrink: 0; width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; color: #141410; }
.ps-how b { display: block; font-size: 14.5px; font-weight: 700; }
.ps-how span { display: block; font-size: 12.5px; font-weight: 600; color: var(--muted); margin-top: 1px; }

@media (min-width: 768px) {
  .ps-mini { height: 170px; }
  .ps-mini .sc { font-size: 76px; }
}
@media (min-width: 1100px) {
  .ps-grid { display: grid; grid-template-columns: minmax(0, 3fr) minmax(320px, 2fr); gap: 0 28px; align-items: start; }
  .ps-mini { height: 240px; }
  .ps-mini .sc { font-size: 120px; }
  .ps-mini .nm { font-size: 16px; }
}
</style>
