/** リセットしても消えない記録。ゲームのセーブとは別のキーに置く */
export interface MetaState {
  /** 記念碑を建てた時代。キーは eraId */
  badges: Record<string, true>
}

const META_KEY = 'craftline_meta'

export function loadMeta(): MetaState {
  try {
    const data = JSON.parse(localStorage.getItem(META_KEY) ?? 'null') as MetaState | null
    if (data?.badges) return data
  } catch {
    // 読めなければ空から始める
  }
  return { badges: {} }
}

export function writeMeta(meta: MetaState): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // localStorage が使えない環境では保存しない
  }
}
