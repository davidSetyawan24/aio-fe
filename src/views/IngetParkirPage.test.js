import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ApiError } from '@/lib/api.js'
import { setParkingApi } from '@/lib/parking.js'
import { useHomeStore } from '@/stores/home.js'
import IngetParkirPage from './IngetParkirPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: vi.fn(() => true), back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const toastCreate = vi.hoisted(() => vi.fn())
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter, toastController: { create: toastCreate } }))

let api
let wrapper
async function mountIt({ get = null, put } = {}) {
  api = { get: vi.fn(() => Promise.resolve(get)), put: vi.fn(put ?? ((url, body) => Promise.resolve({ note: body.note, parkedAt: '2026-12-07T07:00:00Z' }))), del: vi.fn(() => Promise.resolve(null)) }
  setParkingApi(api)
  const pinia = createPinia()
  setActivePinia(pinia)
  useHomeStore().refresh = vi.fn()
  wrapper = mount(IngetParkirPage, { global: { plugins: [pinia] } })
  await flushPromises()
  return wrapper
}
const input = (w) => w.get('[data-test="input"]')
beforeEach(() => {
  ionRouter.back.mockClear(); ionRouter.navigate.mockClear(); ionRouter.canGoBack.mockReturnValue(true)
  toastCreate.mockReset().mockImplementation(async (o) => ({ present: vi.fn(), opts: o }))
})
afterEach(() => wrapper?.unmount())

describe('IngetParkirPage', () => {
  it('kosong: form kosong, nggak ada kotak atas', async () => {
    const w = await mountIt()
    expect(w.find('[data-test="current"]').exists()).toBe(false)
    expect(input(w).element.value).toBe('')
    expect(w.get('[data-test="count"]').text()).toBe('0/100')
    expect(input(w).attributes('placeholder')).toBe('mis. P3 B12 deket lift')
    expect(w.get('[data-test="save"]').text()).toBe('Simpen')
  })

  it('ada catatan: kotak atas + input keisi + penghitung', async () => {
    const w = await mountIt({ get: { note: 'P3 B12', parkedAt: '2026-12-06T13:10:00Z' } })
    expect(w.get('[data-test="current-note"]').text()).toBe('🅿️ P3 B12')
    expect(w.get('[data-test="current-label"]').text()).toMatch(/^Diparkir /)
    expect(input(w).element.value).toBe('P3 B12')
    expect(w.get('[data-test="count"]').text()).toBe('6/100')
  })

  it('Enter nyimpen (trim), balik, toast sukses', async () => {
    const w = await mountIt()
    await input(w).setValue('  P2 C7  ')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('/parking', { note: 'P2 C7' })
    expect(ionRouter.back).toHaveBeenCalled()
    expect(toastCreate.mock.calls[0][0].message).toBe('Posisi parkir kesimpen.')
  })

  it('nggak ada riwayat: ke Beranda', async () => {
    ionRouter.canGoBack.mockReturnValue(false)
    const w = await mountIt()
    await input(w).setValue('P1')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ionRouter.navigate).toHaveBeenCalledWith('/tabs/home', 'back', 'replace')
  })

  it('spasi doang: pesan tanpa request', async () => {
    const w = await mountIt()
    await input(w).setValue('   ')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[data-test="error"]').text()).toBe('Isi dulu posisi parkirnya.')
    expect(api.put).not.toHaveBeenCalled()
    expect(ionRouter.back).not.toHaveBeenCalled()
  })

  it('422 dari server: pesan di bawah kolom, halaman tetep', async () => {
    const w = await mountIt({ put: () => Promise.reject(new ApiError('Datanya belum bener.', 422, { note: ['Maksimal 100 karakter.'] })) })
    await input(w).setValue('P3')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[data-test="error"]').text()).toBe('Maksimal 100 karakter.')
    expect(ionRouter.back).not.toHaveBeenCalled()
    expect(w.get('[data-test="save"]').text()).toBe('Simpen')
  })

  it('error lain: toast', async () => {
    const w = await mountIt({ put: () => Promise.reject(new ApiError('Nggak bisa nyambung ke server.', 0)) })
    await input(w).setValue('P3')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(toastCreate.mock.calls[0][0].message).toBe('Nggak bisa nyambung ke server.')
    expect(ionRouter.back).not.toHaveBeenCalled()
  })

  it('Udah ambil: kotak atas ilang + DELETE; Batal balikin pakai parkedAt lama', async () => {
    const w = await mountIt({ get: { note: 'P3 B12', parkedAt: '2026-12-06T13:10:00Z' } })
    await w.get('[data-test="take"]').trigger('click')
    await flushPromises()
    expect(api.del).toHaveBeenCalledWith('/parking')
    expect(w.find('[data-test="current"]').exists()).toBe(false)
    await toastCreate.mock.calls[0][0].buttons[0].handler()
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('/parking', { note: 'P3 B12', parkedAt: '2026-12-06T13:10:00Z' })
    expect(w.find('[data-test="current"]').exists()).toBe(true)
    expect(useHomeStore().refresh).toHaveBeenCalled()
  })
})
