import { writable } from 'svelte/store'
import * as engine from './engine'
import { content, eraDefs } from './engine/content'
import type { DispatchParams, GameState, Guard } from './engine'
import { loadMeta, writeMeta } from './persistence/meta'
import { clearSave, loadSave, writeSave } from './persistence/save'

export { content }

const OFFLINE_CAP_SEC = 8 * 3600
const OFFLINE_STEP_SEC = 1
const TICK_MS = 100
const AUTOSAVE_MS = 5000
export const GAME_SPEEDS = [1, 2, 4, 8]

const freshState = (): GameState => engine.createInitialState(content)

function boot(): { state: GameState; offlineSeconds: number; loadFailed: boolean } {
  const saved = loadSave()
  if (!saved) return { state: freshState(), offlineSeconds: 0, loadFailed: false }
  try {
    const now = Date.now()
    const offlineSeconds = Math.min(Math.max(0, (now - saved.lastTimestamp) / 1000), OFFLINE_CAP_SEC)
    const state = engine.advance(saved, content, offlineSeconds, OFFLINE_STEP_SEC)
    return { state: { ...state, lastTimestamp: now }, offlineSeconds, loadFailed: false }
  } catch (e) {
    // セーブが今のコンテンツに無いタスク・地点を指していると、進める途中で例外になる
    console.error('CraftLine: セーブの復元に失敗しました。初期状態から始めます。', e)
    return { state: freshState(), offlineSeconds: 0, loadFailed: true }
  }
}

const booted = boot()
export const offlineSeconds = booted.offlineSeconds
export const saveLoadFailed = booted.loadFailed
export const game = writable<GameState>(booted.state)

/** リセットや時代ジャンプのたびに増える。画面の選択状態を消す合図 */
export const uiSession = writable(0)

let meta = loadMeta()
export const badges = writable(meta.badges)

game.subscribe((s) => {
  const earned = Object.keys(s.inventions)
    .map(engine.eraIdOfMonumentKey)
    .filter((eraId): eraId is string => !!eraId && !meta.badges[eraId])
  if (earned.length === 0) return
  meta = { badges: { ...meta.badges, ...Object.fromEntries(earned.map((id) => [id, true as const])) } }
  writeMeta(meta)
  badges.set(meta.badges)
})

export const gameSpeed = writable(1)

export function setGameSpeed(speed: number): void {
  if (GAME_SPEEDS.includes(speed)) gameSpeed.set(speed)
}

if (typeof window !== 'undefined') {
  let speed = 1
  gameSpeed.subscribe((v) => (speed = v))
  let last = Date.now()
  setInterval(() => {
    const now = Date.now()
    const dt = ((now - last) / 1000) * speed
    last = now
    if (dt > 0) game.update((s) => engine.advance(s, content, dt))
  }, TICK_MS)

  const saveNow = () => game.update(writeSave)
  setInterval(saveNow, AUTOSAVE_MS)
  window.addEventListener('beforeunload', saveNow)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow()
  })
}

// ゲームループと自動保存のタイマーがホットリロードで二重に登録され、セーブを壊したことがある
if (import.meta.hot) {
  import.meta.hot.accept(() => location.reload())
}

function restart(state: GameState): void {
  game.set(writeSave(state))
  uiSession.update((n) => n + 1)
}

export function resetGame(): void {
  clearSave()
  restart(freshState())
}

/** eraDefs[uptoIndex] までクリアした状態から始める */
export function startFromCleared(uptoIndex: number): void {
  restart(engine.createClearedState(content, eraDefs, uptoIndex))
}

export const enqueue = (taskId: string) => game.update((s) => engine.enqueue(s, content, taskId))
export const dequeue = (taskId: string) => game.update((s) => engine.dequeue(s, taskId))
export const stopTask = (taskId: string) => game.update((s) => engine.stopTask(s, taskId))
export const toggleLoop = (taskId: string) => game.update((s) => engine.toggleRepeat(s, content, taskId))
export const setTaskGuard = (taskId: string, guard: Guard | null) => game.update((s) => engine.setTaskGuard(s, taskId, guard))
export const archiveTask = (taskId: string) => game.update((s) => engine.archiveTask(s, taskId))
export const unarchiveTask = (taskId: string) => game.update((s) => engine.unarchiveTask(s, taskId))

export const dispatch = (params: DispatchParams) => game.update((s) => engine.dispatch(s, content, params))
export const recall = (id: number) => game.update((s) => engine.recall(s, content, id))
export const addCrew = (id: number) => game.update((s) => engine.addCrew(s, content, id))
export const removeCrew = (id: number) => game.update((s) => engine.removeCrew(s, content, id))
export const toggleExpeditionLoop = (id: number) => game.update((s) => engine.toggleExpeditionLoop(s, id))
export const setExpeditionGuard = (id: number, guard: Guard | null) => game.update((s) => engine.setExpeditionGuard(s, id, guard))
export const archiveMode = (nodeId: string, modeId: string) => game.update((s) => engine.archiveMode(s, nodeId, modeId))
export const unarchiveMode = (nodeId: string, modeId: string) => game.update((s) => engine.unarchiveMode(s, nodeId, modeId))
