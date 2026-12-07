<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page ip-page">
        <PageHeader eyebrow="Inget parkir" back-to="/tabs/menu">Parkir di mana?<br /><span>Catet biar nggak nyasar pas balik.</span></PageHeader>

        <div v-if="current" class="ip-now rise" style="--i: 2" data-test="current">
          <div class="ip-note" data-test="current-note">🅿️ {{ current.note }}</div>
          <div class="ip-s" data-test="current-label">{{ parkedLabel(current.parkedAt) }}</div>
          <button class="ip-take" data-test="take" type="button" @click="take">Udah ambil</button>
        </div>

        <form class="rise" style="--i: 3" novalidate @submit.prevent="submit">
          <label class="ip-label" for="ip-note">Parkir di mana?</label>
          <div class="shell">
            <div class="core ip-field">
              <input id="ip-note" ref="inputEl" v-model="text" data-test="input" @input="touched = true" type="text" :maxlength="NOTE_MAX" enterkeyhint="done" autocomplete="off" placeholder="mis. P3 B12 deket lift" />
              <small data-test="count">{{ text.length }}/{{ NOTE_MAX }}</small>
            </div>
          </div>
          <p v-if="error" class="ip-error" data-test="error" role="alert">{{ error }}</p>
          <button type="submit" class="pill ip-save" data-test="save" :disabled="saving">{{ saving ? 'Nyimpen…' : 'Simpen' }}</button>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { IonContent, IonPage, onIonViewDidEnter, onIonViewWillEnter, useIonRouter } from '@ionic/vue'
import PageHeader from '@/components/PageHeader.vue'
import { NOTE_MAX, fetchParking, parkedLabel, saveParking, showToast, takeParking, validateNote } from '@/lib/parking.js'
import { apiErrorMessage } from '@/lib/passwordChange.js'

const ionRouter = useIonRouter()
const current = ref(null)
const text = ref('')
const error = ref('')
const saving = ref(false)
const inputEl = ref(null)
let touched = false
let loaded = false

async function load() {
  loaded = true
  try {
    const data = await fetchParking()
    current.value = data
    // Isi kolom = catatan aktif, tapi jangan nimpa yang lagi diketik.
    if (!touched) text.value = data?.note ?? ''
  } catch (err) {
    await showToast(apiErrorMessage(err))
  }
}
onMounted(load)
onIonViewWillEnter(() => { if (loaded) load() })
onIonViewDidEnter(() => nextTick(() => inputEl.value?.focus()))

async function submit() {
  if (saving.value) return
  const invalid = validateNote(text.value)
  if (invalid) { error.value = invalid; return }
  error.value = ''
  saving.value = true
  try {
    await saveParking(text.value.trim())
  } catch (err) {
    saving.value = false
    if (err.status === 422) error.value = err.fields?.note ?? err.message
    else await showToast(apiErrorMessage(err))
    return
  }
  saving.value = false
  if (ionRouter.canGoBack()) ionRouter.back()
  else ionRouter.navigate('/tabs/home', 'back', 'replace')
  await showToast('Posisi parkir kesimpen.')
}

function take() {
  const old = current.value
  const oldText = text.value
  return takeParking(old, {
    hide: () => { current.value = null; text.value = '' },
    show: () => { current.value = old; text.value = oldText },
  })
}
</script>

<style scoped>
.ip-page { max-width: 620px; }
.ip-now { margin-top: 18px; padding: 16px 18px; border-radius: 25px; background: #141410; color: #F3F2EE; }
.ip-note { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ip-s { margin-top: 4px; font-size: 12.5px; font-weight: 600; color: rgba(243, 242, 238, .7); font-variant-numeric: tabular-nums; }
.ip-take { margin-top: 14px; height: 38px; padding: 0 18px; border: 0; border-radius: 99px; background: var(--lime); color: var(--lime-ink); font: 700 13.5px var(--ion-font-family); cursor: pointer; }
.ip-label { display: block; margin: 22px 8px 10px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .16em; color: var(--muted); }
.ip-field { display: flex; align-items: center; gap: 10px; padding: 0 16px; height: 58px; }
.ip-field input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; font: 600 16px var(--ion-font-family); color: var(--text); }
.ip-field input::placeholder { color: var(--muted); }
.ip-field small { flex-shrink: 0; font-size: 11.5px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.ip-error { color: var(--red); font-size: 13px; font-weight: 600; margin: 8px 6px 0; }
.ip-save { margin-top: 18px; width: 100%; height: 54px; font-size: 16px; justify-content: center; }
.ip-save:disabled { opacity: .75; }
@media (hover: hover) { .ip-take:hover { opacity: .85; } }
</style>
