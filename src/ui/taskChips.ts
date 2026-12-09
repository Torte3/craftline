import { growthHeadroom, type GameState, type TaskDef } from '../engine'
import { equipmentName, resourceName, travelFactorLabel } from './labels'

export interface ChipData {
  label: string
  ok: boolean
}

const amount = (s: GameState, id: string) => Math.floor(s.resources[id] ?? 0)

export function inputChips(t: TaskDef, s: GameState): ChipData[] {
  return Object.entries(t.inputs ?? {}).map(([id, n]) => ({
    label: `${resourceName(id)} ${amount(s, id)}/${n}`,
    ok: amount(s, id) >= (n ?? 0),
  }))
}

export function outputChips(t: TaskDef, s: GameState): ChipData[] {
  const labels = Object.entries(t.outputs ?? {}).map(([id, n]) => `${resourceName(id)} ${amount(s, id)} (+${n})`)
  if (t.buildEquipment) labels.push(`🛠${equipmentName(t.buildEquipment)} ${s.equipment[t.buildEquipment] ?? 0} (+1)`)
  if (t.addFoodMax) labels.push(`🔥食料上限 ${s.foodMax} (+${t.addFoodMax})`)
  if (t.raiseGrowCap) labels.push(`👥人口上限 ${s.humanCap} (+${t.raiseGrowCap.amount})`)
  if (t.setTravelFactor !== undefined) labels.push(`🗺${travelFactorLabel(t.setTravelFactor)}`)
  if (t.foodGain) labels.push(`🔥食料 ${Math.floor(s.food)} (+${t.foodGain})`)
  const chips = labels.map((label) => ({ label, ok: true }))
  if (t.growth) chips.push({ label: `👤人手 ${s.humans} (+1)`, ok: !isAtGrowthCap(s, t) })
  return chips
}

export const isAtGrowthCap = (s: GameState, t: TaskDef): boolean =>
  growthHeadroom(s, s.jobs.find((j) => j.taskId === t.id), t) < 1
