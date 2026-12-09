/** mulberry32 の1回分。種から [0, 1) の値を返す */
export function random01(seed: number): number {
  const s = (seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** 2つの数から種を作る。チームの数や順番が変わっても、ほかのチームの抽選結果は変わらない */
export function hashSeed(base: number, id: number): number {
  let h = (base ^ Math.imul(id, 0x9e3779b9)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return (h ^ (h >>> 16)) >>> 0 || 1
}
