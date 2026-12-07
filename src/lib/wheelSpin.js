import { easeOutQuart } from './wheel.js'

export const SPIN_MS = 4400
export const SPIN_MS_REDUCED = 1000

/** Puter dari `from` ke `to`; waktu dibaca dari now() jadi balik dari background langsung lompat ke akhir. */
export function runSpin({
  from, to, duration, onFrame,
  now = () => performance.now(),
  raf = (cb) => requestAnimationFrame(cb),
  caf = (id) => cancelAnimationFrame(id),
}) {
  const start = now()
  let handle = null
  let over = false
  let resolveDone
  const done = new Promise((r) => { resolveDone = r })

  const end = () => {
    over = true
    onFrame(to)
    resolveDone()
  }
  const step = () => {
    if (over) return
    const t = Math.min(1, (now() - start) / duration)
    if (t >= 1) return end()
    onFrame(from + (to - from) * easeOutQuart(t))
    handle = raf(step)
  }
  handle = raf(step)

  return {
    done,
    finish() {
      if (over) return
      if (handle != null) caf(handle)
      end()
    },
    cancel() {
      if (over) return
      over = true
      if (handle != null) caf(handle)
    },
  }
}
