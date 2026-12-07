<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { PhX } from '@phosphor-icons/vue'
import WifiQr from './WifiQr.vue'
import { wifiQrText } from '../lib/wifi'
import { createWakeLock } from '../lib/wakeLock'

const props = defineProps({
  wifi: { type: Object, required: true },
})
const emit = defineEmits(['close'])

const wake = createWakeLock()
const text = computed(() => wifiQrText(props.wifi))
const open = computed(() => props.wifi.security === 'nopass')

// Esc nutup — kecuali lagi ada popup Ionic di atasnya.
const onKey = (e) => {
  if (e.key !== 'Escape') return
  if (document.querySelector('ion-action-sheet, ion-alert')) return
  emit('close')
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  wake.start()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  wake.stop()
})
</script>

<template>
  <Teleport to="ion-app">
    <div class="wfs-board" role="dialog" aria-modal="true" aria-label="QR WiFi" data-test="board">
      <button class="wfs-x" type="button" aria-label="Tutup" data-test="close" @click="emit('close')"><PhX weight="bold" /></button>
      <div class="wfs-wrap">
        <div class="wfs-qrcol">
          <h2 class="wfs-title">📶 {{ wifi.label }}</h2>
          <div class="wfs-qr"><WifiQr :text="text" /></div>
          <p class="wfs-hint">Arahin kamera HP ke QR ini</p>
        </div>
        <div class="wfs-info">
          <div class="wfs-row">
            <div class="wfs-k">Nama WiFi</div>
            <div class="wfs-v" data-test="ssid">{{ wifi.ssid }}</div>
          </div>
          <div class="wfs-row">
            <div class="wfs-k">Password</div>
            <div v-if="open" class="wfs-v wfs-none" data-test="password">Tanpa password</div>
            <div v-else class="wfs-v wfs-mono" data-test="password">{{ wifi.password }}</div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<!-- Di-teleport ke ion-app → style global (awalan wfs-). -->
<style>
.wfs-board {
  position: fixed; inset: 0; z-index: 20000; overflow-y: auto; background: var(--app-bg); color: var(--text);
  font-family: var(--ion-font-family);
  padding: calc(env(safe-area-inset-top) + 16px) max(18px, env(safe-area-inset-left)) calc(env(safe-area-inset-bottom) + 18px) max(18px, env(safe-area-inset-right));
  display: flex;
}
.wfs-x {
  position: absolute; top: calc(env(safe-area-inset-top) + 12px); right: max(14px, env(safe-area-inset-right)); z-index: 2;
  width: 48px; height: 48px; border: 0; border-radius: 99px; display: grid; place-items: center; font-size: 22px; cursor: pointer; padding: 0;
  background: var(--soft); color: var(--text);
}
.wfs-wrap { margin: auto; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.wfs-qrcol { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.wfs-title { margin: 0; padding: 0 56px; font-size: 22px; font-weight: 800; letter-spacing: -.02em; text-align: center; overflow-wrap: anywhere; }
.wfs-qr { width: min(100%, 52dvh, 480px); }
.wfs-hint { margin: 0; font-size: 15px; font-weight: 600; color: var(--muted); text-align: center; }
.wfs-info { width: min(100%, 480px); display: flex; flex-direction: column; gap: 10px; }
.wfs-row { padding: 12px 16px; border-radius: 16px; background: var(--soft); min-width: 0; }
.wfs-k { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
.wfs-v { margin-top: 2px; font-size: 20px; font-weight: 700; word-break: break-all; }
.wfs-mono { white-space: pre-wrap; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 19px; }
.wfs-none { color: var(--muted); }
@media (orientation: landscape) and (min-width: 600px) {
  .wfs-wrap { flex-direction: row; justify-content: center; gap: 36px; }
  .wfs-qrcol { width: auto; }
  .wfs-qr { width: min(46vw, 72dvh, 480px); }
  .wfs-info { width: min(40vw, 420px); }
}
/* HP pendek (mis. 375x667): QR & jarak dirapetin dikit biar password 63 karakter tetep kelihatan tanpa scroll. */
@media (max-height: 700px) and (orientation: portrait) {
  .wfs-board { padding-top: calc(env(safe-area-inset-top) + 10px); padding-bottom: calc(env(safe-area-inset-bottom) + 12px); }
  .wfs-wrap { gap: 10px; }
  .wfs-qrcol { gap: 8px; }
  .wfs-title { font-size: 20px; }
  .wfs-qr { width: min(100%, 44dvh, 480px); }
  .wfs-hint { font-size: 14px; }
  .wfs-info { gap: 8px; }
  .wfs-row { padding: 8px 14px; }
  .wfs-v { font-size: 18px; }
  .wfs-mono { font-size: 16px; }
}
@media (hover: hover) { .wfs-x:hover { filter: brightness(.95); } }
</style>
