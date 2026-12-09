import type { GameState, Guard, GuardCond } from './types'

function quantity(s: GameState, qty: string): number {
  switch (qty) {
    case 'food':
      return s.food
    case 'food_deficit':
      return s.foodMax - s.food
    case 'humans':
      return s.humans
    default:
      return s.resources[qty] ?? 0
  }
}

function condHolds(s: GameState, c: GuardCond): boolean {
  const x = quantity(s, c.qty)
  switch (c.op) {
    case '<':
      return x < c.value
    case '<=':
      return x <= c.value
    case '=':
      return x === c.value
    case '!=':
      return x !== c.value
    case '>=':
      return x >= c.value
    case '>':
      return x > c.value
  }
}

export const hasConditions = (guard: Guard | null | undefined): guard is Guard => (guard?.conds.length ?? 0) > 0

export function guardOk(s: GameState, guard: Guard | undefined): boolean {
  if (!hasConditions(guard)) return true
  const holds = (c: GuardCond) => condHolds(s, c)
  return guard.mode === 'or' ? guard.conds.some(holds) : guard.conds.every(holds)
}

/** 条件の無いガードは持たない */
export function normalizeGuard(guard: Guard | null): Guard | undefined {
  return hasConditions(guard) ? structuredClone(guard) : undefined
}
