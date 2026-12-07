import { toastController } from '@ionic/vue'
import { api as defaultApi } from '@/lib/api.js'
import { apiErrorMessage } from '@/lib/passwordChange.js'

export const NOTE_MAX = 100
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

let parkingApi = defaultApi

/** Buat test: ganti penghubung API dengan yang palsu. */
export function setParkingApi(apiLike) {
  parkingApi = apiLike
}

export const fetchParking = () => parkingApi.get('/parking')
export const saveParking = (note, parkedAt) => parkingApi.put('/parking', parkedAt ? { note, parkedAt } : { note })
export const clearParking = () => parkingApi.del('/parking')

/** Tanggal & jam dinding WIB dari satu waktu. */
function wib(date) {
  const d = new Date(date.getTime() + 7 * 3_600_000)
  const p = (n) => String(n).padStart(2, '0')
  return { day: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), dom: d.getUTCDate(), month: d.getUTCMonth(), clock: `${p(d.getUTCHours())}.${p(d.getUTCMinutes())}` }
}

/** "Diparkir 14.05 · 2 jam lalu" (hari WIB sama), "Diparkir kemarin 20.10", "Diparkir 5 Des 20.10". */
export function parkedLabel(parkedAtIso, now = new Date()) {
  const at = new Date(parkedAtIso)
  const a = wib(at)
  const days = Math.round((wib(now).day - a.day) / 86_400_000)
  if (days <= 0) {
    const mins = Math.floor((now.getTime() - at.getTime()) / 60_000)
    const ago = mins < 1 ? 'barusan' : mins < 60 ? `${mins} menit lalu` : `${Math.floor(mins / 60)} jam lalu`
    return `Diparkir ${a.clock} · ${ago}`
  }
  if (days === 1) return `Diparkir kemarin ${a.clock}`
  return `Diparkir ${a.dom} ${MONTHS[a.month]} ${a.clock}`
}

/** Pesan error buat catatan parkir, atau null kalau udah oke. */
export function validateNote(text) {
  const t = (text ?? '').trim()
  if (!t) return 'Isi dulu posisi parkirnya.'
  if (t.length > NOTE_MAX) return `Maksimal ${NOTE_MAX} karakter.`
  return null
}

const toast = async (opts) => (await toastController.create({ duration: 2000, position: 'top', cssClass: 'aio-toast', ...opts })).present()
export const showToast = (message) => toast({ message })

/**
 * "Udah ambil": catatan langsung ilang (`hide`), DELETE jalan di belakang. Gagal → `show` + toast error.
 * Sukses → toast dengan Batal (±5 dtk): PUT lagi dengan waktu parkir lama, lalu `show`. `changed` dipanggil tiap server berubah.
 */
export async function takeParking(parking, { hide, show, changed = () => {} }) {
  hide()
  try {
    await clearParking()
  } catch (err) {
    show()
    await showToast(apiErrorMessage(err))
    return
  }
  changed()
  await toast({
    message: 'Udah dicatet diambil.',
    duration: 5000,
    buttons: [{
      text: 'Batal',
      role: 'cancel',
      handler: async () => {
        try {
          await saveParking(parking.note, parking.parkedAt)
          show()
          changed()
        } catch (err) {
          await showToast(apiErrorMessage(err))
        }
      },
    }],
  })
}
