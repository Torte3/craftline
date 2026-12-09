import type { Content, GameState } from '../types'

export const has = (s: GameState, r: string, n = 1) => (s.resources[r] ?? 0) >= n
export const owns = (s: GameState, e: string, n = 1) => (s.equipment[e] ?? 0) >= n
export const invented = (s: GameState, id: string) => !!s.inventions[id]
export const inventedAll = (s: GameState, ids: string[]) => ids.every((id) => invented(s, id))

export const growTasksMaxed = (s: GameState, ids: string[]): boolean =>
  ids.every((id) => (s.grown[id] ?? 0) >= (s.growCap[id] ?? 0))

/**
 * 解放済みの地点で、今の道具で採れる資源。
 * タスクの産出は含めない（解放の連鎖を探索の一段だけに留める）。
 */
export function explorableResourceIds(s: GameState, content: Content): Set<string> {
  const ids = new Set<string>()
  for (const node of content.nodes) {
    if (!s.discovered[node.id]) continue
    for (const mode of node.modes) {
      if (mode.tools?.some((t) => (s.equipment[t] ?? 0) <= 0)) continue
      for (const drop of mode.drops) {
        if (drop.requires && !drop.requires(s)) continue
        for (const r of Object.keys(drop.outputs ?? {})) ids.add(r)
      }
    }
  }
  return ids
}

export const explorable = (s: GameState, content: Content, r: string): boolean =>
  explorableResourceIds(s, content).has(r)

/** 拠点で素手で採れるものを、どれか1つでも持っているか */
export function firstGatherDone(s: GameState, content: Content): boolean {
  const base = content.nodes.find((n) => n.distance === 0)
  if (!base) return false
  return base.modes
    .filter((m) => !m.tools?.length)
    .flatMap((m) => m.drops)
    .some((d) => Object.keys(d.outputs ?? {}).some((r) => (s.resources[r] ?? 0) > 0))
}

/** 入手の方法が分かっている資源。採れるもの・解放済みタスクの産出・持っているもの */
export function revealedResourceIds(s: GameState, content: Content): Set<string> {
  const ids = explorableResourceIds(s, content)
  for (const t of content.tasks) {
    if (!s.discovered[t.id]) continue
    for (const r of Object.keys(t.outputs ?? {})) ids.add(r)
  }
  for (const r in s.resources) if (s.resources[r] > 0) ids.add(r)
  return ids
}

export const isEraCleared = (gatesCleared: number, eraIndex: number | undefined): boolean =>
  eraIndex !== undefined && gatesCleared > eraIndex
