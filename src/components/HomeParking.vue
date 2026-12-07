<template>
  <div v-if="parking && !gone" class="hp" data-test="home-parking">
    <button class="hp-txt" data-test="hp-open" type="button" @click="ionRouter.push('/tabs/menu/inget-parkir')">
      <span class="hp-1" data-test="hp-note">🅿️ {{ parking.note }}</span>
      <span class="hp-s" data-test="hp-label">{{ parkedLabel(parking.parkedAt) }}</span>
    </button>
    <button class="hp-btn" data-test="hp-take" type="button" @click="take">Udah ambil</button>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useIonRouter } from '@ionic/vue'
import { parkedLabel, takeParking } from '@/lib/parking.js'
import { useHomeStore } from '@/stores/home.js'

/** Kartu Beranda: posisi parkir aktif. Udah ambil = ilang dulu, batal bisa ±5 dtk. */
const props = defineProps({ parking: { type: Object, default: null } })
const ionRouter = useIonRouter()
const store = useHomeStore()
const gone = ref(false)

watch(() => props.parking, () => (gone.value = false))

function take() {
  return takeParking(props.parking, { hide: () => (gone.value = true), show: () => (gone.value = false), changed: () => store.refresh() })
}
</script>

<style scoped>
.hp { margin-top: 12px; display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 16px; border-radius: 25px; background: var(--card); box-shadow: 0 0 0 1px var(--hair); }
.hp-txt { flex: 1; min-width: 0; border: 0; padding: 0; background: none; text-align: left; font: inherit; color: var(--text); cursor: pointer; }
.hp-1 { display: block; font-size: 15px; font-weight: 800; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hp-s { display: block; margin-top: 3px; font-size: 11.5px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.hp-btn { flex-shrink: 0; height: 36px; padding: 0 16px; border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: 700 13px var(--ion-font-family); cursor: pointer; }
.hp-btn:active { transform: scale(.97); }
@media (hover: hover) { .hp-btn:hover { opacity: .85; } }
</style>
