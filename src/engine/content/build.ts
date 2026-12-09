import { modeKey } from '../keys'
import type { Content, EraDef, ExpeditionModeDef, NodeDef } from '../types'

function mergeNodes(defs: EraDef[]): NodeDef[] {
  const byId = new Map<string, NodeDef>()
  for (const def of defs) {
    for (const node of def.nodes ?? []) byId.set(node.id, { ...node, modes: [...node.modes] })
    for (const { nodeId, modes } of def.nodeModes ?? []) {
      const node = byId.get(nodeId)
      if (!node) throw new Error(`${def.id}: 未定義の地点 ${nodeId} に作業を足している`)
      node.modes = replaceOrAppend(node.modes, modes)
    }
  }
  return [...byId.values()]
}

function replaceOrAppend(current: ExpeditionModeDef[], added: ExpeditionModeDef[]): ExpeditionModeDef[] {
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of added) byId.set(m.id, m)
  return [...byId.values()]
}

function eraIndexes(defs: EraDef[]): Pick<Content, 'taskEra' | 'modeEra'> {
  const taskEra: Record<string, number> = {}
  const modeEra: Record<string, number> = {}
  defs.forEach((def, i) => {
    for (const t of def.tasks) taskEra[t.id] = i
    const nodeModes = [
      ...(def.nodes ?? []).map((n) => ({ nodeId: n.id, modes: n.modes })),
      ...(def.nodeModes ?? []),
    ]
    for (const { nodeId, modes } of nodeModes) {
      for (const m of modes) modeEra[modeKey(nodeId, m.id)] ??= i
    }
  })
  return { taskEra, modeEra }
}

/** 時代を古い順に渡す */
export function buildContent(...defs: EraDef[]): Content {
  const first = defs[0]
  const last = defs[defs.length - 1]
  if (!first.start) throw new Error(`${first.id}: 最初の時代に start が無い`)
  const resources = defs.flatMap((d) => d.resources)
  const equipment = defs.flatMap((d) => d.equipment)
  const tasks = defs.flatMap((d) => d.tasks)
  const nodes = mergeNodes(defs)
  return {
    name: first === last ? first.name : `${first.name}〜${last.name}`,
    eras: defs.map((d) => ({ id: d.id, name: d.name })),
    start: first.start,
    gates: defs.map((d) => d.gate),
    resources,
    equipment,
    tasks,
    tasksById: Object.fromEntries(tasks.map((t) => [t.id, t])),
    nodes,
    nodesById: Object.fromEntries(nodes.map((n) => [n.id, n])),
    resourceNames: Object.fromEntries(resources.map((r) => [r.id, r.name])),
    equipmentNames: Object.fromEntries(equipment.map((e) => [e.id, e.name])),
    ...eraIndexes(defs),
  }
}
