import type { GameState, TaskDef } from '../engine'
import { content } from '../store'
import { revealedResourceIds } from '../engine/content'

export const resourceName = (id: string): string => content.resourceNames[id] ?? id
export const equipmentName = (id: string): string => content.equipmentNames[id] ?? id
export const itemName = (id: string): string => content.resourceNames[id] ?? content.equipmentNames[id] ?? id

export const eraName = (eraId: string): string => content.eras.find((e) => e.id === eraId)?.name ?? eraId

export const okMark = (ok: boolean): string => (ok ? '✓' : '✗')

export function travelFactorLabel(factor: number): string {
  return `移動時間${Math.round((1 - factor) * 100)}%短縮`
}

export const taskLabel = (t: TaskDef): string => t.name.replace(/^【発明】/, '')

export function inventionEffect(t: TaskDef): string {
  if (t.raiseGrowCap) return `人口上限+${t.raiseGrowCap.amount}`
  if (t.addFoodMax) return `食料上限+${t.addFoodMax}`
  if (t.setTravelFactor !== undefined) return travelFactorLabel(t.setTravelFactor)
  return ''
}

export function durationLabel(sec: number): string {
  const minutes = Math.floor(sec / 60)
  if (minutes < 60) return `${minutes}分`
  return `${Math.floor(minutes / 60)}時間${minutes % 60}分`
}

/** 小数第2位まで。末尾の0は付けない */
export const secondsLabel = (sec: number): string => String(Math.round(sec * 100) / 100)

const GUARD_QTY_LABELS: Record<string, { long: string; short: string }> = {
  food: { long: '食料ゲージ', short: '食料' },
  food_deficit: { long: '食料の空き容量', short: '食料空き' },
  humans: { long: '人手', short: '人手' },
}

/** 実行条件で比べられる量。資源は入手の方法が分かっているものだけ */
export function guardQtyOptions(s: GameState): { v: string; label: string }[] {
  const revealed = revealedResourceIds(s, content)
  return [
    ...Object.entries(GUARD_QTY_LABELS).map(([v, l]) => ({ v, label: l.long })),
    ...content.resources.filter((r) => revealed.has(r.id)).map((r) => ({ v: r.id, label: r.name })),
  ]
}

export const guardQtyLabel = (qty: string): string => GUARD_QTY_LABELS[qty]?.short ?? resourceName(qty)
