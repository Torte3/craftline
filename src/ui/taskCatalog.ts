import { oneTimeKey, type Amounts, type GameState, type TaskDef } from '../engine'
import { content } from '../store'
import { itemName } from './labels'

export type TaskCategory = 'produce_material' | 'produce_tool' | 'produce_facility' | 'consume' | 'research'

export const TASK_CATEGORIES: { id: TaskCategory; label: string }[] = [
  { id: 'produce_material', label: '生産（素材）' },
  { id: 'produce_tool', label: '生産（道具）' },
  { id: 'produce_facility', label: '生産（施設）' },
  { id: 'consume', label: '消費' },
  { id: 'research', label: '研究・発明' },
]

/** 派遣に持っていく道具。どの派遣にも使わない設備は、拠点に置く「施設」 */
const portableToolIds = new Set(content.nodes.flatMap((n) => n.modes.flatMap((m) => m.tools ?? [])))

const hasNoInputs = (inputs?: Amounts) => Object.keys(inputs ?? {}).length === 0

/** 何も消費せずに得る方法がある資源。ほかは「加工品」 */
const rawResourceIds = new Set([
  ...content.nodes
    .flatMap((n) => n.modes)
    .filter((m) => hasNoInputs(m.inputs))
    .flatMap((m) => m.drops.flatMap((d) => Object.keys(d.outputs ?? {}))),
  ...content.tasks.filter((t) => hasNoInputs(t.inputs)).flatMap((t) => Object.keys(t.outputs ?? {})),
])

export function taskCategory(t: TaskDef): TaskCategory {
  if (oneTimeKey(t) || t.outputs?.research) return 'research'
  if (t.buildEquipment) return portableToolIds.has(t.buildEquipment) ? 'produce_tool' : 'produce_facility'
  if (!t.outputs) return 'consume'
  return 'produce_material'
}

export const MATERIAL_GROUPS = ['原料', '加工品', '道具', '施設'] as const

function materialGroup(id: string): (typeof MATERIAL_GROUPS)[number] {
  if (id in content.resourceNames) return rawResourceIds.has(id) ? '原料' : '加工品'
  return portableToolIds.has(id) ? '道具' : '施設'
}

export type MaterialSide = 'either' | 'input' | 'output'

const inputsOf = (t: TaskDef) => [...Object.keys(t.inputs ?? {}), t.tool, t.consumeEquipment].filter((id): id is string => !!id)
const outputsOf = (t: TaskDef) => [...Object.keys(t.outputs ?? {}), t.buildEquipment].filter((id): id is string => !!id)

export function usesMaterial(t: TaskDef, id: string, side: MaterialSide): boolean {
  if (!id) return true
  const inInputs = inputsOf(t).includes(id)
  const inOutputs = outputsOf(t).includes(id)
  if (side === 'input') return inInputs
  if (side === 'output') return inOutputs
  return inInputs || inOutputs
}

/** 素材の絞り込みの選択肢。表示中のタスクが使うものだけ */
export function materialOptions(tasks: TaskDef[]): { v: string; label: string; group: string }[] {
  const ids = new Set(tasks.flatMap((t) => [...inputsOf(t), ...outputsOf(t)]))
  return [...ids]
    .map((id) => ({ v: id, label: itemName(id), group: materialGroup(id) }))
    .sort(
      (a, b) =>
        MATERIAL_GROUPS.indexOf(a.group) - MATERIAL_GROUPS.indexOf(b.group) || a.label.localeCompare(b.label, 'ja'),
    )
}

export type ArchiveReason = 'invention' | 'monument' | 'growthMaxed' | 'manual'

export const ARCHIVE_BADGES: Record<ArchiveReason, string> = {
  invention: '達成済み',
  monument: '建立',
  growthMaxed: '上限到達',
  manual: 'アーカイブ済み',
}

/** 関係する発明を全部済ませ、育成枠も埋まった育成タスク */
function isGrowthMaxed(s: GameState, t: TaskDef): boolean {
  if (!t.growth) return false
  const raisers = content.tasks.filter((x) => x.invention && x.raiseGrowCap?.task === t.id)
  if (raisers.length === 0 || !raisers.every((x) => s.inventions[x.invention!])) return false
  return (s.grown[t.id] ?? 0) >= (s.growCap[t.id] ?? 0)
}

/** 一覧から外す理由。外さないなら undefined */
export function archiveReason(s: GameState, t: TaskDef): ArchiveReason | undefined {
  const key = oneTimeKey(t)
  if (key && s.inventions[key]) return t.monument ? 'monument' : 'invention'
  if (isGrowthMaxed(s, t)) return 'growthMaxed'
  if (s.archivedTasks[t.id]) return 'manual'
  return undefined
}
