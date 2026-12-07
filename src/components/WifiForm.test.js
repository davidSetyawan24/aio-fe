import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ApiError } from '@/lib/api.js'
import { setWifiApi } from '@/stores/wifi.js'
import WifiForm from './WifiForm.vue'

const toastCreate = vi.hoisted(() => vi.fn())
vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal()),
  toastController: { create: toastCreate },
}))

const rumah = { id: 1, label: 'Rumah', ssid: 'Rumah5G', security: 'wpa', password: 'rahasia123', broken: false }
let api
function mountForm(wifi = null, apiOverrides = {}) {
  api = {
    get: vi.fn(async () => [rumah]),
    post: vi.fn(async (url, body) => ({ id: 9, password: null, broken: false, ...body })),
    patch: vi.fn(async (url, body) => ({ ...rumah, ...body })),
    del: vi.fn(async () => null),
    ...apiOverrides,
  }
  setWifiApi(api)
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(WifiForm, { props: { wifi }, global: { plugins: [pinia] } })
}
function type(w, test, value) {
  const el = w.find(`[data-test="${test}"]`).element
  el.value = value
  el.dispatchEvent(new Event('ionInput'))
}
const save = async (w) => {
  await w.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => toastCreate.mockReset().mockResolvedValue({ present: vi.fn() }))

describe('WifiForm', () => {
  it('shows an empty form with the labels and WPA picked', () => {
    const w = mountForm()
    expect(w.find('[data-test="label"]').element.placeholder).toBe('mis. Rumah')
    expect(w.find('[data-test="ssid"]').element.placeholder).toBe('Persis kayak di router')
    expect(w.findAll('[data-test^="sec-"]').map((b) => b.text())).toEqual(['WPA/WPA2/WPA3', 'WEP', 'Tanpa password'])
    expect(w.find('[data-test="sec-wpa"]').classes()).toContain('on')
    expect(w.find('[data-test="save"]').text()).toContain('Simpen')
  })

  it('refuses an empty label without a request', async () => {
    const w = mountForm()
    await save(w)
    expect(w.find('[data-test="err-label"]').text()).toBe('Isi dulu labelnya.')
    expect(w.find('[data-test="err-ssid"]').text()).toBe('Isi dulu nama WiFi-nya.')
    expect(w.find('[data-test="err-password"]').text()).toBe('Isi dulu password-nya.')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('hides the password and sends no password for "Tanpa password"', async () => {
    const w = mountForm()
    type(w, 'label', 'Tamu')
    type(w, 'ssid', 'Tamu')
    await w.find('[data-test="sec-nopass"]').trigger('click')
    expect(w.find('[data-test="password"]').exists()).toBe(false)
    await save(w)
    expect(api.post).toHaveBeenCalledWith('/wifi', { label: 'Tamu', ssid: 'Tamu', security: 'nopass' })
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ message: 'WiFi kesimpen.' }))
    expect(w.emitted('saved')).toHaveLength(1)
  })

  it('creates with a password and can reveal it', async () => {
    const w = mountForm()
    type(w, 'label', 'Rumah')
    type(w, 'ssid', 'Rumah;5G')
    type(w, 'password', 'rahasia123')
    expect(w.find('[data-test="password"]').element.type).toBe('password')
    await w.find('[data-test="pw-toggle"]').trigger('click')
    expect(w.find('[data-test="password"]').element.type).toBe('text')
    expect(w.find('[data-test="pw-toggle"]').text()).toBe('Tutup')
    await save(w)
    expect(api.post).toHaveBeenCalledWith('/wifi', { label: 'Rumah', ssid: 'Rumah;5G', security: 'wpa', password: 'rahasia123' })
  })

  it('on edit, fills the fields but never the old password, and sends no password when untouched', async () => {
    const w = mountForm(rumah)
    expect(w.find('[data-test="label"]').element.value).toBe('Rumah')
    expect(w.find('[data-test="ssid"]').element.value).toBe('Rumah5G')
    expect(w.find('[data-test="password"]').element.value).toBeFalsy()
    expect(w.find('[data-test="password"]').element.placeholder).toBe('Kosongin kalau nggak diganti')
    expect(w.html()).not.toContain('rahasia123')
    type(w, 'label', 'Rumah lantai 1')
    await save(w)
    expect(api.patch).toHaveBeenCalledWith('/wifi/1', { label: 'Rumah lantai 1', ssid: 'Rumah5G', security: 'wpa' })
  })

  it('demands a new password when the security changes on edit', async () => {
    const w = mountForm(rumah)
    await w.find('[data-test="sec-wep"]').trigger('click')
    await save(w)
    expect(w.find('[data-test="err-password"]').text()).toBe('Isi dulu password-nya.')
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('demands a password when fixing an unreadable one', async () => {
    const w = mountForm({ ...rumah, password: null, broken: true })
    await save(w)
    expect(w.find('[data-test="err-password"]').text()).toBe('Isi dulu password-nya.')
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('shows server field errors under the field', async () => {
    const w = mountForm(null, { post: vi.fn(async () => { throw new ApiError('Cek lagi isiannya.', 422, { ssid: ['Maksimal 32 karakter.'] }) }) })
    type(w, 'label', 'Rumah')
    type(w, 'ssid', 'x')
    type(w, 'password', 'rahasia123')
    await save(w)
    expect(w.find('[data-test="err-ssid"]').text()).toBe('Maksimal 32 karakter.')
    expect(w.emitted('saved')).toBeFalsy()
  })

  it('still finishes when the toast fails after a successful save', async () => {
    toastCreate.mockResolvedValue({ present: vi.fn(async () => { throw new Error('toast rusak') }) })
    const w = mountForm()
    type(w, 'label', 'Rumah')
    type(w, 'ssid', 'x')
    type(w, 'password', 'rahasia123')
    await save(w)
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(w.emitted('saved')).toHaveLength(1)
    expect(w.find('[data-test="err-password"]').exists()).toBe(false)
  })

  it('toasts an error that has no field', async () => {
    const w = mountForm(null, { post: vi.fn(async () => { throw new ApiError('Maksimal 20 WiFi.', 422) }) })
    type(w, 'label', 'Rumah')
    type(w, 'ssid', 'x')
    type(w, 'password', 'rahasia123')
    await save(w)
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ message: 'Maksimal 20 WiFi.' }))
  })
})
