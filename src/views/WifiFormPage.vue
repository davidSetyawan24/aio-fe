<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page narrow">
        <PageHeader eyebrow="WiFi" back-to="/tabs/menu/wifi" back-label="WiFi">
          <template v-if="isEdit"><b class="name">{{ original?.label ?? 'WiFi' }}</b>.<br /><span>Ubah WiFi</span></template>
          <template v-else>Tambah WiFi.<br /><span>Buat dipamerin ke tamu</span></template>
        </PageHeader>

        <p v-if="isEdit && wifi.error && !original" class="hint" data-test="load-error">{{ wifi.error }}</p>
        <p v-else-if="isEdit && wifi.loaded && !original" class="hint" data-test="gone">WiFi-nya nggak ketemu.</p>
        <WifiForm v-else-if="!isEdit || original" ref="form" :wifi="original" @saved="goBack" />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { IonContent, IonPage, onIonViewDidEnter, useIonRouter } from '@ionic/vue'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import WifiForm from '@/components/WifiForm.vue'
import { useWifiStore } from '@/stores/wifi.js'

const route = useRoute()
const ionRouter = useIonRouter()
const wifi = useWifiStore()
const form = ref(null)

// Id dibaca SEKALI pas halaman dibikin: Ionic nyimpen halaman ketumpuk tetep hidup, route global bisa pindah ke halaman lain yang juga punya :id.
const pageId = route.params.id ?? null
const isEdit = Boolean(pageId)
const original = computed(() => (pageId ? wifi.byId(pageId) ?? null : null))

onMounted(() => {
  // Buka langsung (refresh) di /:id → daftar belum ada, muat dulu.
  if (isEdit && !wifi.loaded) wifi.load()
})
onIonViewDidEnter(() => form.value?.focusFirst?.())

const goBack = () => (ionRouter.canGoBack() ? ionRouter.back() : ionRouter.navigate('/tabs/menu/wifi', 'back', 'replace'))
</script>

<style scoped>
.narrow { max-width: 620px; }
.name { color: var(--text); font-weight: 800; }
.hint { color: var(--muted); font-size: 13.5px; margin: 10px 6px 0; line-height: 1.45; }
</style>
