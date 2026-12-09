import type { TaskDef } from './types'

export const modeKey = (nodeId: string, modeId: string): string => `${nodeId}:${modeId}`

const MONUMENT_PREFIX = 'monument_'

export const monumentKey = (eraId: string): string => MONUMENT_PREFIX + eraId

export const eraIdOfMonumentKey = (key: string): string | undefined =>
  key.startsWith(MONUMENT_PREFIX) ? key.slice(MONUMENT_PREFIX.length) : undefined

/** 発明と記念碑は、済んだら inventions にこのキーが入る */
export const oneTimeKey = (t: TaskDef): string | undefined =>
  t.invention ?? (t.monument ? monumentKey(t.monument) : undefined)
