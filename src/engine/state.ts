import { applyInventionEffects } from './effects'
import type { Content, EraDef, GameState } from './types'
import { sumValues } from './util'

/** 状態の形を変えたら上げる。版の違うセーブは読み込まない */
export const SAVE_VERSION = 20

const DEFAULT_RNG_SEED = 0x63726166

export function createInitialState(content: Content): GameState {
  const grown: Record<string, number> = {}
  const growCap: Record<string, number> = {}
  for (const t of content.tasks) {
    if (!t.growth) continue
    growCap[t.id] = t.growth.baseCap
    grown[t.id] = t.growth.initial
  }
  const s: GameState = {
    version: SAVE_VERSION,
    resources: {},
    equipment: Object.fromEntries(content.equipment.map((e) => [e.id, 0])),
    humans: sumValues(grown),
    humanCap: sumValues(growCap),
    grown,
    growCap,
    inventions: {},
    nextRunnerId: 0,
    food: content.start.food,
    foodMax: content.start.foodMax,
    jobs: [],
    taskGuards: {},
    archivedTasks: {},
    archivedModes: {},
    discovered: {},
    expeditions: [],
    nextExpeditionId: 0,
    rngSeed: DEFAULT_RNG_SEED,
    travelFactor: 1,
    lastTimestamp: 0,
    gatesCleared: 0,
  }
  updateDiscoveryAndGates(s, content)
  return s
}

export function updateDiscoveryAndGates(s: GameState, content: Content): void {
  // タスクの解放条件（explorable）が解放済みの地点を見るので、地点を先に判定する
  for (const node of content.nodes) if (!s.discovered[node.id] && node.unlock(s, content)) s.discovered[node.id] = true
  for (const task of content.tasks) if (!s.discovered[task.id] && task.unlock(s, content)) s.discovered[task.id] = true
  while (s.gatesCleared < content.gates.length && gateMet(s, content.gates[s.gatesCleared])) s.gatesCleared++
}

function gateMet(s: GameState, gate: Content['gates'][number]): boolean {
  const have = 'resource' in gate ? s.resources[gate.resource] : s.equipment[gate.equipment]
  return (have ?? 0) >= gate.amount
}

const CLEARED_STARTER_RESOURCES: Record<string, number> = { branch: 10, stone: 10, fiber: 10, wood: 10, rope: 5 }
const CLEARED_EQUIPMENT_COUNT = 3

/**
 * eraDefs[0..uptoIndex] をクリアした直後の状態（時代ジャンプ用）。
 * 発明・道具・人口枠は引き継ぎ、資源はわずかな初期分だけにする。
 */
export function createClearedState(content: Content, eraDefs: EraDef[], uptoIndex: number): GameState {
  const s = createInitialState(content)
  for (const era of eraDefs.slice(0, uptoIndex + 1)) {
    for (const t of era.tasks) {
      s.discovered[t.id] = true
      if (!t.invention) continue
      s.inventions[t.invention] = true
      applyInventionEffects(s, t)
    }
    for (const n of era.nodes ?? []) s.discovered[n.id] = true
    for (const e of era.equipment) s.equipment[e.id] = CLEARED_EQUIPMENT_COUNT
  }
  for (const id in s.growCap) s.grown[id] = s.growCap[id]
  s.humans = sumValues(s.grown)
  s.gatesCleared = uptoIndex + 1
  s.food = s.foodMax
  s.resources = { ...CLEARED_STARTER_RESOURCES }
  updateDiscoveryAndGates(s, content)
  return s
}
