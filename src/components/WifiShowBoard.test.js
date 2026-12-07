import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import WifiShowBoard from './WifiShowBoard.vue'

const release = vi.fn()
const request = vi.fn()
let wrappers = []
const show = (wifi) => {
  const w = mount(WifiShowBoard, { props: { wifi }, attachTo: document.body, global: { stubs: { teleport: true } } })
  wrappers.push(w)
  return w
}
const item = { id: 1, label: 'Rumah', ssid: 'Rumah 5G', security: 'wpa', password: 'rahasia123', broken: false }

beforeEach(() => {
  release.mockReset().mockResolvedValue()
  request.mockReset().mockResolvedValue({ release, addEventListener: vi.fn() })
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  delete navigator.wakeLock
})

describe('WifiShowBoard', () => {
  it('nampilin label, ssid, password, petunjuk, qr', () => {
    const w = show(item)
    const t = w.text()
    expect(t).toContain('Rumah')
    expect(t).toContain('Rumah 5G')
    expect(t).toContain('rahasia123')
    expect(t).toContain('Arahin kamera HP ke QR ini')
    expect(w.find('svg').exists()).toBe(true)
  })
  it('password dengan spasi ditampilin apa adanya', () => {
    const pw = ' rumah  kita '
    const w = show({ ...item, password: pw })
    const el = w.find('[data-test="password"]')
    expect(el.element.textContent).toBe(pw)
    expect(el.classes()).toContain('wfs-mono')
  })
  it('nopass', () => {
    const w = show({ ...item, security: 'nopass', password: null })
    expect(w.text()).toContain('Tanpa password')
    expect(w.text()).not.toContain('rahasia123')
  })
  it('klik tutup & Esc emit close', async () => {
    const w = show(item)
    await w.find('[aria-label="Tutup"]').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toHaveLength(2)
  })
  it('Esc diabaikan kalau ion-alert kebuka', () => {
    const w = show(item)
    const a = document.createElement('ion-alert')
    document.body.appendChild(a)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    a.remove()
    expect(w.emitted('close')).toBeUndefined()
  })
  it('wake lock nyala pas mount, lepas pas unmount', async () => {
    const w = show(item)
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
    w.unmount()
    wrappers = []
    expect(release).toHaveBeenCalled()
  })
})
