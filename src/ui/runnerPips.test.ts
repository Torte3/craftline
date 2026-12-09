import { describe, expect, it } from 'vitest'
import { pipLeft } from './runnerPips'

describe('pipLeft', () => {
  it('終わった瞬間は描かず、始まった瞬間は0%', () => {
    expect(pipLeft(10, 0)).toBeNull()
    expect(pipLeft(10, 10)).toBe(0)
  })

  it('途中は進んだ割合を返す', () => {
    expect(pipLeft(10, 5)).toBeCloseTo(50)
    expect(pipLeft(10, 9)).toBeCloseTo(10)
  })
})
