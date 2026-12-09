/** 進捗バー上の位置（%）。終わった瞬間（残り0）は描かない */
export function pipLeft(duration: number, rem: number): number | null {
  if (duration <= 0 || rem <= 1e-9) return null
  return ((duration - rem) / duration) * 100
}
