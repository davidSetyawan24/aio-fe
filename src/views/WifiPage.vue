<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page wf-page" :class="{ wide }" data-test="page">
        <div class="wf-head">
          <PageHeader eyebrow="WiFi" back-to="/tabs/menu">WiFi.<br /><span>Sodorin HP, tamu tinggal scan.</span></PageHeader>
          <button v-if="wide && wifi.items.length" class="pill wf-add" data-test="pc-add" type="button" @click="add">
            Tambah WiFi <span class="ic"><PhPlus :size="19" weight="bold" /></span>
          </button>
        </div>

        <div v-if="wifi.error && !wifi.loaded" class="wf-empty rise" style="--i: 2" data-test="error">
          <p class="wf-error">{{ wifi.error }}</p>
          <button type="button" class="pill wf-retry" data-test="retry" @click="load">Coba lagi</button>
        </div>

        <template v-else-if="wifi.loaded">
          <div v-if="!wifi.items.length" class="wf-empty rise" style="--i: 2" data-test="empty">
            <div class="wf-big">📶</div>
            <h2>Belum ada WiFi.</h2>
            <p>Tambahin WiFi rumah biar tamu tinggal scan.</p>
            <button type="button" class="pill wf-retry" data-test="empty-add" @click="add">+ Tambah WiFi</button>
          </div>

          <div v-else class="wf-grid rise" style="--i: 2">
            <div
              v-for="w in wifi.items"
              :key="w.id"
              class="wf-card"
              :class="{ broken: w.broken }"
              role="button"
              tabindex="0"
              data-test="card"
              @click="open(w)"
              @keydown.enter.self="open(w)"
            >
              <div class="wf-top">
                <span class="wf-ico">📶</span>
                <span class="wf-main">
                  <span class="wf-label">{{ w.label }}</span>
                  <span class="wf-ssid">{{ w.ssid }}</span>
                </span>
                <span v-if="!w.broken" class="wf-sec">{{ w.security === 'nopass' ? 'Tanpa password' : '🔒' }}</span>
              </div>
              <p v-if="w.broken" class="wf-warn" data-test="broken">Password-nya nggak kebaca. Ubah dulu ya.</p>
              <div class="wf-actions">
                <button type="button" class="wf-btn" :data-test="`edit-${w.id}`" @click.stop="edit(w)">Ubah</button>
                <button type="button" class="wf-btn danger" :data-test="`del-${w.id}`" @click.stop="confirmDelete(w)">Hapus</button>
              </div>
            </div>
          </div>
        </template>
      </div>

      <WifiShowBoard v-if="showing" :wifi="showing" @close="showing = null" />

      <!-- Ke dalem ion-app (bukan body): popup Ionic (konfirmasi Hapus) dipasang di situ. -->
      <Teleport to="ion-app">
        <div v-if="wide" class="wifi-scrim" :class="{ show: panelOpen }" @click="closePanel" />
        <aside v-if="wide" class="wifi-panel" :class="{ show: panelOpen }" data-test="panel" role="dialog" aria-modal="true" :aria-hidden="String(!panelOpen)">
          <div class="panel-head">
            <span class="eyebrow"><span class="dot" />WiFi</span>
            <button class="x" type="button" aria-label="Tutup" @click="closePanel"><PhX :size="18" weight="bold" /></button>
          </div>
          <h2 class="panel-h1">
            <template v-if="panelWifi"><b>{{ panelWifi.label }}</b>.<br /><span>Ubah WiFi</span></template>
            <template v-else>Tambah WiFi.<br /><span>Buat dipamerin ke tamu</span></template>
          </h2>
          <WifiForm v-if="panelOpen" :key="panelKey" ref="panelForm" :wifi="panelWifi" @saved="closePanel(true)" />
        </aside>
      </Teleport>

      <button v-if="!wide && wifi.items.length" slot="fixed" class="wf-fab" data-test="add" type="button" @click="add">
        Tambah WiFi <span class="ic"><PhPlus :size="19" weight="bold" /></span>
      </button>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { IonContent, IonPage, alertController, onIonViewWillEnter, toastController, useIonRouter } from '@ionic/vue'
import { PhPlus, PhX } from '@phosphor-icons/vue'
import PageHeader from '@/components/PageHeader.vue'
import WifiForm from '@/components/WifiForm.vue'
import WifiShowBoard from '@/components/WifiShowBoard.vue'
import { useMedia } from '@/lib/media.js'
import { apiErrorMessage } from '@/lib/passwordChange.js'
import { useWifiStore } from '@/stores/wifi.js'

const ionRouter = useIonRouter()
const wifi = useWifiStore()
const wide = useMedia('(min-width: 1100px)')
const showing = ref(null)

const load = () => wifi.load()
onIonViewWillEnter(load)

const toast = async (message) => (await toastController.create({ message, duration: 2500, position: 'top', cssClass: 'aio-toast' })).present()

/** Tap kartu = tunjukin QR; yang password-nya rusak langsung ke form buat dibenerin. */
function open(w) {
  if (w.broken) edit(w)
  else showing.value = w
}
const add = () => (wide.value ? openPanel(null) : ionRouter.push('/tabs/menu/wifi/tambah'))
const edit = (w) => (wide.value ? openPanel(w.id) : ionRouter.push(`/tabs/menu/wifi/${w.id}`))

async function confirmDelete(w) {
  const alert = await alertController.create({
    header: `Hapus WiFi ${w.label}?`,
    buttons: [
      { text: 'Batal', role: 'cancel' },
      { text: 'Hapus', role: 'destructive' },
    ],
  })
  await alert.present()
  const { role } = await alert.onDidDismiss()
  if (role !== 'destructive') return
  try {
    const { message } = await wifi.remove(w.id)
    await toast(message)
  } catch (err) {
    await toast(apiErrorMessage(err))
  }
}

