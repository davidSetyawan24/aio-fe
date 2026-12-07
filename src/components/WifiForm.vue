<template>
  <form class="wifi-form" :class="{ shake }" novalidate @submit.prevent="save">
    <div class="shell">
      <div class="core fields">
        <div class="fwrap">
          <label class="f">
            <span class="lbl">Label</span>
            <ion-input
              ref="labelEl"
              v-model="model.label"
              class="input"
              data-test="label"
              aria-label="Label"
              placeholder="mis. Rumah"
              maxlength="40"
              autocapitalize="off"
              autocorrect="off"
              :spellcheck="false"
              enterkeyhint="next"
              @ion-input="errors.label = ''"
              @keydown.enter.prevent="focus('ssidEl')"
            />
          </label>
          <p v-if="errors.label" class="ferr" data-test="err-label" role="alert">{{ errors.label }}</p>
        </div>
        <div class="fwrap">
          <label class="f">
            <span class="lbl">Nama WiFi</span>
            <ion-input
              ref="ssidEl"
              v-model="model.ssid"
              class="input"
              data-test="ssid"
              aria-label="Nama WiFi"
              placeholder="Persis kayak di router"
              autocapitalize="off"
              autocorrect="off"
              :spellcheck="false"
              :enterkeyhint="hasPassword ? 'next' : 'done'"
              @ion-input="errors.ssid = ''"
              @keydown.enter.prevent="hasPassword ? focus('passEl') : save()"
            />
          </label>
          <p v-if="errors.ssid" class="ferr" data-test="err-ssid" role="alert">{{ errors.ssid }}</p>
        </div>
        <div class="fwrap">
          <div class="f col">
            <span class="lbl">Keamanan</span>
            <div class="seg" role="radiogroup" aria-label="Keamanan">
              <button
                v-for="s in SECURITY"
                :key="s.key"
                type="button"
                role="radio"
                class="sg"
                :class="{ on: model.security === s.key }"
                :aria-checked="String(model.security === s.key)"
                :data-test="`sec-${s.key}`"
                @click="pick(s.key)"
              >{{ s.label }}</button>
            </div>
          </div>
          <p v-if="errors.security" class="ferr" data-test="err-security" role="alert">{{ errors.security }}</p>
        </div>
        <div v-if="hasPassword" class="fwrap">
          <label class="f">
            <span class="lbl">Password</span>
            <ion-input
              ref="passEl"
              v-model="model.password"
              class="input"
              data-test="password"
              aria-label="Password"
              :type="reveal ? 'text' : 'password'"
              :placeholder="isEdit ? 'Kosongin kalau nggak diganti' : 'Password WiFi-nya'"
              autocapitalize="off"
              autocorrect="off"
              autocomplete="off"
              :spellcheck="false"
              enterkeyhint="done"
              @ion-input="errors.password = ''"
              @keydown.enter.prevent="save()"
            />
            <button type="button" class="eye" data-test="pw-toggle" @click="reveal = !reveal">{{ reveal ? 'Tutup' : 'Liat' }}</button>
          </label>
          <p v-if="errors.password" class="ferr" data-test="err-password" role="alert">{{ errors.password }}</p>
        </div>
      </div>
    </div>

    <button type="submit" class="pill save" data-test="save" :disabled="busy">
      {{ busy ? 'Nyimpen…' : 'Simpen' }}
      <span class="ic"><span v-if="busy" class="spin" /><PhCheck v-else :size="16" weight="bold" /></span>
    </button>
  </form>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { IonInput, toastController } from '@ionic/vue'
import { PhCheck } from '@phosphor-icons/vue'
import { SECURITY, fieldMessages, validateWifi } from '@/lib/wifi.js'
import { apiErrorMessage } from '@/lib/passwordChange.js'
import { useWifiStore } from '@/stores/wifi.js'

const props = defineProps({
  /** WiFi yang diubah. Kosong = tambah baru. */
  wifi: { type: Object, default: null },
})
/** `saved(pesan)`: udah kesimpen — yang make (halaman HP / panel PC) yang nutup. */
const emit = defineEmits(['saved'])
const store = useWifiStore()

// Dibaca SEKALI: komponen ini dibikin ulang tiap buka item lain (halaman HP / panel PC pakai :key).
const original = props.wifi
const isEdit = Boolean(original)
const model = reactive({
  label: original?.label ?? '',
  ssid: original?.ssid ?? '',
  security: original?.security ?? 'wpa',
  password: '', // password lama NGGAK pernah diisiin ke form
})
const errors = reactive({ label: '', ssid: '', security: '', password: '' })
const reveal = ref(false)
const busy = ref(false)
const shake = ref(false)
const labelEl = ref(null)
const ssidEl = ref(null)
const passEl = ref(null)

