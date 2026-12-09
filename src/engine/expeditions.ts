import { guardOk, normalizeGuard } from './guard'
import { modeKey } from './keys'
import { availability, placeOf, totalStreams } from './occupancy'
import { hashSeed, random01 } from './rng'
import type { Content, Expedition, ExpeditionGroup, ExpeditionModeDef, GameState, Guard, NodeDef } from './types'
import { EPSILON, addTo, clamp01, hasAll, toRecord, update } from './util'

export interface DispatchParams {
  nodeId: string
  modeId: string
  party: number
  n: number
  loop: boolean
}

export interface DepartureNeeds {
  party: number
  food: number
  tools: { id: string; need: number }[]
  resources: { id: string; need: number }[]
}

const findExpedition = (s: GameState, id: number) => s.expeditions.find((e) => e.id === id)

export const travelTime = (node: NodeDef, s: GameState): number => node.distance * s.travelFactor

/** 往復の移動に使う食料 */
export const roundTripFood = (node: NodeDef, party: number): number => 2 * node.travelFood * party

/** 出発時に払う食料。往復の移動と、全作業回数ぶん */
export const departureFood = (node: NodeDef, mode: ExpeditionModeDef, party: number, workCycles: number): number =>
  roundTripFood(node, party) + workCycles * mode.workFoodCost

/** 拠点で出発を待っている（登録した直後か、ループで帰ってきた後） */
export function isAwaitingDeparture(exp: Expedition): boolean {
  if (exp.recalling) return false
  if (!exp.loop && exp.cyclesDone >= exp.n) return false
  return exp.groups.length === 0
}

const isFinishing = (exp: Expedition): boolean => exp.recalling || exp.cyclesDone >= exp.n

export function departureNeeds(content: Content, exp: Expedition): DepartureNeeds | undefined {
  const place = placeOf(content, exp)
  if (!place) return undefined
  const party = exp.loopStreams * place.mode.minCrew
  return {
    party,
    food: departureFood(place.node, place.mode, party, exp.n),
    tools: (place.mode.tools ?? []).map((id) => ({ id, need: exp.loopStreams })),
    resources: Object.entries(toRecord(place.mode.inputs, exp.n)).map(([id, need]) => ({ id, need })),
  }
}

/** チームが拠点を出る。出られなければ何もしない（次の tick でまた試す） */
function tryDepart(s: GameState, content: Content, exp: Expedition, node: NodeDef, mode: ExpeditionModeDef): void {
  if (!guardOk(s, exp.guard)) return
  const party = exp.loopStreams * mode.minCrew
  const food = departureFood(node, mode, party, exp.n)
  const inputs = toRecord(mode.inputs, exp.n)
  const free = availability(s, content)
  if (free.humans < party || s.food < food || !hasAll(s.resources, inputs)) return
  if (mode.tools?.some((t) => (free.tools[t] ?? 0) < exp.loopStreams)) return

  s.food -= food
  addTo(s.resources, inputs, -1)
  exp.cyclesDone = 0
  // 出発ごとに種を進める。同じ種のままだとループのたびに同じ抽選結果が繰り返される
  exp.rng = hashSeed(exp.rng, 0x2545f491)
  exp.groups.push(newGroup(exp, exp.loopStreams, 'outbound', travelTime(node, s)))
}

function newGroup(exp: Expedition, streams: number, phase: ExpeditionGroup['phase'], phaseRem: number): ExpeditionGroup {
  return { gid: exp.nextGid++, streams, phase, phaseRem, workers: [], workerGen: [], carried: {}, refundFood: 0 }
}

