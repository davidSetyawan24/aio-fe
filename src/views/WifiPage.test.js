import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { setWifiApi } from '@/stores/wifi.js'
import { ApiError } from '@/lib/api.js'
import WifiShowBoard from '@/components/WifiShowBoard.vue'
import WifiPage from './WifiPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const toastCreate = vi.hoisted(() => vi.fn())
const alertObj = vi.hoisted(() => ({ present: vi.fn(), onDidDismiss: vi.fn() }))
const alertCreate = vi.hoisted(() => vi.fn())
vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal()),
  useIonRouter: () => ionRouter,
  toastController: { create: toastCreate },
  alertController: { create: alertCreate },
  onIonViewWillEnter: (fn) => fn(),
}))

const rumah = { id: 1, label: 'Rumah', ssid: 'Rumah5G', security: 'wpa', password: 'rahasia123', broken: false }
const tamu = { id: 2, label: 'Tamu', ssid: 'Tamu Open', security: 'nopass', password: null, broken: false }
const rusak = { id: 3, label: 'Kantor', ssid: 'Kantor', security: 'wpa', password: null, broken: true }

let api
async function mountPage(list = [rumah, tamu], apiOverrides = {}) {
  api = { get: vi.fn(async () => list), del: vi.fn(async () => null), post: vi.fn(), patch: vi.fn(), ...apiOverrides }
  setWifiApi(api)
  const pinia = createPinia()
  setActivePinia(pinia)
  const w = mount(WifiPage, { global: { plugins: [pinia], stubs: { teleport: true, WifiShowBoard: true } } })
  await flushPromises()
  return w
}

beforeEach(() => {
  ionRouter.push.mockClear()
  window.matchMedia = undefined
  toastCreate.mockReset().mockResolvedValue({ present: vi.fn() })
  alertObj.onDidDismiss.mockReset().mockResolvedValue({ role: 'destructive' })
  alertCreate.mockReset().mockResolvedValue(alertObj)
})

describe('WifiPage', () => {
  it('has the title and subtitle', async () => {
    const w = await mountPage()
    expect(w.find('h1').text()).toContain('WiFi')
    expect(w.text()).toContain('Sodorin HP, tamu tinggal scan.')
  })

  it('shows the empty state with an add button', async () => {
    const w = await mountPage([])
    expect(w.text()).toContain('Belum ada WiFi.')
    expect(w.text()).toContain('Tambahin WiFi rumah biar tamu tinggal scan.')
    await w.find('[data-test="empty-add"]').trigger('click')
    expect(ionRouter.push).toHaveBeenCalledWith('/tabs/menu/wifi/tambah')
  })

  it('shows the load error with a retry', async () => {
    const get = vi.fn().mockRejectedValueOnce(new ApiError('WiFi belum disetel di server.', 503)).mockResolvedValue([rumah])
    const w = await mountPage([], { get })
    expect(w.text()).toContain('WiFi belum disetel di server.')
    await w.find('[data-test="retry"]').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-test="card"]')).toHaveLength(1)
  })

  it('lists cards with label, ssid and lock, and never prints the password', async () => {
    const w = await mountPage()
    const cards = w.findAll('[data-test="card"]')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('Rumah')
    expect(cards[0].text()).toContain('Rumah5G')
    expect(cards[0].text()).toContain('🔒')
    expect(cards[1].text()).toContain('Tanpa password')
    expect(w.html()).not.toContain('rahasia123')
  })

  it('opens the QR board when a card is tapped', async () => {
    const w = await mountPage()
    expect(w.findComponent(WifiShowBoard).exists()).toBe(false)
    await w.findAll('[data-test="card"]')[0].trigger('click')
    const board = w.findComponent(WifiShowBoard)
    expect(board.exists()).toBe(true)
    expect(board.props('wifi').id).toBe(1)
    board.vm.$emit('close')
    await flushPromises()
    expect(w.findComponent(WifiShowBoard).exists()).toBe(false)
  })

  it('an unreadable item says so and opens the form instead of the QR', async () => {
    const w = await mountPage([rusak])
    expect(w.text()).toContain('Password-nya nggak kebaca. Ubah dulu ya.')
    await w.find('[data-test="card"]').trigger('click')
    expect(w.findComponent(WifiShowBoard).exists()).toBe(false)
    expect(ionRouter.push).toHaveBeenCalledWith('/tabs/menu/wifi/3')
  })

  it('Ubah goes to the form without opening the QR', async () => {
    const w = await mountPage()
    await w.find('[data-test="edit-1"]').trigger('click')
    expect(ionRouter.push).toHaveBeenCalledWith('/tabs/menu/wifi/1')
    expect(w.findComponent(WifiShowBoard).exists()).toBe(false)
  })

  it('asks before deleting, then deletes and toasts', async () => {
    const w = await mountPage()
    await w.find('[data-test="del-1"]').trigger('click')
    await flushPromises()
    expect(alertCreate).toHaveBeenCalledWith(expect.objectContaining({
      header: 'Hapus WiFi Rumah?',
      buttons: [{ text: 'Batal', role: 'cancel' }, { text: 'Hapus', role: 'destructive' }],
    }))
    expect(api.del).toHaveBeenCalledWith('/wifi/1')
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ message: 'WiFi dihapus.' }))
    expect(w.findAll('[data-test="card"]')).toHaveLength(1)
    expect(w.findComponent(WifiShowBoard).exists()).toBe(false)
  })

  it('does nothing when the confirm is cancelled', async () => {
    alertObj.onDidDismiss.mockResolvedValue({ role: 'cancel' })
    const w = await mountPage()
    await w.find('[data-test="del-1"]').trigger('click')
    await flushPromises()
    expect(api.del).not.toHaveBeenCalled()
  })

  it('while saving, the scrim and the X do not close the panel', async () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const w = await mountPage([rumah], { post: vi.fn(() => new Promise(() => {})) })
    await w.find('[data-test="pc-add"]').trigger('click')
    await flushPromises()
    for (const [test, value] of [['label', 'Kantor'], ['ssid', 'Kantor'], ['password', 'rahasia123']]) {
      const el = w.find(`[data-test="panel"] [data-test="${test}"]`).element
      el.value = value
      el.dispatchEvent(new Event('ionInput'))
    }
    await w.find('[data-test="panel"] form').trigger('submit')
    await flushPromises()
    await w.find('[data-test="scrim"]').trigger('click')
    await w.find('[data-test="panel-x"]').trigger('click')
    expect(w.find('[data-test="panel"]').classes()).toContain('show')
  })

  it('on wide screens Ubah opens the side panel instead of a route', async () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const w = await mountPage()
    await w.find('[data-test="edit-1"]').trigger('click')
    await flushPromises()
    expect(ionRouter.push).not.toHaveBeenCalled()
    expect(w.find('[data-test="panel"]').classes()).toContain('show')
    expect(w.find('[data-test="panel"] form').exists()).toBe(true)
  })
})