const hasPassword = computed(() => model.security !== 'nopass')
// Password lama cuma boleh dipertahanin kalau jenis keamanannya sama & masih kebaca.
const passwordRequired = computed(() => !isEdit || model.security !== original.security || original.broken)

function focus(name) {
  ({ ssidEl, passEl })[name]?.value?.$el?.setFocus?.()
}
function focusFirst() {
  labelEl.value?.$el?.setFocus?.()
}
defineExpose({ focusFirst, busy })

function pick(key) {
  model.security = key
  errors.security = ''
  errors.password = ''
}

const toast = async (message) => (await toastController.create({ message, duration: 2500, position: 'top', cssClass: 'aio-toast' })).present()

function doShake() {
  shake.value = false
  requestAnimationFrame(() => {
    shake.value = true
    setTimeout(() => (shake.value = false), 500)
  })
}
function showErrors(found) {
  for (const k of Object.keys(errors)) errors[k] = found?.[k] ?? ''
}

async function save() {
  if (busy.value) return
  const invalid = validateWifi(model, { passwordRequired: passwordRequired.value })
  showErrors(invalid)
  if (invalid) {
    doShake()
    return
  }
  const body = { label: model.label.trim(), ssid: model.ssid.trim(), security: model.security }
  if (hasPassword.value && model.password !== '') body.password = model.password
  busy.value = true
  let message
  try {
    ;({ message } = isEdit ? await store.update(original.id, body) : await store.create(body))
  } catch (err) {
    const fields = fieldMessages(err)
    if (Object.keys(fields).length) showErrors(fields)
    else await toast(apiErrorMessage(err)).catch(() => {})
    doShake()
    return
  } finally {
    busy.value = false
  }
  // Udah kesimpen di server: selesai apa pun nasib toast-nya. Emit dulu (induk bisa nyopot form ini).
  emit('saved', message)
  await toast(message).catch(() => {})
}
</script>

<style scoped>
.fields { padding: 4px 0; }
.fwrap + .fwrap { box-shadow: inset 0 1px 0 var(--hair); }
.f { display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 6px 16px; }
.f.col { flex-direction: column; align-items: stretch; gap: 8px; padding-top: 12px; padding-bottom: 12px; }
.lbl { width: 108px; flex-shrink: 0; font-size: 13.5px; color: var(--muted); font-weight: 500; }
.f.col .lbl { width: auto; }
.input { flex: 1; min-width: 0; min-height: 0; text-align: right; --background: transparent; --color: var(--text); --placeholder-color: var(--muted); --placeholder-opacity: 1;
  --padding-start: 0; --padding-end: 0; --padding-top: 0; --padding-bottom: 0; --highlight-height: 0; font: 600 16px var(--ion-font-family); }
.seg { display: flex; gap: 6px; flex-wrap: wrap; }
.sg { flex: 1 1 auto; min-height: 42px; padding: 0 14px; border: 0; border-radius: 14px; background: var(--soft); color: var(--muted);
  font: 700 13.5px var(--ion-font-family); cursor: pointer; transition: background-color .3s var(--spring), color .3s; }
.sg.on { background: var(--ink); color: var(--on-ink); }
.eye { flex-shrink: 0; min-height: 36px; padding: 0 12px; border: 0; border-radius: 12px; background: var(--soft); color: var(--text); font: 700 13px var(--ion-font-family); cursor: pointer; }
.ferr { color: var(--red); font-size: 13px; font-weight: 600; margin: -2px 16px 10px; line-height: 1.35; }
.save { margin-top: 18px; width: 100%; justify-content: space-between; height: 58px; padding: 8px 8px 8px 22px; font-size: 16px; }
.save .ic { width: 42px; height: 42px; }
.save:disabled { opacity: .6; }
.spin { width: 16px; height: 16px; border-radius: 99px; border: 2.5px solid rgba(28, 36, 0, .25); border-top-color: var(--lime-ink); animation: spin .7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.shake { animation: sh .45s; }
@keyframes sh { 20%, 60% { translate: -8px 0; } 40%, 80% { translate: 8px 0; } }
@media (hover: hover) {
  .sg:not(.on):hover, .eye:hover { filter: brightness(.96); }
}
</style>