/** チームを登録する。出発は次の tick から、条件が揃いしだい */
export function dispatch(state: GameState, content: Content, params: DispatchParams): GameState {
  const { nodeId, modeId, party, n, loop } = params
  const place = placeOf(content, { nodeId, modeId })
  if (!place || !state.discovered[nodeId] || n < 1 || party < 1 || party % place.mode.minCrew !== 0) return state
  return update(state, (s) => {
    const id = s.nextExpeditionId++
    s.expeditions.push({
      id,
      nodeId,
      modeId,
      n,
      cyclesDone: 0,
      loop,
      loopStreams: party / place.mode.minCrew,
      recalling: false,
      rng: hashSeed(s.rngSeed, id),
      nextGid: 0,
      groups: [],
    })
  })
}

/** 班を足せるか。出発待ちなら次の出発の人数を増やすだけなので常に足せる */
export function canAddCrew(s: GameState, content: Content, id: number, addStreams = 1): boolean {
  const exp = findExpedition(s, id)
  if (!exp || exp.recalling || addStreams < 1) return false
  if (isAwaitingDeparture(exp)) return true
  const place = placeOf(content, exp)
  if (!place || exp.cyclesDone >= exp.n) return false
  const party = addStreams * place.mode.minCrew
  const free = availability(s, content)
  if (free.humans < party || s.food < roundTripFood(place.node, party)) return false
  return (place.mode.tools ?? []).every((t) => (free.tools[t] ?? 0) >= addStreams)
}

/** 作業中なら、移動の食料だけ払って新しい班を送る（作業回数は変わらない） */
export function addCrew(state: GameState, content: Content, id: number, addStreams = 1): GameState {
  if (!canAddCrew(state, content, id, addStreams)) return state
  return update(state, (s) => {
    const exp = findExpedition(s, id)!
    exp.loopStreams += addStreams
    if (isAwaitingDeparture(exp)) return
    const { node, mode } = placeOf(content, exp)!
    s.food -= roundTripFood(node, addStreams * mode.minCrew)
    exp.groups.push(newGroup(exp, addStreams, 'outbound', travelTime(node, s)))
  })
}

/**
 * 班を帰す。作業中の班から先に、集めた物をすべて持たせて帰す。足りなければ往路の班をその場で引き返させる。
 * 最後の1班は帰せない（全員を帰すのは recall）。
 */
export function removeCrew(state: GameState, content: Content, id: number, removeStreams = 1): GameState {
  const exp0 = findExpedition(state, id)
  const place = exp0 && placeOf(content, exp0)
  if (!exp0 || !place || removeStreams < 1) return state
  const waiting = isAwaitingDeparture(exp0)
  const streams = waiting ? exp0.loopStreams : totalStreams(exp0)
  if (streams <= removeStreams) return state
  return update(state, (s) => {
    const exp = findExpedition(s, id)!
    exp.loopStreams -= removeStreams
    if (waiting) return
    const leg = travelTime(place.node, s)
    const leaving: ExpeditionGroup[] = []
    let left = removeStreams
    for (const phase of ['working', 'outbound'] as const) {
      for (const group of exp.groups.filter((g) => g.phase === phase)) {
        if (left <= 0) break
        const take = Math.min(left, group.streams)
        const back = newGroup(exp, take, 'inbound', phase === 'working' ? leg : leg - group.phaseRem)
        if (phase === 'working') {
          back.carried = group.carried
          group.carried = {}
          group.workers = group.workers.slice(0, group.streams - take)
          group.workerGen = group.workerGen.slice(0, group.streams - take)
        }
        group.streams -= take
        left -= take
        leaving.push(back)
      }
    }
    exp.groups = [...exp.groups.filter((g) => g.streams > 0), ...leaving]
    if (!exp.groups.some((g) => g.phase !== 'inbound')) refundUnusedWork(exp, place.mode, leaving[0])
  })
}

