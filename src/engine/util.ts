import type { Amounts, GameState } from './types'

/** 浮動小数の残り時間を 0 とみなす幅 */
export const EPSILON = 1e-9

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))

export const sumValues = (m: Record<string, number>): number => Object.values(m).reduce((a, b) => a + b, 0)

export function toRecord(amounts: Amounts | undefined, times = 1): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(amounts ?? {})) out[id] = (n ?? 0) * times
  return out
}

export function addTo(target: Record<string, number>, amounts: Record<string, number>, sign: 1 | -1 = 1): void {
  for (const [id, n] of Object.entries(amounts)) target[id] = (target[id] ?? 0) + sign * n
}

export const hasAll = (have: Record<string, number>, need: Record<string, number>): boolean =>
  Object.entries(need).every(([id, n]) => (have[id] ?? 0) >= n)

/** 状態の写しに recipe を当てて返す。コマンドはすべてこの形で状態を変える */
export function update(state: GameState, recipe: (s: GameState) => void): GameState {
  const s = structuredClone(state)
  recipe(s)
  return s
}
