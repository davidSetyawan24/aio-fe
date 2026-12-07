// Logika murni Tumpuk: balok geser, jatuhin, kepotong. Nggak nyentuh DOM.
export function nextBlock(stack, width) {
  const w = stack[stack.length - 1].w
  return stack.length % 2 === 0 ? { x: 0, w, dir: 1 } : { x: width - w, w, dir: -1 }
}

export function newTower(width) {
  const baseW = Math.min(width * 0.6, 320)
  const stack = [{ x: (width - baseW) / 2, w: baseW }]
  return { width, baseW, stack, cur: nextBlock(stack, width), perfect: 0, score: 0 }
}

export function speedFor(score, width) {
  return (width / 375) * (150 + Math.min(score, 45) * 7)
}

export function moveBlock(cur, dt, speed, width) {
  let x = cur.x + cur.dir * speed * dt
  let dir = cur.dir
  if (x < 0) { x = 0; dir = 1 }
  if (x + cur.w > width) { x = width - cur.w; dir = -1 }
  return { ...cur, x, dir }
}

export function drop(tower) {
  const { cur, stack, width, baseW } = tower
  const top = stack[stack.length - 1]
  const left = Math.max(cur.x, top.x)
  const right = Math.min(cur.x + cur.w, top.x + top.w)
  const overlap = right - left
  if (overlap <= 0) {
    return { tower: { ...tower, cur: null }, outcome: 'miss', fallen: [{ x: cur.x, w: cur.w }] }
  }
  let x = left
  let w = overlap
  let perfect = 0
  let outcome = 'cut'
  let fallen = []
  if (Math.abs(cur.x - top.x) < Math.max(3, width * 0.012)) {
    outcome = 'perfect'
    x = top.x
    w = top.w
    perfect = tower.perfect + 1
    if (perfect >= 3) {
      const g = Math.min(baseW - w, width * 0.05)
      x -= g / 2
      w += g
      x = Math.max(0, Math.min(x, width - w))
    }
  } else if (cur.x < top.x) {
    fallen = [{ x: cur.x, w: top.x - cur.x }]
  } else {
    fallen = [{ x: top.x + top.w, w: cur.x + cur.w - (top.x + top.w) }]
  }
  const newStack = [...stack, { x, w }]
  return {
    tower: { ...tower, stack: newStack, perfect, score: tower.score + 1, cur: nextBlock(newStack, width) },
    outcome,
    fallen,
  }
}

export function rescaleTower(tower, newWidth) {
  const k = newWidth / tower.width
  return {
    ...tower,
    width: newWidth,
    baseW: tower.baseW * k,
    stack: tower.stack.map((b) => ({ x: b.x * k, w: b.w * k })),
    cur: tower.cur ? { ...tower.cur, x: tower.cur.x * k, w: tower.cur.w * k } : null,
  }
}
