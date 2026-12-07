<template>
  <div
    class="hw"
    :class="{ 'hw-tap': tappable }"
    data-test="home-weather"
    :role="tappable ? 'button' : undefined"
    :tabindex="tappable ? 0 : undefined"
    @click="onCard"
    @keydown.enter="onCard"
    @keydown.space.prevent="onCard"
  >
    <template v-if="shown">
      <div class="hw-1" data-test="hw-line1">{{ shown.emoji }} {{ shown.label }} · {{ shown.temp }}°</div>
      <div class="hw-2" data-test="hw-line2">{{ shown.outlook }}</div>
      <div class="hw-s" data-test="hw-small">{{ small }}</div>
    </template>
    <template v-else-if="status === 'ask'">
      <div class="hw-1">📍 Cuaca belum bisa ditampilin</div>
      <div class="hw-2">Izinin lokasi dulu ya</div>
      <button class="hw-btn" data-test="hw-izinin" type="button" @click.stop="grant">Izinin</button>
    </template>
    <template v-else-if="status === 'denied'">
      <div class="hw-1">📍 Cuaca belum bisa ditampilin</div>
      <div class="hw-2">Nyalain izin lokasi di Pengaturan</div>
    </template>
    <template v-else-if="status === 'error'">
      <div class="hw-s" data-test="hw-error">Cuaca lagi nggak bisa dimuat</div>
      <div class="hw-s hw-s2">Tap buat coba lagi</div>
    </template>
    <div v-else class="hw-s" data-test="hw-small">Lagi ngecek cuaca…</div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { wibNow } from '@/lib/home.js'
import { cacheState, describe, isRainCode, outlook, rainRanges, syncLabel } from '@/lib/weather.js'
import { fetchForecast, getPosition, permissionState, readCache, writeCache } from '@/lib/weatherSource.js'

/** Kartu cuaca Beranda: GPS → Open-Meteo, cache 15 menit, data lama ≤ 3 jam kalau gagal. */
// status: loading | ask | denied | ready | stale | error
const status = ref('loading')
const data = ref(null)
const fetchedAt = ref(0)
const nowHour = ref(0)
const refreshing = ref(false)
let alive = true
let busy = false

const tappable = computed(() => ['ready', 'stale', 'error', 'denied'].includes(status.value))

const shown = computed(() => {
  const d = data.value
  if (!d || !['ready', 'stale', 'loading'].includes(status.value)) return null
  const rainingNow = isRainCode(d.code)
  const { emoji, label } = describe(d.code, d.isDay)
  return { emoji, label, temp: d.temp, outlook: outlook(rainRanges(d.hours, nowHour.value, rainingNow), nowHour.value, rainingNow) }
})

const small = computed(() => {
  if (refreshing.value) return 'Lagi ngecek cuaca…'
  if (status.value === 'stale') return `${syncLabel(fetchedAt.value)} · belum bisa muat ulang`
  return syncLabel(fetchedAt.value)
})

function show(cache, st) {
  data.value = cache.data
  fetchedAt.value = cache.fetchedAt
  status.value = st
}

async function run(force, { skipAsk = false, quiet = false } = {}) {
  if (busy) return
  busy = true
  try {
    const cache = readCache()
    const usable = cache?.data ? cache : null
    const perm = await permissionState()
    if (!alive) return
    if (perm === 'denied' && !skipAsk) { status.value = 'denied'; return }
    if (!skipAsk && perm !== 'granted' && !cache?.everOk) { status.value = 'ask'; return }
    const wib = wibNow()
    nowHour.value = Math.floor(wib.minutes / 60)

    // Cache yang masih berlaku langsung ditampilin, nggak nunggu GPS.
    const early = cacheState(usable, Date.now(), wib.date, null, null)
    if (early !== 'none') show(usable, early === 'fresh' ? 'ready' : 'stale')
    else if (!quiet) { data.value = null; status.value = 'loading' }
    if (data.value && (force || early !== 'fresh')) refreshing.value = true

    const fallback = (lat, lon) => {
      const st = cacheState(usable, Date.now(), wib.date, lat, lon)
      if (st === 'none') { data.value = null; status.value = 'error' }
      else show(usable, st === 'fresh' && !force ? 'ready' : 'stale')
    }

    let pos
    try {
      // Dialog izin iOS mungkin muncul sendiri kalau izin belum 'granted' → kasih waktu buat baca.
      pos = await getPosition(undefined, skipAsk || perm !== 'granted' ? 30000 : 10000)
    } catch (e) {
      if (!alive) return
      if (e?.denied) { status.value = 'denied'; return }
      fallback(null, null)
      return
    }
    if (!alive) return
    // Lokasi pernah berhasil: dicatet dulu, biar fetch gagal nggak bikin kartu balik minta izin.
    if (!cache?.everOk) writeCache({ ...cache, everOk: true })
    if (!force && usable && cacheState(usable, Date.now(), wib.date, pos.lat, pos.lon) === 'fresh') {
      show(usable, 'ready')
      return
    }
    if (data.value) refreshing.value = true
    try {
      const fresh = await fetchForecast(pos.lat, pos.lon)
      if (!alive) return
      const cacheNew = { date: fresh.date, fetchedAt: Date.now(), lat: pos.lat, lon: pos.lon, data: fresh, everOk: true }
      writeCache(cacheNew)
      show(cacheNew, 'ready')
    } catch {
      if (!alive) return
      fallback(pos.lat, pos.lon)
    }
  } finally {
    busy = false
    refreshing.value = false
  }
}

const refresh = (force = false) => run(force)
const grant = () => run(true, { skipAsk: true })

function onCard() {
  if (status.value === 'denied') run(true, { skipAsk: true, quiet: true })
  else if (['ready', 'stale', 'error'].includes(status.value)) run(true)
}

onMounted(() => refresh(false))
onBeforeUnmount(() => {
  alive = false
})

defineExpose({ refresh })
</script>

<style scoped>
.hw { margin-top: 12px; padding: 13px 16px 12px; border-radius: 25px; background: var(--card); box-shadow: 0 0 0 1px var(--hair); }
.hw-tap { cursor: pointer; }
.hw-1 { font-size: 15px; font-weight: 800; letter-spacing: -0.01em; }
.hw-2 { font-size: 13px; font-weight: 600; margin-top: 2px; }
.hw-s { font-size: 11.5px; font-weight: 600; color: var(--muted); margin-top: 4px; font-variant-numeric: tabular-nums; }
.hw-s2 { margin-top: 0; }
.hw-btn { margin-top: 10px; height: 36px; padding: 0 18px; border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: 700 13px var(--ion-font-family); cursor: pointer; }
@media (min-width: 1100px) {
  .hw { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 24px; align-items: center; }
  .hw > :not(.hw-s) { grid-column: 1; }
  .hw > .hw-s { grid-column: 2; grid-row: 1 / span 2; margin-top: 0; text-align: right; }
  .hw > .hw-s:only-child, .hw > .hw-s2, .hw > [data-test='hw-error'] { grid-column: 1; grid-row: auto; text-align: left; }
}
@media (hover: hover) { .hw-tap:hover { background: rgba(127, 127, 120, .05); } .hw-btn:hover { opacity: .85; } }
</style>
