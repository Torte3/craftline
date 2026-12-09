import type { Content, EquipmentId, Expedition, ExpeditionModeDef, GameState, NodeDef, TaskDef } from './types'

export const crewOf = (t: TaskDef): number => t.crew ?? 1

export const totalStreams = (exp: Expedition): number => exp.groups.reduce((n, g) => n + g.streams, 0)

export function placeOf(content: Content, exp: Pick<Expedition, 'nodeId' | 'modeId'>): { node: NodeDef; mode: ExpeditionModeDef } | undefined {
  const node = content.nodesById[exp.nodeId]
  const mode = node?.modes.find((m) => m.id === exp.modeId)
  return node && mode ? { node, mode } : undefined
}

export interface Availability {
  humans: number
  tools: Record<EquipmentId, number>
}

/** 稼働中のタスクと派遣が使っていない人手と道具 */
export function availability(s: GameState, content: Content): Availability {
  let humans = s.humans
  const tools = { ...s.equipment }
  for (const exp of s.expeditions) {
    const mode = placeOf(content, exp)?.mode
    if (!mode) continue
    const streams = totalStreams(exp)
    humans -= streams * mode.minCrew
    for (const t of mode.tools ?? []) tools[t] = (tools[t] ?? 0) - streams
  }
  for (const job of s.jobs) {
    const task = content.tasksById[job.taskId]
    humans -= job.runners.length * crewOf(task)
    if (task.tool) tools[task.tool] = (tools[task.tool] ?? 0) - job.runners.length
  }
  return { humans, tools }
}

export const freeHumans = (s: GameState, content: Content): number => availability(s, content).humans

export const freeTool = (s: GameState, content: Content, toolId: EquipmentId): number =>
  availability(s, content).tools[toolId] ?? 0