/** 全員を帰す。集めた物はそのまま持ち帰る */
export function recall(state: GameState, content: Content, id: number): GameState {
  const exp0 = findExpedition(state, id)
  const place = exp0 && placeOf(content, exp0)
  if (!exp0 || !place || exp0.recalling) return state
  return update(state, (s) => {
    const exp = findExpedition(s, id)!
    exp.recalling = true
    exp.loop = false
    const leg = travelTime(place.node, s)
    const away = exp.groups.filter((g) => g.phase !== 'inbound')
    for (const group of away) startInbound(group, group.phase === 'working' ? leg : leg - group.phaseRem)
    if (away.length > 0) refundUnusedWork(exp, place.mode, away[0])
  })
}

/** 出発時に払った作業の食料のうち、もう使わないぶんを帰着時に返す */
function refundUnusedWork(exp: Expedition, mode: ExpeditionModeDef, carrier: ExpeditionGroup): void {
  carrier.refundFood += Math.max(0, exp.n - exp.cyclesDone) * mode.workFoodCost
}

export function toggleExpeditionLoop(state: GameState, id: number): GameState {
  const exp0 = findExpedition(state, id)
  if (!exp0 || exp0.recalling) return state
  return update(state, (s) => {
    const exp = findExpedition(s, id)!
    exp.loop = !exp.loop
  })
}

export function setExpeditionGuard(state: GameState, id: number, guard: Guard | null): GameState {
  if (!findExpedition(state, id)) return state
  return update(state, (s) => {
    findExpedition(s, id)!.guard = normalizeGuard(guard)
  })
}

/** 地図の作業の選択肢から隠す。出ているチームには影響しない */
export function archiveMode(state: GameState, nodeId: string, modeId: string): GameState {
  return update(state, (s) => {
    s.archivedModes[modeKey(nodeId, modeId)] = true
  })
}

export function unarchiveMode(state: GameState, nodeId: string, modeId: string): GameState {
  return update(state, (s) => {
    delete s.archivedModes[modeKey(nodeId, modeId)]
  })
}

function startInbound(group: ExpeditionGroup, travelSec: number): void {
  group.phase = 'inbound'
  group.phaseRem = travelSec
  group.workers = []
  group.workerGen = []
}

function startWorking(exp: Expedition, group: ExpeditionGroup, mode: ExpeditionModeDef): void {
  group.phase = 'working'
  group.workers = new Array(group.streams).fill(0)
  group.workerGen = new Array(group.streams).fill(0)
  assignWork(exp, group, mode.workDuration)
}

const activeWorkCount = (exp: Expedition): number =>
  exp.groups.filter((g) => g.phase === 'working').reduce((n, g) => n + g.workers.filter((w) => w > 0).length, 0)

/** 手の空いた班に作業を割り当てる。チーム全体で、残りの作業回数を超えないように */
function assignWork(exp: Expedition, group: ExpeditionGroup, duration: number): void {
  let active = activeWorkCount(exp)
  for (let i = 0; i < group.workers.length && active < exp.n - exp.cyclesDone; i++) {
    if (group.workers[i] > 0) continue
    group.workers[i] = duration
    active++
  }
}

function drawDrop(mode: ExpeditionModeDef, s: GameState, seed: number): Record<string, number> {
  const pool = mode.drops.filter((d) => !d.requires || d.requires(s))
  const total = pool.reduce((sum, d) => sum + d.weight, 0)
  if (total <= 0) return {}
  let pick = random01(seed) * total
  for (const d of pool) {
    pick -= d.weight
    if (pick <= 0) return toRecord(d.outputs)
  }
  return toRecord(pool[pool.length - 1].outputs)
}

function work(s: GameState, exp: Expedition, group: ExpeditionGroup, mode: ExpeditionModeDef, dt: number, leg: number): void {
  assignWork(exp, group, mode.workDuration)
  const active = group.workers.flatMap((w, i) => (w > 0 ? [i] : []))
  for (const i of active) {
    group.workers[i] -= dt
    if (group.workers[i] > EPSILON) continue
    group.workers[i] = 0
    if (exp.cyclesDone >= exp.n) continue
    addTo(group.carried, drawDrop(mode, s, hashSeed(exp.rng, exp.cyclesDone)))
    exp.cyclesDone++
    group.workerGen[i]++
  }
  if (isFinishing(exp)) startInbound(group, leg)
}

