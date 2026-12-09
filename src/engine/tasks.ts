import { applyCompletion } from './effects'
import { normalizeGuard, guardOk } from './guard'
import { oneTimeKey } from './keys'
import { availability, crewOf } from './occupancy'
import type { Content, GameState, Guard, Job, Prepaid, Runner, TaskDef, TaskId } from './types'
import { EPSILON, addTo, hasAll, toRecord, update } from './util'

const jobOf = (s: GameState, taskId: TaskId) => s.jobs.find((j) => j.taskId === taskId)

const isOneTimeDone = (s: GameState, task: TaskDef): boolean => {
  const key = oneTimeKey(task)
  return !!key && !!s.inventions[key]
}

/** 育成タスクが、稼働中のぶんを除いてあと何人育てられるか */
export function growthHeadroom(s: GameState, job: Job | undefined, task: TaskDef): number {
  if (!task.growth) return Infinity
  return (s.growCap[task.id] ?? 0) - (s.grown[task.id] ?? 0) - (job?.runners.length ?? 0)
}

/** 実行ボタン。押すたびに1回ぶん積む */
export function enqueue(state: GameState, content: Content, taskId: TaskId): GameState {
  const task = content.tasksById[taskId]
  if (!task || !state.discovered[taskId] || isOneTimeDone(state, task)) return state
  const job = jobOf(state, taskId)
  if (job && oneTimeKey(task)) return state
  return update(state, (s) => {
    const j = jobOf(s, taskId)
    if (j) j.queued += 1
    else s.jobs.push({ taskId, queued: 1, repeat: false, runners: [] })
  })
}

/** 積んだ回数を1つ減らす。稼働中のぶんが余れば止めて払ったものを返す */
export function dequeue(state: GameState, taskId: TaskId): GameState {
  if (!jobOf(state, taskId)) return state
  return update(state, (s) => {
    const job = jobOf(s, taskId)!
    job.queued -= 1
    const keep = Math.max(0, job.queued)
    refund(s, job.runners.slice(keep))
    job.runners = job.runners.slice(0, keep)
    if (job.queued <= 0) s.jobs = s.jobs.filter((j) => j !== job)
  })
}

export function stopTask(state: GameState, taskId: TaskId): GameState {
  if (!jobOf(state, taskId)) return state
  return update(state, (s) => {
    refund(s, jobOf(s, taskId)!.runners)
    s.jobs = s.jobs.filter((j) => j.taskId !== taskId)
  })
}

/** ループは、積んだ回数を同時実行数として保ち続ける */
export function setRepeat(state: GameState, content: Content, taskId: TaskId, repeat: boolean): GameState {
  if (!content.tasksById[taskId] || !state.discovered[taskId]) return state
  return update(state, (s) => {
    const job = jobOf(s, taskId)
    if (!job) {
      if (repeat) s.jobs.push({ taskId, queued: 1, repeat: true, runners: [] })
      return
    }
    job.repeat = repeat
    if (repeat) job.queued = Math.max(1, job.queued)
    else if (job.queued <= 0 && job.runners.length === 0) s.jobs = s.jobs.filter((j) => j !== job)
  })
}

export function toggleRepeat(state: GameState, content: Content, taskId: TaskId): GameState {
  return setRepeat(state, content, taskId, !jobOf(state, taskId)?.repeat)
}

export function setTaskGuard(state: GameState, taskId: TaskId, guard: Guard | null): GameState {
  return update(state, (s) => {
    const normalized = normalizeGuard(guard)
    if (normalized) s.taskGuards[taskId] = normalized
    else delete s.taskGuards[taskId]
  })
}

/** 稼働中のタスクは隠せない */
export function archiveTask(state: GameState, taskId: TaskId): GameState {
  if (jobOf(state, taskId)) return state
  return update(state, (s) => {
    s.archivedTasks[taskId] = true
  })
}

export function unarchiveTask(state: GameState, taskId: TaskId): GameState {
  return update(state, (s) => {
    delete s.archivedTasks[taskId]
  })
}

function startCost(task: TaskDef): Prepaid {
  return {
    food: task.foodCost,
    resources: toRecord(task.inputs),
    equipment: task.consumeEquipment ? { [task.consumeEquipment]: 1 } : {},
  }
}

function canPay(s: GameState, cost: Prepaid): boolean {
  return s.food >= cost.food && hasAll(s.resources, cost.resources) && hasAll(s.equipment, cost.equipment)
}

function pay(s: GameState, cost: Prepaid, sign: 1 | -1): void {
  s.food += sign * cost.food
  addTo(s.resources, cost.resources, sign)
  addTo(s.equipment, cost.equipment, sign)
}

function refund(s: GameState, runners: Runner[]): void {
  for (const r of runners) pay(s, r.prepaid, 1)
}

function wantedRunners(s: GameState, job: Job, task: TaskDef): number {
  if (oneTimeKey(task)) return job.runners.length === 0 ? 1 : 0
  return Math.min(job.queued - job.runners.length, growthHeadroom(s, job, task))
}

/** 空いている人手・道具で、払えるだけ新しい実行を始める */
export function startRunners(s: GameState, content: Content): void {
  const free = availability(s, content)
  for (const job of s.jobs) {
    const task = content.tasksById[job.taskId]
    if (isOneTimeDone(s, task) || !guardOk(s, s.taskGuards[task.id])) continue
    const crew = crewOf(task)
    const cost = startCost(task)
    let wanted = wantedRunners(s, job, task)
    while (wanted > 0 && free.humans >= crew && (!task.tool || (free.tools[task.tool] ?? 0) >= 1) && canPay(s, cost)) {
      pay(s, cost, -1)
      job.runners.push({ id: s.nextRunnerId++, rem: task.duration, prepaid: structuredClone(cost) })
      free.humans -= crew
      if (task.tool) free.tools[task.tool] -= 1
      wanted--
    }
  }
}

/**
 * 実行を dt 進め、終わったものから1つずつ産出する。
 * 産出のあったジョブは列の後ろへ回す（先頭のジョブが人手を独占しないように）。
 */
export function finishRunners(s: GameState, content: Content, dt: number): void {
  const finishedJobs: Job[] = []
  for (const job of s.jobs) {
    const task = content.tasksById[job.taskId]
    const running: Runner[] = []
    for (const runner of job.runners) {
      runner.rem -= dt
      if (runner.rem > EPSILON) {
        running.push(runner)
        continue
      }
      applyCompletion(s, task)
      if (!job.repeat) job.queued -= 1
    }
    if (running.length < job.runners.length) finishedJobs.push(job)
    job.runners = running
  }
  s.jobs = s.jobs.filter((j) => {
    const used = j.queued <= 0 && j.runners.length === 0
    return !used && !isOneTimeDone(s, content.tasksById[j.taskId])
  })
  // 同時に終わったときは、前にあったジョブほど後ろへ置く
  const movedToBack = finishedJobs.filter((j) => s.jobs.includes(j)).reverse()
  s.jobs = [...s.jobs.filter((j) => !movedToBack.includes(j)), ...movedToBack]
}
