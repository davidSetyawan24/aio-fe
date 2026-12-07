import { createPinia, setActivePinia } from 'pinia'
import { ApiError } from '@/lib/api.js'
import { setWifiApi, useWifiStore } from './wifi.js'

const rumah = { id: 1, label: 'Rumah', ssid: 'Rumah5G', security: 'wpa', password: 'rahasia123', broken: false }
const tamu = { id: 2, label: 'Tamu', ssid: 'Tamu', security: 'nopass', password: null, broken: false }

function fakeApi(overrides = {}) {
  return {
    get: vi.fn(async () => [rumah, tamu]),
    post: vi.fn(async (url, body) => ({ id: 9, password: body.password ?? null, broken: false, ...body })),
    patch: vi.fn(async (url, body) => ({ ...rumah, ...body })),
    del: vi.fn(async () => null),
    ...overrides,
  }
}

beforeEach(() => setActivePinia(createPinia()))

describe('wifi store', () => {
  it('loads the list', async () => {
    const api = fakeApi()
    setWifiApi(api)
    const store = useWifiStore()
    await store.load()
    expect(api.get).toHaveBeenCalledWith('/wifi')
    expect(store.items).toEqual([rumah, tamu])
    expect(store.loaded).toBe(true)
    expect(store.error).toBe('')
    expect(store.byId('2')).toEqual(tamu)
  })

  it('keeps the error message when loading fails', async () => {
    setWifiApi(fakeApi({ get: vi.fn(async () => { throw new ApiError('WiFi belum disetel di server.', 503) }) }))
    const store = useWifiStore()
    await store.load()
    expect(store.error).toBe('WiFi belum disetel di server.')
    expect(store.loaded).toBe(false)
  })

  it('creates and appends, giving back data and message', async () => {
    const api = fakeApi()
    setWifiApi(api)
    const store = useWifiStore()
    await store.load()
    const res = await store.create({ label: 'Kantor', ssid: 'K', security: 'wpa', password: 'abcdefgh' })
    expect(api.post).toHaveBeenCalledWith('/wifi', { label: 'Kantor', ssid: 'K', security: 'wpa', password: 'abcdefgh' })
    expect(res.message).toBe('WiFi kesimpen.')
    expect(res.data.id).toBe(9)
    expect(store.items.map((i) => i.id)).toEqual([1, 2, 9])
  })

  it('updates in place', async () => {
    const api = fakeApi()
    setWifiApi(api)
    const store = useWifiStore()
    await store.load()
    const res = await store.update(1, { label: 'Rumah baru', ssid: 'Rumah5G', security: 'wpa' })
    expect(api.patch).toHaveBeenCalledWith('/wifi/1', { label: 'Rumah baru', ssid: 'Rumah5G', security: 'wpa' })
    expect(res.message).toBe('WiFi kesimpen.')
    expect(store.items[0].label).toBe('Rumah baru')
    expect(store.items).toHaveLength(2)
  })

  it('removes', async () => {
    const api = fakeApi()
    setWifiApi(api)
    const store = useWifiStore()
    await store.load()
    const res = await store.remove(1)
    expect(api.del).toHaveBeenCalledWith('/wifi/1')
    expect(res.message).toBe('WiFi dihapus.')
    expect(store.items.map((i) => i.id)).toEqual([2])
  })

  it('does not change the list when a write fails', async () => {
    setWifiApi(fakeApi({ del: vi.fn(async () => { throw new ApiError('Gagal', 500) }) }))
    const store = useWifiStore()
    await store.load()
    await expect(store.remove(1)).rejects.toThrow('Gagal')
    expect(store.items).toHaveLength(2)
  })
})
