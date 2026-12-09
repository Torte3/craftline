import { oneTimeKey } from './keys'
import type { GameState, TaskDef } from './types'
import { addTo, toRecord } from './util'

/** 発明が上げる上限と倍率。クリア済みの状態を組むときにも使う */
export function applyInventionEffects(s: GameState, task: TaskDef): void {
  if (task.raiseGrowCap) {
    const { task: growTask, amount } = task.raiseGrowCap
    s.growCap[growTask] = (s.growCap[growTask] ?? 0) + amount
    s.humanCap += amount
  }
  if (task.addFoodMax) s.foodMax += task.addFoodMax
  if (task.setTravelFactor !== undefined) s.travelFactor = task.setTravelFactor
}

export function applyCompletion(s: GameState, task: TaskDef): void {
  addTo(s.resources, toRecord(task.outputs))
  if (task.buildEquipment) s.equipment[task.buildEquipment] = (s.equipment[task.buildEquipment] ?? 0) + 1
  if (task.growth && (s.grown[task.id] ?? 0) < (s.growCap[task.id] ?? 0)) {
    s.grown[task.id] = (s.grown[task.id] ?? 0) + 1
    s.humans += 1
  }
  if (task.foodGain) s.food = Math.min(s.foodMax, s.food + task.foodGain)
  applyInventionEffects(s, task)
  const key = oneTimeKey(task)
  if (key) s.inventions[key] = true
}
