import { runSpin, SPIN_MS, SPIN_MS_REDUCED } from './wheelSpin.js'

function fake() {
  let t = 0
  let queue = []
  return {
    set: (v) => { t = v },
    now: () => t,
    raf: (cb) => { queue.push(cb); return queue.length },
    caf: () => { queue = [] },
    tick: () => { const q = queue; queue = []; q.forEach((cb) => cb()) },
  }
}

describe('runSpin', () => {
  it('konstanta', () => {
    expect(SPIN_MS).toBe(4400)
    expect(SPIN_MS_REDUCED).toBe(1000)
  })

  it('frame 0, tengah, akhir → onFrame terakhir = to, done resolve', async () => {
    const f = fake()
    const frames = []
    const { done } = runSpin({ from: 10, to: 110, duration: 4400, onFrame: (v) => frames.push(v), now: f.now, raf: f.raf, caf: f.caf })
    f.tick()
    f.set(2200); f.tick()
    f.set(4400); f.tick()
    await done
    expect(frames[0]).toBe(10)
    expect(frames[1]).toBeGreaterThan(10)
    expect(frames[1]).toBeLessThan(110)
    expect(frames.at(-1)).toBe(110)
  })

  it('now lompat jauh → langsung to', async () => {
    const f = fake()
    const frames = []
    const { done } = runSpin({ from: 0, to: 50, duration: 4400, onFrame: (v) => frames.push(v), now: f.now, raf: f.raf, caf: f.caf })
    f.tick()
    f.set(99999); f.tick()
    await done
    expect(frames.at(-1)).toBe(50)
  })

  it('finish() di tengah → onFrame(to) + resolve', async () => {
    const f = fake()
    const frames = []
    const s = runSpin({ from: 0, to: 50, duration: 4400, onFrame: (v) => frames.push(v), now: f.now, raf: f.raf, caf: f.caf })
    f.tick()
    s.finish()
    await s.done
    expect(frames.at(-1)).toBe(50)
  })

  it('cancel() → nggak ada onFrame lagi', () => {
    const f = fake()
    const frames = []
    const s = runSpin({ from: 0, to: 50, duration: 4400, onFrame: (v) => frames.push(v), now: f.now, raf: f.raf, caf: f.caf })
    f.tick()
    const n = frames.length
    s.cancel()
    f.set(5000); f.tick()
    expect(frames).toHaveLength(n)
  })
})
