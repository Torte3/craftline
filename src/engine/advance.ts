import { advanceExpeditions } from './expeditions'
import { updateDiscoveryAndGates } from './state'
import { finishRunners, startRunners } from './tasks'
import type { Content, GameState } from './types'
import { EPSILON } from './util'

function step(s: GameState, content: Content, dt: number): void {
  startRunners(s, content)
  finishRunners(s, content, dt)
  advanceExpeditions(s, content, dt)
  updateDiscoveryAndGates(s, content)
}

/**
 * seconds ぶん、stepSize ごとに進めた新しい状態を返す。
 * 画面を開いている間もオフラインの間も、時間はこの関数だけで進む。
 */
export function advance(state: GameState, content: Content, seconds: number, stepSize = 0.1): GameState {
  const s = structuredClone(state)
  for (let remaining = seconds; remaining > EPSILON; remaining -= stepSize) {
    step(s, content, Math.min(stepSize, remaining))
  }
  return s
}
