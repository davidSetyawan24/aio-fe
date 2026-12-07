// Jaga layar tetep nyala selama papan skor kebuka.
export function createWakeLock({ nav = navigator, doc = document } = {}) {
  let active = false
  let listening = false
  let sentinel = null

  function releaseLock(s) {
    try { Promise.resolve(s?.release?.()).catch(() => {}) } catch { /* ditelen */ }
  }

  async function request() {
    try {
      if (!nav.wakeLock) return
      const s = await nav.wakeLock.request('screen')
      if (!active) { releaseLock(s); return }
      const prev = sentinel
      sentinel = s
      if (prev && prev !== s) releaseLock(prev)
    } catch { /* ditolak / nggak didukung: diem */ }
  }

  function onVisible() {
    if (active && doc.visibilityState === 'visible') request()
  }

  return {
    async start() {
      active = true
      if (!listening) {
        doc.addEventListener('visibilitychange', onVisible)
        listening = true
      }
      await request()
    },
    stop() {
      active = false
      if (listening) {
        doc.removeEventListener('visibilitychange', onVisible)
        listening = false
      }
      const s = sentinel
      sentinel = null
      releaseLock(s)
    },
  }
}
