<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page mg-page" :class="{ wide }">
        <PageHeader eyebrow="Mini game" back-to="/tabs/menu">Rehat bentar.<br /><span>Biar otak nggak kerja terus.</span></PageHeader>
        <div class="mg-games">
          <div v-for="(g, i) in GAMES" :key="g.key" class="shell rise" :style="{ '--i': i + 1 }">
            <button class="mg-card" :class="{ soon: !ready(g.key) }" data-test="card" :aria-disabled="ready(g.key) ? undefined : 'true'" @click="openGame(g.key)">
              <span class="mg-em" :style="{ background: g.tint }">{{ g.emoji }}</span>
              <span class="mg-tx">
                <b>{{ g.name }}</b>
                <p>{{ g.desc }}</p>
                <span class="mg-meta">
                  <span v-for="c in g.chips" :key="c" class="mg-chip">{{ c }}</span>
                  <span v-if="best(g.key)" class="mg-chip lime">🏆 {{ best(g.key) }}</span>
                </span>
              </span>
              <span v-if="ready(g.key)" class="mg-go" aria-hidden="true"><PhPlay :size="16" weight="fill" /></span>
              <span v-else class="mg-soon">Segera</span>
            </button>
          </div>
        </div>
      </div>
      <component :is="gameComponents[openKey]" v-if="openKey && gameComponents[openKey]" @exit="close" />
    </ion-content>
  </ion-page>
</template>

<script setup>
import { ref } from 'vue'
import { IonContent, IonPage, onIonViewWillEnter, onIonViewWillLeave } from '@ionic/vue'
import { PhPlay } from '@phosphor-icons/vue'
import PageHeader from '@/components/PageHeader.vue'
import { gameComponents } from '@/components/minigame/gameComponents.js'
import { useMedia } from '@/lib/media.js'
import { GAMES, bestLabel, loadData } from '@/lib/miniGame.js'

const wide = useMedia('(min-width: 1100px)')
const data = ref(loadData())
const openKey = ref(null)

const ready = (key) => key in gameComponents
const best = (key) => {
  const l = bestLabel(key, data.value)
  return l ? l : ''
}

function openGame(key) {
  if (!ready(key)) return
  document.activeElement?.blur?.()
  openKey.value = key
}
function close() {
  openKey.value = null
  data.value = loadData()
}

onIonViewWillEnter(() => { data.value = loadData() })
onIonViewWillLeave(() => { openKey.value = null })
</script>

<style scoped>
.mg-page { padding-bottom: 16px; }
.mg-page:not(.wide) { max-width: 620px; }
.mg-games { display: grid; gap: 12px; }
.mg-card { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; border: 0; cursor: pointer; font: inherit; color: var(--text); background: var(--card); border-radius: 25px; box-shadow: var(--inner-hi), var(--lift); padding: 14px 16px 14px 14px; transition: transform .2s var(--spring); }
.mg-card:active { transform: scale(.98); }
.mg-card.soon { opacity: .55; cursor: default; }
.mg-card.soon:active { transform: none; }
.mg-em { flex-shrink: 0; width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center; font-size: 30px; }
.mg-tx { flex: 1; min-width: 0; }
.mg-tx b { display: block; font-size: 17px; font-weight: 800; letter-spacing: -0.02em; }
.mg-tx p { margin: 3px 0 8px; font-size: 13px; font-weight: 500; color: var(--muted); line-height: 1.35; }
.mg-meta { display: flex; flex-wrap: wrap; gap: 6px; }
.mg-chip { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 99px; background: var(--soft); font-size: 11.5px; font-weight: 700; color: var(--muted); }
.mg-chip.lime { background: rgba(200, 240, 74, .28); color: var(--text); }
:root.theme-dark .mg-chip.lime { background: rgba(200, 240, 74, .16); color: var(--lime); }
.mg-go { flex-shrink: 0; width: 38px; height: 38px; border-radius: 99px; background: var(--ink); color: var(--lime); display: grid; place-items: center; }
.mg-soon { flex-shrink: 0; font-size: 12px; font-weight: 700; color: var(--muted); }

@media (min-width: 700px) {
  .mg-games { grid-template-columns: 1fr 1fr; }
}
@media (min-width: 1100px) {
  .mg-games { grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); }
}
</style>
