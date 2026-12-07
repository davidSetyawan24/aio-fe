import { createWakeLock } from './wakeLock.js'

function fakeDoc() {
  const doc = new EventTarget()
  doc.visibilityState = 'visible'
  return doc
}
function fakeNav() {
  const release = vi.fn(() => Promise.resolve())
  const request = vi.fn(() => Promise.resolve({ release }))
  return { nav: { wakeLock: { request } }, request, release }
}
const tick = () => new Promise((r) => setTimeout(r, 0))

describe('createWakeLock', () => {
  it('nggak ada wakeLock -> start tetep resolve', async () => {
    const wl = createWakeLock({ nav: {}, doc: fakeDoc() })
    await expect(wl.start()).resolves.toBeUndefined()
  })

  it('request pas start, ulang pas visible, berhenti abis stop', async () => {
    const doc = fakeDoc()
    const { nav, request, release } = fakeNav()
    const wl = createWakeLock({ nav, doc })
    await wl.start()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith('screen')
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    await tick()
    expect(request).toHaveBeenCalledTimes(2)
    wl.stop()
    expect(release).toHaveBeenCalled()
    doc.dispatchEvent(new Event('visibilitychange'))
    await tick()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('request reject -> start tetep resolve', async () => {
    const nav = { wakeLock: { request: vi.fn(() => Promise.reject(new Error('no'))) } }
    const wl = createWakeLock({ nav, doc: fakeDoc() })
    await expect(wl.start()).resolves.toBeUndefined()
  })

  it('start dua kali nggak dobel listener', async () => {
    const doc = fakeDoc()
    const { nav, request } = fakeNav()
    const wl = createWakeLock({ nav, doc })
    await wl.start()
    await wl.start()
    doc.dispatchEvent(new Event('visibilitychange'))
    await tick()
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('stop sebelum request selesai -> kunci telat dilepas', async () => {
    const release = vi.fn(() => Promise.resolve())
    let resolve
    const request = vi.fn(() => new Promise((r) => { resolve = r }))
    const wl = createWakeLock({ nav: { wakeLock: { request } }, doc: fakeDoc() })
    const p = wl.start()
    wl.stop()
    resolve({ release })
    await p
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('kunci kedua melepas kunci sebelumnya', async () => {
    const releases = []
    const request = vi.fn(() => {
      const release = vi.fn(() => Promise.resolve())
      releases.push(release)
      return Promise.resolve({ release })
    })
    const wl = createWakeLock({ nav: { wakeLock: { request } }, doc: fakeDoc() })
    await wl.start()
    await wl.start()
    expect(releases[0]).toHaveBeenCalledTimes(1)
    expect(releases[1]).not.toHaveBeenCalled()
    wl.stop()
    expect(releases[1]).toHaveBeenCalledTimes(1)
  })

  it('visibilitychange saat hidden nggak request', async () => {
    const doc = fakeDoc()
    const { nav, request } = fakeNav()
    const wl = createWakeLock({ nav, doc })
    await wl.start()
    doc.visibilityState = 'hidden'
    doc.dispatchEvent(new Event('visibilitychange'))
    await tick()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('ensure: aktif tanpa sentinel -> request', async () => {
    const request = vi.fn()
      .mockRejectedValueOnce(new Error('no'))
      .mockResolvedValue({ release: vi.fn(() => Promise.resolve()) })
    const nav = { wakeLock: { request } }
    const wl = createWakeLock({ nav, doc: fakeDoc() })
    await wl.start()
    wl.ensure()
    await tick()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('ensure: sentinel masih dipegang -> nggak request', async () => {
    const { nav, request } = fakeNav()
    const wl = createWakeLock({ nav, doc: fakeDoc() })
    await wl.start()
    wl.ensure()
    await tick()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('ensure: sentinel udah dilepas browser (released) -> request lagi', async () => {
    const request = vi.fn(() => Promise.resolve({ released: true, release: vi.fn(() => Promise.resolve()) }))
    const wl = createWakeLock({ nav: { wakeLock: { request } }, doc: fakeDoc() })
    await wl.start()
    wl.ensure()
    await tick()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('ensure: abis event release -> request lagi', async () => {
    const sentinels = []
    const request = vi.fn(() => {
      const s = new EventTarget()
      s.release = vi.fn(() => Promise.resolve())
      sentinels.push(s)
      return Promise.resolve(s)
    })
    const wl = createWakeLock({ nav: { wakeLock: { request } }, doc: fakeDoc() })
    await wl.start()
    wl.ensure()
    expect(request).toHaveBeenCalledTimes(1)
    sentinels[0].dispatchEvent(new Event('release'))
    wl.ensure()
    await tick()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('ensure: abis stop -> nggak request', async () => {
    const { nav, request } = fakeNav()
    const wl = createWakeLock({ nav, doc: fakeDoc() })
    await wl.start()
    wl.stop()
    wl.ensure()
    await tick()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('ensure: request lagi jalan -> nggak dobel', async () => {
    let resolve
    const request = vi.fn(() => new Promise((r) => { resolve = r }))
    const wl = createWakeLock({ nav: { wakeLock: { request } }, doc: fakeDoc() })
    const p = wl.start()
    wl.ensure()
    wl.ensure()
    expect(request).toHaveBeenCalledTimes(1)
    resolve({ release: vi.fn(() => Promise.resolve()) })
    await p
  })
})
