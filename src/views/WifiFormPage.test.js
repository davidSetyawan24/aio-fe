import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setWifiApi } from '@/stores/wifi.js'
import WifiFormPage from './WifiFormPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const toastCreate = vi.hoisted(() => vi.fn())
vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal()),
  useIonRouter: () => ionRouter,
  toastController: { create: toastCreate },
}))

const rumah = { id: 1, label: 'Rumah', ssid: 'Rumah5G', security: 'wpa', password: 'rahasia123', broken: false }

let api
async function mountPageAt(path) {
  api = {
    get: vi.fn(async () => [rumah]),
    post: vi.fn(async (url, body) => ({ id: 9, password: null, broken: false, ...body })),
    patch: vi.fn(async (url, body) => ({ ...rumah, ...body })),
  }
  setWifiApi(api)
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/tabs/menu/wifi/tambah', component: WifiFormPage },
      { path: '/tabs/menu/wifi/:id', component: WifiFormPage },
    ],
  })
  router.push(path)
  await router.isReady()
  const w = mount(WifiFormPage, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return w
}
function type(w, test, value) {
  const el = w.find(`[data-test="${test}"]`).element
  el.value = value
  el.dispatchEvent(new Event('ionInput'))
}

beforeEach(() => {
  ionRouter.back.mockClear()
  ionRouter.navigate.mockClear()
  toastCreate.mockReset().mockResolvedValue({ present: vi.fn() })
})

describe('WifiFormPage', () => {
  it('/tambah shows an empty form', async () => {
    const w = await mountPageAt('/tabs/menu/wifi/tambah')
    expect(w.find('h1').text()).toContain('Tambah WiFi')
    expect(w.find('[data-test="label"]').element.value).toBeFalsy()
    expect(w.find('[data-test="ssid"]').element.value).toBeFalsy()
  })

  it('/:id fills the form from the list, without the password', async () => {
    const w = await mountPageAt('/tabs/menu/wifi/1')
    expect(api.get).toHaveBeenCalledWith('/wifi')
    expect(w.find('[data-test="label"]').element.value).toBe('Rumah')
    expect(w.find('[data-test="ssid"]').element.value).toBe('Rumah5G')
    expect(w.find('[data-test="password"]').element.value).toBeFalsy()
    expect(w.html()).not.toContain('rahasia123')
  })

  it('tells when the WiFi is gone', async () => {
    const w = await mountPageAt('/tabs/menu/wifi/77')
    expect(w.text()).toContain('WiFi-nya nggak ketemu.')
    expect(w.find('form').exists()).toBe(false)
  })

  it('goes back to the list after saving, with the toast', async () => {
    const w = await mountPageAt('/tabs/menu/wifi/tambah')
    type(w, 'label', 'Kantor')
    type(w, 'ssid', 'Kantor')
    type(w, 'password', 'rahasia123')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(api.post).toHaveBeenCalled()
    expect(ionRouter.back).toHaveBeenCalled()
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ message: 'WiFi kesimpen.' }))
  })
})
