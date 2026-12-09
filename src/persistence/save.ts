import { SAVE_VERSION, type GameState } from '../engine'

const SAVE_KEY = 'craftline_save'

/** 保存した時刻を lastTimestamp に入れた状態を返す */
export function writeSave(state: GameState): GameState {
  const saved = { ...state, lastTimestamp: Date.now() }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved))
  } catch {
    // localStorage が使えない環境では保存しない
  }
  return saved
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    // 同上
  }
}

export function loadSave(): GameState | null {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as GameState | null
    return data?.version === SAVE_VERSION ? data : null
  } catch {
    return null
  }
}
