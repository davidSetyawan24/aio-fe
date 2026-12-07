// Jaga layar tetep nyala selama papan skor kebuka.
export function createWakeLock({ nav = navigator, doc = document } = {}) {
  let active = false
  let listening = false
  let sentinel = null

  async function request() {
    try {
      if (!nav.wakeLock) return
      sentinel = await nav.wakeLock.request('screen')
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
      try { Promise.resolve(s?.release?.()).catch(() => {}) } catch { /* ditelen */ }
    },
  }
}