/* ---- PC / iPad landscape: form di panel kanan (isi sama persis kayak halaman form HP) ---- */
const panelOpen = ref(false)
const panelId = ref(null)
const panelKey = ref(0)
const panelForm = ref(null)
const panelWifi = ref(null)
function openPanel(id) {
  panelId.value = id
  panelWifi.value = id ? wifi.byId(id) ?? null : null
  panelKey.value += 1
  panelOpen.value = true
  nextTick(() => setTimeout(() => panelForm.value?.focusFirst?.(), 350))
}
function closePanel(force = false) {
  // Lagi nyimpen → jangan ditutup (hasilnya bakal hilang dari layar).
  if (!force && panelForm.value?.busy) return
  panelOpen.value = false
}
watch(wide, (v) => {
  if (!v) closePanel(true)
})
// Esc nutup panel — kecuali ada popup Ionic (konfirmasi Hapus) atau papan QR di atasnya.
const onKey = (e) => {
  if (e.key !== 'Escape' || !panelOpen.value) return
  if (document.querySelector('ion-action-sheet, ion-alert')) return
  closePanel()
}
document.addEventListener('keydown', onKey)
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<style scoped>
.wf-page { padding-bottom: 120px; }
.wf-page.wide { max-width: none; padding-left: 48px; padding-right: 48px; padding-bottom: 60px; }
.wf-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; }
.wf-head :deep(.page-head) { flex: 1; }
.wf-add { flex-shrink: 0; height: 52px; padding: 6px 6px 6px 20px; font-size: 15px; font-weight: 700; margin-bottom: 18px; }
.wf-add .ic, .wf-fab .ic { width: 40px; height: 40px; border-radius: 99px; background: var(--lime); color: var(--lime-ink); display: grid; place-items: center; }
.wf-grid { display: grid; grid-template-columns: 1fr; gap: 12px; }
.wide .wf-grid { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
.wf-card { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 22px; background: var(--card); box-shadow: 0 0 0 1px var(--hair);
  cursor: pointer; outline: none; transition: transform .35s var(--spring); }
.wf-card:active { transform: scale(.985); }
.wf-card:focus-visible { box-shadow: 0 0 0 2px var(--ink); }
.wf-card.broken { box-shadow: 0 0 0 1px var(--red); }
.wf-top { display: flex; align-items: center; gap: 12px; min-width: 0; }
.wf-ico { width: 44px; height: 44px; flex-shrink: 0; border-radius: 14px; background: #E4F7C4; display: grid; place-items: center; font-size: 22px; }
.wf-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.wf-label { font-size: 17px; font-weight: 800; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.wf-ssid { font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
.wf-sec { flex-shrink: 0; font-size: 12.5px; font-weight: 700; color: var(--muted); }
.wf-warn { margin: 0; color: var(--red); font-size: 13px; font-weight: 600; }
.wf-actions { display: flex; gap: 8px; }
.wf-btn { flex: 1; min-height: 40px; border: 0; border-radius: 12px; background: var(--soft); color: var(--text); font: 700 13.5px var(--ion-font-family); cursor: pointer; }
.wf-btn.danger { color: var(--red); }
.wf-empty { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; padding: 36px 20px; border-radius: 25px; background: var(--card); box-shadow: 0 0 0 1px var(--hair); }
.wf-empty h2 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.03em; }
.wf-empty p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.45; }
.wf-big { font-size: 40px; }
.wf-error { color: var(--red); font-weight: 600; }
.wf-retry { margin-top: 10px; height: 48px; padding: 0 22px; font-weight: 700; }
.wf-fab { position: absolute; right: 18px; bottom: calc(92px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 10px; height: 52px; padding: 6px 6px 6px 20px;
  border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: 700 15px var(--ion-font-family); box-shadow: 0 16px 34px -14px rgba(0, 0, 0, .5);
  cursor: pointer; transition: transform .45s var(--spring); }
.wf-fab:active { transform: scale(.96); }
@media (min-width: 768px) { .wf-fab { bottom: 28px; right: 36px; } }
@media (hover: hover) {
  .wf-card:hover { transform: translateY(-2px); }
  .wf-btn:hover { filter: brightness(.96); }
}
</style>

<!-- Panel form PC di-teleport ke ion-app → style-nya global (diawali wifi-, nggak bentrok). -->
<style>
.wifi-scrim { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, .35); opacity: 0; pointer-events: none; transition: opacity .4s var(--spring); }
.wifi-scrim.show { opacity: 1; pointer-events: auto; }
.wifi-panel { position: fixed; top: 0; right: 0; bottom: 0; z-index: 41; width: min(540px, 100vw); overflow-y: auto; padding: 30px 32px 40px;
  background: var(--app-bg); color: var(--text); font-family: var(--ion-font-family); box-shadow: -24px 0 60px -30px rgba(0, 0, 0, .6);
  transform: translateX(105%); visibility: hidden; transition: transform .5s var(--spring), visibility 0s .5s; }
.wifi-panel.show { transform: none; visibility: visible; transition: transform .5s var(--spring), visibility 0s; }
.wifi-panel .panel-head { display: flex; justify-content: space-between; align-items: center; }
.wifi-panel .x { width: 40px; height: 40px; border-radius: 99px; border: 0; background: var(--soft); color: var(--text); display: grid; place-items: center; cursor: pointer; }
.wifi-panel .panel-h1 { margin: 14px 0 18px; font-size: 34px; font-weight: 800; letter-spacing: -0.04em; line-height: 1.05; }
.wifi-panel .panel-h1 span { color: var(--muted); font-weight: 600; }
</style>
