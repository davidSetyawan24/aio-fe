import { defineStore } from 'pinia'
import { api as defaultApi } from '@/lib/api.js'
import { apiErrorMessage } from '@/lib/passwordChange.js'

let wifiApi = defaultApi

/** Buat test: ganti penghubung API dengan yang palsu. */
export function setWifiApi(apiLike) {
  wifiApi = apiLike
}

// api.js cuma ngasih `data`; pesan sukses dari BE tetap (kontrak) jadi ditaruh di sini.
const SAVED = 'WiFi kesimpen.'
const DELETED = 'WiFi dihapus.'

/** Daftar WiFi buat QR tamu. Password udah didekripsi BE; cuma dipegang di memori. */
export const useWifiStore = defineStore('wifi', {
  state: () => ({ items: [], loaded: false, error: '' }),

  getters: {
    byId: (state) => (id) => state.items.find((w) => w.id === Number(id)),
  },

  actions: {
    async load() {
      try {
        this.items = await wifiApi.get('/wifi')
        this.loaded = true
        this.error = ''
      } catch (err) {
        this.error = apiErrorMessage(err)
      }
    },

    async create(body) {
      const data = await wifiApi.post('/wifi', body)
      this.items = [...this.items, data]
      return { data, message: SAVED }
    },

    async update(id, body) {
      const data = await wifiApi.patch(`/wifi/${id}`, body)
      this.items = this.items.map((w) => (w.id === Number(id) ? data : w))
      return { data, message: SAVED }
    },

    async remove(id) {
      await wifiApi.del(`/wifi/${id}`)
      this.items = this.items.filter((w) => w.id !== Number(id))
      return { data: null, message: DELETED }
    },
  },
})