/** 移動して、残った時間を返す */
function travel(group: ExpeditionGroup, dt: number): number {
  const spent = Math.min(dt, group.phaseRem)
  group.phaseRem -= spent
  return dt - spent
}

/** 班のまとまりを dt 進める。拠点に帰り着いたら true */
function advanceGroup(s: GameState, exp: Expedition, group: ExpeditionGroup, node: NodeDef, mode: ExpeditionModeDef, dt: number): boolean {
  const leg = travelTime(node, s)
  let rem = dt
  while (rem > EPSILON) {
    if (group.phase === 'inbound') {
      travel(group, rem)
      return group.phaseRem <= EPSILON
    }
    if (isFinishing(exp)) {
      startInbound(group, group.phase === 'outbound' ? leg - group.phaseRem : leg)
      continue
    }
    if (group.phase === 'outbound') {
      rem = travel(group, rem)
      if (group.phaseRem <= EPSILON) startWorking(exp, group, mode)
      continue
    }
    work(s, exp, group, mode, rem, leg)
    return false
  }
  return false
}

/** 現地で作業中の班は1つのまとまりにする */
function mergeWorkingGroups(exp: Expedition): void {
  const [primary, ...rest] = exp.groups.filter((g) => g.phase === 'working')
  if (!primary) return
  for (const g of rest) {
    primary.streams += g.streams
    primary.workers.push(...g.workers)
    primary.workerGen.push(...g.workerGen)
    addTo(primary.carried, g.carried)
  }
  exp.groups = exp.groups.filter((g) => !rest.includes(g))
}

function unload(s: GameState, group: ExpeditionGroup): void {
  addTo(s.resources, group.carried)
  s.food = Math.min(s.foodMax, s.food + group.refundFood)
}

export function advanceExpeditions(s: GameState, content: Content, dt: number): void {
  const remaining: Expedition[] = []
  for (const exp of s.expeditions) {
    const place = placeOf(content, exp)
    if (!place) continue
    mergeWorkingGroups(exp)
    const away: ExpeditionGroup[] = []
    for (const group of exp.groups) {
      if (advanceGroup(s, exp, group, place.node, place.mode, dt)) unload(s, group)
      else away.push(group)
    }
    exp.groups = away
    mergeWorkingGroups(exp)
    if (isAwaitingDeparture(exp)) tryDepart(s, content, exp, place.node, place.mode)
    if (isAwaitingDeparture(exp) || exp.groups.length > 0) remaining.push(exp)
  }
  s.expeditions = remaining
}

/** チームが全員帰り着くまでの、おおよその残り秒 */
export function expeditionEta(s: GameState, content: Content, exp: Expedition): number {
  const place = placeOf(content, exp)
  if (!place) return 0
  const leg = travelTime(place.node, s)
  const workSec = (Math.max(0, exp.n - exp.cyclesDone) / Math.max(1, totalStreams(exp))) * place.mode.workDuration
  const etaOf = (g: ExpeditionGroup) =>
    g.phase === 'outbound' ? g.phaseRem + workSec + leg : g.phase === 'working' ? workSec + leg : g.phaseRem
  return Math.max(0, ...exp.groups.map(etaOf))
}

/** 地図に描く位置。0 が拠点、1 が地点 */
export function groupProgress(s: GameState, content: Content, exp: Expedition, group: ExpeditionGroup): number {
  if (group.phase === 'working') return 1
  const node = content.nodesById[exp.nodeId]
  const leg = node ? travelTime(node, s) : 0
  if (leg <= EPSILON) return 0
  return clamp01(group.phase === 'outbound' ? 1 - group.phaseRem / leg : group.phaseRem / leg)
}
