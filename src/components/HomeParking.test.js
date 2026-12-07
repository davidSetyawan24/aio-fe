import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { setParkingApi } from '@/lib/parking.js'
import { setHomeApi, useHomeStore } from '@/stores/home.js'
import HomeParking from './HomeParking.vue'

const ionRouter = vi.hoisted(() => ({ push: vi.fn() }))
const toastCreate = vi.hoisted(() => vi.fn())
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter, toastController: { create: toastCreate } }))

const parking = { note: 'P3 B12 deket lift', parkedAt: '2026-12-06T13:10:00Z' }
let api
let wrapper
function mountIt(del = () => Promise.resolve(null)) {
  api = { get: vi.fn(), put: vi.fn(() => Promise.resolve({})), del: vi.fn(del) }
  setParkingApi(api)
  setHomeApi(api)
  const pinia = createPinia()
  setActivePinia(pinia)
  useHomeStore().refresh = vi.fn()
  wrapper = mount(HomeParking, { props: { parking }, global: { plugins: [pinia] } })
  return wrapper
}
beforeEach(() => {
  ionRouter.push.mockClear()
  toastCreate.mockReset().mockImplementation(async (o) => ({ present: vi.fn(), opts: o }))
})
afterEach(() => wrapper?.unmount())

describe('HomeParking', () => {
  it('nampilin catatan + label, tap teks buka halamannya', async () => {
    const w = mountIt()
    expect(w.find('[data-test="hp-note"]').text()).toBe('🅿️ P3 B12 deket lift')
    expect(w.find('[data-test="hp-label"]').text()).toMatch(/^Diparkir /)
    await w.find('[data-test="hp-open"]').trigger('click')
    expect(ionRouter.push).toHaveBeenCalledWith('/tabs/menu/inget-parkir')
  })

  it('Udah ambil: kartu ilang, DELETE jalan, toast + Batal, Home dimuat ulang', async () => {
    const w = mountIt()
    await w.find('[data-test="hp-take"]').trigger('click')
    await flushPromises()
    expect(api.del).toHaveBeenCalledWith('/parking')
    expect(w.find('[data-test="home-parking"]').exists()).toBe(false)
    const opts = toastCreate.mock.calls[0][0]
    expect(opts.message).toBe('Udah dicatet diambil.')
    expect(opts.buttons[0].text).toBe('Batal')
    expect(useHomeStore().refresh).toHaveBeenCalled()
  })

  it('Batal: PUT dengan parkedAt lama, kartu muncul lagi', async () => {
    const w = mountIt()
    await w.find('[data-test="hp-take"]').trigger('click')
    await flushPromises()
    await toastCreate.mock.calls[0][0].buttons[0].handler()
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('/parking', { note: 'P3 B12 deket lift', parkedAt: '2026-12-06T13:10:00Z' })
    expect(w.find('[data-test="home-parking"]').exists()).toBe(true)
  })

  it('DELETE gagal: kartu muncul lagi + toast error', async () => {
    const w = mountIt(() => Promise.reject(new Error('Nggak bisa nyambung ke server.')))
    await w.find('[data-test="hp-take"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="home-parking"]').exists()).toBe(true)
    expect(toastCreate.mock.calls[0][0].message).toBe('Nggak bisa nyambung ke server.')
  })

  it('nggak ada catatan: nggak render', () => {
    const w = mountIt()
    return w.setProps({ parking: null }).then(() => expect(w.find('[data-test="home-parking"]').exists()).toBe(false))
  })
})
