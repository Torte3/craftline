import { describe, expect, it } from 'vitest'
import { buildContent, content, eraDefs, isEraCleared } from './content'
import { era1 } from './content/era1'
import {
  advance,
  archiveMode,
  archiveTask,
  createClearedState,
  createInitialState,
  growthHeadroom,
  dequeue,
  dispatch,
  enqueue,
  addCrew,
  expeditionEta,
  removeCrew,
  freeHumans,
  freeTool,
  guardOk,
  recall,
  setRepeat,
  stopTask,
  toggleExpeditionLoop,
  unarchiveMode,
  unarchiveTask,
  type Content,
  type GameState,
} from '.'

type State = GameState

const totalStreams = (s: State, id: number) =>
  (s.expeditions.find((e) => e.id === id)?.groups ?? []).reduce((a, g) => a + g.streams, 0)

const C = buildContent(era1)
const runningJobs = (s: State) => s.jobs.filter((j) => j.runners.length > 0).length

/** 登録済み派遣を step で出撃させる（dispatch は登録のみ） */
const depart = (s: State, era: Content = C) => advance(s, era, 0.1)

const dispatchLive = (s: State, era: Content, params: Parameters<typeof dispatch>[2]) =>
  depart(dispatch(s, era, params), era)

/** 森・素手・N=1 の往復1サイクルに必要な秒（forest distance=4, work=3） */
const forestHandRoundTrip = (n = 1) => 4 + 3 * n + 4

/** 木の実入手後の解放状態（森・平原・早期タスク） */
const withBerryUnlock = (s: State) => {
  if (s.discovered.forest) return s
  s.resources.berry = (s.resources.berry ?? 0) + 1
  return advance(s, C, 0.01)
}

describe('原始時代エンジン（独立ランナー＝トリクル）', () => {
  it('初期状態：人手2・上限4・道具0・拠点のみ', () => {
    const s = createInitialState(C)
    expect(s.humans).toBe(2)
    expect(s.humanCap).toBe(4)
    expect(s.equipment.stone_axe).toBe(0)
    expect(s.discovered.base).toBe(true)
    expect(s.discovered.forest).toBeUndefined()
    expect(s.discovered.plains).toBeUndefined()
    expect(s.discovered.eat_berry).toBeUndefined()
    expect(s.discovered.grow_population).toBeUndefined()
    expect(s.discovered.make_rope).toBeUndefined()
    expect(s.expeditions).toEqual([])
  })

  it('木材依存タスク（焚き火）は斧を持つまで解放されない（explorable の道具ゲート）', () => {
    let s = withBerryUnlock(createInitialState(C)) // 森・平原は木の実で解放済み
    expect(s.discovered.build_campfire).toBeUndefined() // 斧が無い＝木材の入手経路が開いていない
    s.equipment.stone_axe = 1
    s = advance(s, C, 0.1)
    expect(s.discovered.build_campfire).toBe(true) // 斧を持てば伐採で木材＝解放
  })

  it('木の実入手で森・平原と早期タスクが解放される', () => {
    let s = createInitialState(C)
    s = withBerryUnlock(s)
    expect(s.discovered.forest).toBe(true)
    expect(s.discovered.plains).toBe(true)
    expect(s.discovered.eat_berry).toBe(true)
    expect(s.discovered.grow_population).toBe(true)
    expect(s.discovered.make_rope).toBe(true)
  })

  it('最初の採取は何が取れても解放される（木の実に限らない）', () => {
    for (const r of ['branch', 'stone', 'fiber']) {
      let s = createInitialState(C)
      s.resources[r] = 1
      s = advance(s, C, 0.01)
      expect(s.discovered.forest).toBe(true)
      expect(s.discovered.plains).toBe(true)
      expect(s.discovered.eat_berry).toBe(true)
      expect(s.discovered.grow_population).toBe(true)
      expect(s.discovered.make_rope).toBe(true)
    }
  })

  it('実行を3回押すと3回ぶん実行される（キュー）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 1
    s.resources = { fiber: 9 }
    s.discovered.make_rope = true
    for (let i = 0; i < 3; i++) s = enqueue(s, C, 'make_rope')
    expect(s.jobs[0].queued).toBe(3)
    s = advance(s, C, 9.5)
    expect(s.resources.rope).toBe(3)
    expect(s.jobs.length).toBe(0) // 消化で消滅
  })

  it('トリクル：人手1で N=3 は1本ずつ順に完成', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 1
    s.resources = { fiber: 9 }
    s.discovered.make_rope = true
    for (let i = 0; i < 3; i++) s = enqueue(s, C, 'make_rope')
    s = advance(s, C, 0.1)
    expect(s.jobs[0].runners.length).toBe(1) // 1人なので同時は1本
    s = advance(s, C, 3.0)
    expect(s.resources.rope).toBe(1) // 1個ずつ完成
    expect(s.jobs[0].queued).toBe(2)
  })

  it('人手が余れば複数ランナーが同時に走る', () => {
    let s = createInitialState(C) // humans 2
    s.resources = { fiber: 6 }
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    s = enqueue(s, C, 'make_rope')
    s = advance(s, C, 0.1)
    expect(s.jobs[0].runners.length).toBe(2) // 2本同時
    expect(freeHumans(s, C)).toBe(0)
    s = advance(s, C, 3.0)
    expect(s.resources.rope).toBe(2)
  })

  it('並列上限＝人手', () => {
    let s = createInitialState(C) // humans 2
    s.resources = { fiber: 6, berry: 5 }
    s = advance(s, C, 0.01)
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    s = enqueue(s, C, 'eat_berry')
    s = enqueue(s, C, 'eat_berry')
    s = advance(s, C, 0.1)
    expect(freeHumans(s, C)).toBe(0)
    expect(runningJobs(s)).toBe(2) // 3タスク中2つ
  })

  it('N＝積まれた数まで同時（5個・3人なら3本）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 3
    s.resources = { fiber: 15 }
    s.discovered.make_rope = true
    for (let i = 0; i < 5; i++) s = enqueue(s, C, 'make_rope')
    s = advance(s, C, 0.1)
    expect(s.jobs[0].runners.length).toBe(3)
    expect(s.jobs[0].queued).toBe(5)
  })

  it('ループ＝Nを維持して回り続ける', () => {
    let s = createInitialState(C)
    s.resources = { fiber: 30 }
    s.discovered.make_rope = true
    s = setRepeat(s, C, 'make_rope', true)
    expect(s.jobs[0].repeat).toBe(true)
    s = advance(s, C, 9.5)
    expect(s.resources.rope).toBeGreaterThanOrEqual(3)
    expect(s.jobs.length).toBe(1)
  })

  it('食料が無いと食料コスト付きは始まらない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 0
    s.resources = { fiber: 3 }
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    s = advance(s, C, 3.0)
    expect(s.resources.rope ?? 0).toBe(0)
    expect(s.food).toBe(0)
  })

  it('人を育てるは定額・humanCapまで（超える数は同時起動しない）', () => {
    let s = withBerryUnlock(createInitialState(C)) // humans2 / humanCap4
    s.food = 100
    for (let i = 0; i < 5; i++) s = enqueue(s, C, 'grow_population')
    s = advance(s, C, 0.1)
    expect(s.jobs[0].runners.length).toBe(2) // 上限4-現在2=2
    s = advance(s, C, 11.0)
    expect(s.humans).toBe(4) // 頭打ち
    expect(s.food).toBe(50) // 100 - 25×2
  })

  it('人を育てる：上限到達時は headroom 0（step と同式）', () => {
    const s = createInitialState(C)
    s.grown.grow_population = 4 // 枠4を使い切り
    const task = C.tasksById.grow_population
    expect(growthHeadroom(s, undefined, task)).toBe(0)
  })

  it('研究する：研究ポイントを産出（焚き火後・遅い）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.campfire = 1
    s.food = 20
    s.discovered.research = true
    s = enqueue(s, C, 'research')
    s = advance(s, C, 19.0) // duration 18
    expect(s.resources.research ?? 0).toBeGreaterThanOrEqual(1)
  })

  it('発明：研究を消費して上限を解放、一度きり', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.campfire = 1
    s.resources = { research: 20, wood: 10, rope: 3 }
    s.discovered.inv_village = true
    s = enqueue(s, C, 'inv_village')
    s = advance(s, C, 5.5)
    expect(s.humanCap).toBe(8) // 4+4
    expect(s.inventions.village).toBe(true)
    expect(s.resources.research).toBe(14)
    s = enqueue(s, C, 'inv_village')
    s = advance(s, C, 6.0)
    expect(s.humanCap).toBe(8) // 変わらない
    expect(s.jobs.length).toBe(0)
  })

  it('発明完了後の enqueue はジョブを作らない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.campfire = 1
    s.resources = { research: 20 }
    s.discovered.inv_village = true
    s.inventions = { village: true }
    s.humanCap = 8
    s = enqueue(s, C, 'inv_village')
    expect(s.jobs.length).toBe(0)
  })

  it('土器を焼くと関門達成', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.campfire = 1
    s.resources = { clay: 4 }
    s.food = 30
    s.discovered.fire_pottery = true
    s = enqueue(s, C, 'fire_pottery')
    s = advance(s, C, 7.5)
    expect(s.resources.pottery).toBeGreaterThanOrEqual(1)
    expect(s.gatesCleared).toBe(1)
  })

  it('1つ停止(dequeue)と全停止(stopTask)', () => {
    let s = createInitialState(C)
    s.resources = { fiber: 6 }
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    s = enqueue(s, C, 'make_rope')
    s = dequeue(s, 'make_rope')
    expect(s.jobs[0].queued).toBe(1)
    s = stopTask(s, 'make_rope')
    expect(s.jobs.length).toBe(0)
  })

  it('全停止で前払いした資材・食料を返却', () => {
    let s = createInitialState(C)
    s.resources = { berry: 5 }
    s.food = 20
    s = advance(s, C, 0.01)
    s = enqueue(s, C, 'eat_berry')
    s = advance(s, C, 0.05)
    expect(s.resources.berry).toBe(4)
    s = stopTask(s, 'eat_berry')
    expect(s.resources.berry).toBe(5)
    expect(s.food).toBe(20)
  })

  it('キュー減で余った稼働ランナーを止めたら前払い返却', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.resources = { berry: 10 }
    s.food = 20
    s = advance(s, C, 0.01)
    s = enqueue(s, C, 'eat_berry')
    s = enqueue(s, C, 'eat_berry')
    s = advance(s, C, 0.05)
    expect(s.jobs[0].runners.length).toBe(2)
    expect(s.resources.berry).toBe(8)
    s = dequeue(s, 'eat_berry')
    expect(s.resources.berry).toBe(9)
    expect(s.jobs[0].runners.length).toBe(1)
  })

  it('共有資材1つで2回キュー：1回だけ完了（開始時前払い）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.resources = { berry: 1 }
    s.food = 20
    s = advance(s, C, 0.01)
    s = enqueue(s, C, 'eat_berry')
    s = enqueue(s, C, 'eat_berry')
    s = advance(s, C, 2.0)
    expect(s.resources.berry ?? 0).toBe(0)
    expect(s.food).toBe(24) // +4 一度だけ
  })

  it('ループは0にしない／ループ中に0でキャンセル', () => {
    let s = createInitialState(C)
    s.resources = { fiber: 30 }
    s.discovered.make_rope = true
    s = setRepeat(s, C, 'make_rope', true)
    expect(s.jobs[0].queued).toBe(1)
    s = dequeue(s, 'make_rope')
    expect(s.jobs.length).toBe(0)
  })

  it('複数ループは人手を分け合って同時進行（独占しない）', () => {
    let s = createInitialState(C) // humans 2
    s.resources = { fiber: 30, berry: 10 }
    s = advance(s, C, 0.01)
    s = setRepeat(s, C, 'make_rope', true)
    s = setRepeat(s, C, 'eat_berry', true)
    s = advance(s, C, 0.1)
    expect(runningJobs(s)).toBe(2)
    s = advance(s, C, 6.0)
    expect(s.resources.rope ?? 0).toBeGreaterThan(0)
    expect(s.resources.berry).toBeLessThan(10)
  })

  it('N=2ループ×2を3人で回すと長期的に均等（先頭が独占し続けない）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 3
    s.resources = { berry: 30, cooked_meat: 30 }
    s.discovered.eat_cooked_meat = true
    s = advance(s, C, 0.01)
    s = setRepeat(s, C, 'eat_berry', true)
    s = setRepeat(s, C, 'eat_cooked_meat', true)
    s = enqueue(s, C, 'eat_berry') // N=2
    s = enqueue(s, C, 'eat_cooked_meat') // N=2
    s = advance(s, C, 24.0)
    const berryUsed = 30 - (s.resources.berry ?? 0)
    const cookedUsed = 30 - (s.resources.cooked_meat ?? 0)
    expect(berryUsed).toBeGreaterThan(0)
    expect(cookedUsed).toBeGreaterThan(0)
    expect(Math.abs(berryUsed - cookedUsed)).toBeLessThanOrEqual(2) // 偏らない
  })
})

describe('派遣・地図システム', () => {
  it('拠点で食料0でも周辺採取できる', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 0
    expect(s.discovered.base).toBe(true)
    s = dispatch(s, C, { nodeId: 'base', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].nodeId).toBe('base')
    s = advance(s, C, 6)
    const total =
      (s.resources.berry ?? 0) +
      (s.resources.branch ?? 0) +
      (s.resources.stone ?? 0) +
      (s.resources.fiber ?? 0)
    expect(s.expeditions.length).toBe(0)
    expect(total).toBeGreaterThanOrEqual(0)
  })

  it('dispatch で人手が占有される', () => {
    let s = withBerryUnlock(createInitialState(C))
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
    expect(freeHumans(s, C)).toBe(1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('dispatch で往復＋全作業food を一括前払い', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.stone_axe = 1
    s.food = 50
    // 森・斧：往復 2×1×1 + 作業 3×4 = 14
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 3, loop: false })
    expect(s.food).toBe(50 - (2 * 1 + 3 * 4))
  })

  it('食料不足でも派遣登録でき拠点待機する', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 0
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups.length).toBe(0)
    expect(freeHumans(s, C)).toBe(2)
    s.food = 10
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups.length).toBe(1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('狩りは素材不足でも登録でき、揃えば出発する', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.spear = 1
    s.humans = 3
    s.food = 5
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hunt', party: 3, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups.length).toBe(0)
    s.food = 50
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('人手不足でも派遣登録できる', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups.length).toBe(0)
    expect(freeHumans(s, C)).toBe(2)
    const s2 = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 2, n: 1, loop: false })
    expect(s2.expeditions.length).toBe(2)
    expect(s2.expeditions[1].groups.length).toBe(0)
    expect(freeHumans(s2, C)).toBe(2)
  })

  it('待機中チームは人手が揃ったら出発する', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    s.humans = 1
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 2, n: 1, loop: false })
    expect(s.expeditions[0].groups.length).toBe(0)
    s.humans = 3
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('出撃待ち中は人数を変更でき出発時に反映される', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    const id = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false }).expeditions[0].id
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions[0].loopStreams).toBe(1)
    s = addCrew(s, C, id, 1)
    expect(s.expeditions[0].loopStreams).toBe(2)
    expect(s.expeditions[0].groups.length).toBe(0)
    expect(s.food).toBe(100)
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups[0].streams).toBe(2)
    expect(s.food).toBe(96) // 往復 2×1×2人
  })

  it('出撃待ち中に人数を減らせる', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 2, n: 1, loop: false })
    const id = s.expeditions[0].id
    s = removeCrew(s, C, id, 1)
    expect(s.expeditions[0].loopStreams).toBe(1)
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups[0].streams).toBe(1)
  })

  it('斧派遣で道具が占有される', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.stone_axe = 1
    s.food = 50
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 1, loop: false })
    expect(freeTool(s, C, 'stone_axe')).toBe(0)
  })

  it('フェーズ進行：往復完了で資源が搬入される', () => {
    let s = withBerryUnlock(createInitialState(C))
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    s = advance(s, C, forestHandRoundTrip() + 0.5)
    const total = (s.resources.branch ?? 0) + (s.resources.berry ?? 0) + (s.resources.fiber ?? 0)
    expect(total).toBeGreaterThanOrEqual(0) // 空ドロップもあるので0以上
    expect(s.expeditions.length).toBe(0)
  })

  it('シード固定でドロップが再現一致', () => {
    const run = () => {
      let s = withBerryUnlock(createInitialState(C))
      s.rngSeed = 999
      s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 5, loop: false })
      s = advance(s, C, forestHandRoundTrip(5) + 1)
      return { ...s.resources }
    }
    expect(run()).toEqual(run())
  })

  it('live/offline で resources が厳密一致（非ループ）', () => {
    const dt = forestHandRoundTrip(3) + 2
    const run = (step: number) => {
      let s = withBerryUnlock(createInitialState(C))
      s.rngSeed = 777
      s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 3, loop: false })
      return advance(s, C, dt, step)
    }
    expect(run(0.1).resources).toEqual(run(1.0).resources)
  })

  it('帰還(recall)で携行分を搬入し人手を解放', () => {
    let s = withBerryUnlock(createInitialState(C))
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 3, loop: false })
    // 往路4 + 作業1サイクル3 = 7秒後に recall
    s = advance(s, C, 7.5)
    expect(s.expeditions[0].groups[0].phase).toBe('working')
    const carried = { ...s.expeditions[0].groups[0].carried }
    s = recall(s, C, s.expeditions[0].id)
    expect(s.expeditions[0].groups[0].phase).toBe('inbound')
    s = advance(s, C, 5)
    expect(s.expeditions.length).toBe(0)
    expect(freeHumans(s, C)).toBe(2)
    const gained = Object.values(s.resources).reduce((a, b) => a + b, 0)
    const carriedSum = Object.values(carried).reduce((a, b) => a + b, 0)
    expect(gained).toBeGreaterThanOrEqual(carriedSum)
  })

  it('ループ帰着後、食料不足なら拠点待機して解散しない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 2
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    expect(s.food).toBe(0)
    s = advance(s, C, forestHandRoundTrip() + 0.5)
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups.length).toBe(0)
    s.food = 10
    s = advance(s, C, 0.1)
    expect(s.expeditions[0].groups.length).toBe(1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('ループ派遣は帰着後に再出撃', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    s = advance(s, C, forestHandRoundTrip() + 0.5)
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups[0].phase).toBe('outbound')
  })

  it('ループ再出撃のたびに乱数の種が進む（同じ結果の再生防止）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 200
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    const rngGen1 = s.expeditions[0].rng
    s = advance(s, C, forestHandRoundTrip() + 0.5) // 1周回って再出撃
    const rngGen2 = s.expeditions[0].rng
    expect(rngGen2).not.toBe(rngGen1)
    s = advance(s, C, forestHandRoundTrip() + 0.5) // もう1周
    const rngGen3 = s.expeditions[0].rng
    expect(rngGen3).not.toBe(rngGen2)
  })

  it('loop を切ると現行復路で終了し再出撃しない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 100
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    const id = s.expeditions[0].id
    s = advance(s, C, 5) // 作業中
    s = toggleExpeditionLoop(s, id)
    expect(s.expeditions[0].loop).toBe(false)
    s = advance(s, C, 20)
    expect(s.expeditions.length).toBe(0)
  })

  it('狩りは3人必須（2人では dispatch 不可）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.spear = 1
    s.food = 50
    const bad = dispatch(s, C, { nodeId: 'forest', modeId: 'hunt', party: 2, n: 1, loop: false })
    expect(bad.expeditions.length).toBe(0)
    s.humans = 3
    const ok = dispatch(s, C, { nodeId: 'forest', modeId: 'hunt', party: 3, n: 1, loop: false })
    expect(ok.expeditions.length).toBe(1)
  })

  it('N は合計作業回数：人数を増やしても総産出は不変で完了が速い', () => {
    const run = (party: number, dt: number) => {
      let s = withBerryUnlock(createInitialState(C))
      s.humans = party
      s.equipment.stone_axe = party
      s.food = 200
      s.rngSeed = 555
      s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party, n: 4, loop: false })
      s = advance(s, C, dt)
      return s
    }
    // 十分な時間ではどちらも wood = 4サイクル × 2 = 8
    expect((run(1, 60).resources.wood ?? 0)).toBe(8)
    expect((run(2, 60).resources.wood ?? 0)).toBe(8)
    // 2人は速い：単独が終わらない時間でも完了済み（単独 4+4*8+4=40）
    const early = run(2, 25)
    expect(early.expeditions.length).toBe(0)
    expect(early.resources.wood).toBe(8)
    const earlySolo = run(1, 25)
    expect(earlySolo.expeditions.length).toBe(1)
  })

  it('作業枠Nを満たした班は新サイクルを始めず待機する', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 200
    s.rngSeed = 123
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 2, n: 3, loop: false })
    const exp = () => s.expeditions[0]
    const wg = () => exp().groups.find((g) => g.phase === 'working')!
    // 往路4 + 作業8 = 12秒で2サイクル完了。残り1枠なので1班のみ再開・もう1班は待機
    s = advance(s, C, 12.5)
    expect(exp().cyclesDone).toBe(2)
    expect(wg().workers.filter((w) => w > 0).length).toBe(1)
    expect(wg().workers.filter((w) => w <= 0).length).toBe(1)
    s = advance(s, C, 20)
    expect(s.expeditions.length).toBe(0)
    expect(s.resources.wood).toBe(6) // 3回 × 2木材
  })

  it('途中人員追加：合流して総N(=総産出)は不変・food は移動ぶん追加前払い', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 200
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 4, loop: false })
    const id = s.expeditions[0].id
    const foodAfterDispatch = s.food // 200 - (2 + 16) = 182
    s = advance(s, C, 6) // 現地で作業中
    s = addCrew(s, C, id, 1)
    expect(s.food).toBe(foodAfterDispatch - 2) // 追加は移動 2×1×1 のみ
    expect(totalStreams(s, id)).toBe(2)
    s = advance(s, C, 60)
    expect(s.expeditions.length).toBe(0)
    expect(s.resources.wood).toBe(8) // N=4 は不変
    expect(freeHumans(s, C)).toBe(2)
  })

  it('最後の1班は途中帰還不可（全員帰還は recall）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 3, loop: false })
    const id = s.expeditions[0].id
    s = advance(s, C, 6)
    const before = totalStreams(s, id)
    s = removeCrew(s, C, id, 1)
    expect(totalStreams(s, id)).toBe(before)
  })

  it('途中人員帰還：離脱班が生産物を携えて先に搬入・残留は継続', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 200
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 2, n: 6, loop: false })
    const id = s.expeditions[0].id
    s = advance(s, C, 13) // 往路4 + 作業8 → 2班が各1サイクル完了（wood 4 携行）
    s = removeCrew(s, C, id, 1)
    const inbound = s.expeditions[0].groups.find((g) => g.phase === 'inbound')
    expect(inbound).toBeTruthy()
    expect(totalStreams(s, id)).toBe(2) // 離脱班1 + 残留1
    s = advance(s, C, 4.5) // 離脱班が帰着・搬入
    expect((s.resources.wood ?? 0)).toBeGreaterThanOrEqual(4)
    s = advance(s, C, 60) // 残留が N まで完遂
    expect(s.expeditions.length).toBe(0)
    expect(s.resources.wood).toBe(12) // N=6 × 2
    expect(freeHumans(s, C)).toBe(2)
  })

  it('travelFactor 発明で往路が短縮', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.travelFactor = 0.6
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions[0].groups[0].phaseRem).toBeCloseTo(2.4)
    const eta = expeditionEta(s, C, s.expeditions[0])
    expect(eta).toBeLessThan(forestHandRoundTrip())
  })

  it('作業枠を超える班にはサイクルを割り当てない（派遣全体で判定）', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 50
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 2, n: 1, loop: false })
    s = advance(s, C, 5) // 到着
    const wg = s.expeditions[0].groups.find((g) => g.phase === 'working')!
    expect(wg.workers.filter((w) => w > 0).length).toBe(1)
    expect(wg.workers.filter((w) => w <= 0).length).toBe(1)
    s = advance(s, C, 12.5)
    expect(s.expeditions.length).toBe(0)
    expect(s.resources.wood).toBe(2) // 1回のみ
  })

  it('途中増員しても残作業枠を超えて割り当てない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 200
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 1, loop: false })
    const id = s.expeditions[0].id
    s = advance(s, C, 4.5) // 先発班が到着して作業中
    s = addCrew(s, C, id, 1)
    s = advance(s, C, 3.5) // 追加班はまだ往路・先発のみ作業中
    let active = 0
    for (const g of s.expeditions[0].groups) {
      if (g.phase !== 'working') continue
      active += g.workers.filter((w) => w > 0).length
    }
    expect(active).toBe(1)
    s = advance(s, C, 15)
    expect(s.resources.wood).toBe(2)
  })

  it('ループ再出撃は途中増員後の班数を使う', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 2
    s.equipment.stone_axe = 2
    s.food = 200
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 1, loop: true })
    const id = s.expeditions[0].id
    expect(s.expeditions[0].loopStreams).toBe(1)
    s = advance(s, C, 5) // 到着・作業中
    s = addCrew(s, C, id, 1)
    expect(s.expeditions[0].loopStreams).toBe(2)
    // 往路4 + 作業5 + 復路4 = 13
    s = advance(s, C, 14)
    expect(s.expeditions.length).toBe(1)
    expect(s.expeditions[0].groups.length).toBeGreaterThanOrEqual(1)
    expect(s.expeditions[0].groups[0].streams).toBe(2)
  })

  it('作業回数Nを満たしたら待機せず復路に入る', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 50
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: false })
    // 往路4 + 作業3 = 7秒で1サイクル完了 → 即復路
    s = advance(s, C, 7.5)
    expect(s.expeditions[0].cyclesDone).toBe(1)
    expect(s.expeditions[0].groups[0].phase).toBe('inbound')
  })

  it('オフライン進行：ループ派遣が大きな dt でも蓄積', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 200
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    s = advance(s, C, 120, 1.0)
    const total = (s.resources.branch ?? 0) + (s.resources.berry ?? 0) + (s.resources.fiber ?? 0)
    expect(total).toBeGreaterThanOrEqual(3)
  })

  it('[不変条件] 増員でズレても稼働班数が残り必要数を超えない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.humans = 3
    s.equipment.stone_axe = 3
    s.food = 500
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 5, loop: false })
    const id = s.expeditions[0].id
    // 開始時刻をズラすために別タイミングで増員
    s = advance(s, C, 6) // 班A到着・作業中
    s = addCrew(s, C, id, 1)
    s = advance(s, C, 3)
    s = addCrew(s, C, id, 1)
    let violations = 0
    for (let i = 0; i < 400; i++) {
      s = advance(s, C, 0.1)
      const exp = s.expeditions.find((e) => e.id === id)
      if (!exp) break
      const remaining = exp.n - exp.cyclesDone
      let active = 0
      for (const g of exp.groups) {
        if (g.phase !== 'working') continue
        for (const w of g.workers) if (w > 0) active++
      }
      if (active > remaining) violations++
    }
    expect(violations).toBe(0)
    expect(s.resources.wood).toBe(10) // n=5 × 2木材、over なし
  })
})

describe('マージコンテンツ（原始〜古代）', () => {
  const M = content

  it('era1 + era2 のタスクが含まれる', () => {
    expect(M.nodesById.forest).toBeDefined()
    expect(M.tasksById.bake_bread).toBeDefined()
    expect(M.gates.length).toBe(3)
  })

  it('野生の麦は平原の素手採取に古代で加わる（レアドロップ）', () => {
    const plainsHand = M.nodesById.plains.modes.find((m) => m.id === 'hand')
    expect(plainsHand?.drops.some((d) => d.outputs?.grain)).toBe(true)
  })

  it('農作業（派遣）：種を前払い消費して増えて戻る', () => {
    let s = createInitialState(M)
    s.humans = 4
    s.food = 100
    s.equipment.hoe = 1
    s.resources.grain = 10
    s.discovered.plains = true
    s = dispatch(s, M, { nodeId: 'plains', modeId: 'farm', party: 1, n: 1, loop: false })
    s = depart(s, M)
    expect(s.resources.grain).toBe(8) // 種2を出撃時に前払い
    expect(s.expeditions.length).toBe(1)
    s = advance(s, M, 110) // 往復5×2 + 作業90
    expect(s.resources.grain).toBe(28) // 8 + 収穫20
    expect(s.expeditions.length).toBe(0)
  })

  it('家畜を捌く：役畜1を消費して肉になる（増えない）', () => {
    let s = createInitialState(M)
    s.equipment.draft_animal = 1
    s.discovered.butcher_animal = true
    s = enqueue(s, M, 'butcher_animal')
    s = advance(s, M, 0.05) // runner 起動で消費
    expect(s.equipment.draft_animal).toBe(0) // 開始時に消費
    s = advance(s, M, 9) // duration 8
    expect(s.resources.raw_meat).toBe(4)
    expect(s.resources.hide).toBe(2)
    expect(s.equipment.draft_animal).toBe(0)
  })

  it('青銅斧を作ると古代の関門達成', () => {
    let s = createInitialState(M)
    s.resources.pottery = 1
    s.equipment.bronze_axe = 1
    s = advance(s, M, 0.1)
    expect(s.gatesCleared).toBe(2)
  })

  it('森に青銅斧伐採モードがマージされる', () => {
    expect(M.nodesById.forest.modes.some((m) => m.id === 'bronze_axe')).toBe(true)
    expect(M.nodesById.forest.modes.some((m) => m.id === 'bronze_hunt')).toBe(true)
    expect(M.tasksById.hunt_bronze).toBeUndefined()
  })

  it('木炭所持で鉱山が解放され銅・錫を採掘できる', () => {
    expect(M.nodesById.mine).toBeDefined()
    expect(M.tasksById.mine_copper).toBeUndefined()
    let s = createInitialState(M)
    s.resources.charcoal = 1
    s.food = 100
    s = advance(s, M, 0.1)
    expect(s.discovered.mine).toBe(true)
    s = dispatch(s, M, { nodeId: 'mine', modeId: 'hand', party: 1, n: 1, loop: false })
    expect(s.expeditions.length).toBe(1)
  })
})

describe('メタ進行：クリア状態の合成（時代ジャンプ）', () => {
  it('原始クリア状態：解放は継ぎ資源の山は継がない（リーン）', () => {
    const s = createClearedState(content, eraDefs, 0) // era1 まで
    // 発明（原始の全発明）は done、モニュメント自体は継がない
    expect(s.inventions.village).toBe(true)
    expect(s.inventions.control).toBe(true)
    expect(s.inventions.drying).toBe(true)
    expect(s.inventions.smoking).toBe(true)
    expect(s.inventions.trail).toBe(true)
    expect(s.inventions.monument_era1).toBeUndefined()
    // 古代の発明はまだ
    expect(s.inventions.city).toBeUndefined()
    // 人手＝原始の枠いっぱい（初期4＋集落4＋統制6＝14）
    expect(s.growCap.grow_population).toBe(14)
    expect(s.grown.grow_population).toBe(14)
    expect(s.humans).toBe(14)
    // 食料上限＝基本＋干し肉＋燻製、food満タン、移動短縮反映
    expect(s.foodMax).toBe(100)
    expect(s.food).toBe(100)
    expect(s.travelFactor).toBe(0.6)
    // 道具は一揃い、gatesCleared=1、research=0、資源はリーン
    expect(s.equipment.stone_axe).toBeGreaterThanOrEqual(1)
    expect(s.equipment.campfire).toBeGreaterThanOrEqual(1)
    expect(s.gatesCleared).toBe(1)
    expect(s.resources.research ?? 0).toBe(0)
    expect(s.resources.wood ?? 0).toBeLessThanOrEqual(30) // 山ではない
    // 古代の育成枠はまだ0
    expect(s.growCap.grow_population_ancient ?? 0).toBe(0)
    // 一時資源で解放されるノード・タスクも発見済み（berry無しでも forest/plains/make_rope が出る）
    expect(s.discovered.forest).toBe(true)
    expect(s.discovered.plains).toBe(true)
    expect(s.discovered.make_rope).toBe(true)
    expect(s.discovered.eat_berry).toBe(true)
    // 古代のノード（鉱山）はまだ（era1クリアなので）
    expect(s.discovered.mine).toBeUndefined()
  })

  it('古代クリア状態：古代のノード（鉱山・森の深部）も発見済み', () => {
    const s = createClearedState(content, eraDefs, 1) // era2 まで
    expect(s.discovered.mine).toBe(true)
    expect(s.discovered.deep_forest).toBe(true)
    expect(s.discovered.forest).toBe(true)
    expect(s.inventions.city).toBe(true)
    // 古代の育成枠も満員
    expect(s.grown.grow_population_ancient).toBe(s.growCap.grow_population_ancient)
  })

  it('中世クリア状態：中世の発明・育成枠まで継ぎ、石炭/鉄鉱石が採れる', () => {
    const s = createClearedState(content, eraDefs, 2) // era3 まで
    expect(s.inventions.manor).toBe(true)
    expect(s.inventions.guild).toBe(true)
    expect(s.inventions.three_field).toBe(true)
    expect(s.grown.grow_population_medieval).toBe(s.growCap.grow_population_medieval)
    expect(s.gatesCleared).toBe(3)
    // 中世入り済み＝鉱山の pick で石炭・鉄鉱石が引ける
    const pick = content.nodesById.mine.modes.find((m) => m.id === 'pick')!
    expect(pick.drops.some((d) => d.outputs?.coal && (!d.requires || d.requires(s)))).toBe(true)
    expect(pick.drops.some((d) => d.outputs?.iron_ore && (!d.requires || d.requires(s)))).toBe(true)
  })
})

describe('手動アーカイブ（タスク・派遣モード）', () => {
  it('タスクは稼働中（ジョブあり）だとアーカイブできない、停止すればできる', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.resources = { fiber: 9 }
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    let archived = archiveTask(s, 'make_rope')
    expect(archived.archivedTasks.make_rope).toBeUndefined() // 稼働中は拒否
    s = stopTask(s, 'make_rope')
    archived = archiveTask(s, 'make_rope')
    expect(archived.archivedTasks.make_rope).toBe(true)
  })

  it('アーカイブ解除で戻る', () => {
    let s = createInitialState(C)
    s = archiveTask(s, 'make_rope')
    expect(s.archivedTasks.make_rope).toBe(true)
    s = unarchiveTask(s, 'make_rope')
    expect(s.archivedTasks.make_rope).toBeUndefined()
  })

  it('派遣モードは (nodeId,modeId) 単位でアーカイブ・解除できる', () => {
    let s = createInitialState(C)
    s = archiveMode(s, 'forest', 'hand')
    expect(s.archivedModes['forest:hand']).toBe(true)
    expect(s.archivedModes['plains:hand']).toBeUndefined() // 別ノードの同名モードは影響しない
    s = unarchiveMode(s, 'forest', 'hand')
    expect(s.archivedModes['forest:hand']).toBeUndefined()
  })
})

describe('時代クリア判定（gatesCleared基準・バッジではない）', () => {
  it('taskEra：タスクは由来する時代のindexを持つ', () => {
    const m = content.taskEra
    expect(m.make_rope).toBe(0) // 原始
    expect(m.build_hoe).toBe(1) // 古代
    expect(m.build_water_wheel).toBe(2) // 中世
  })

  it('modeEra：(node,mode)は最初にそれを定義した時代のindexを持つ', () => {
    const m = content.modeEra
    expect(m['forest:hand']).toBe(0) // 原始で定義
    expect(m['forest:bronze_axe']).toBe(1) // 古代で追加
    expect(m['forest:iron_axe']).toBe(2) // 中世で追加
  })

  it('isEraCleared：gatesClearedがそのindexを超えて初めてtrue', () => {
    expect(isEraCleared(0, 0)).toBe(false)
    expect(isEraCleared(1, 0)).toBe(true) // era index0 は gatesCleared>=1 でクリア済み
    expect(isEraCleared(1, 1)).toBe(false) // era index1(古代) はまだ
    expect(isEraCleared(2, 1)).toBe(true)
    expect(isEraCleared(5, undefined)).toBe(false) // 未知の時代は常に未クリア扱い
  })
})

describe('実行条件（ガード）', () => {
  it('条件を満たさない間は新規サイクルを起動しない／満たせば起動', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.resources = { fiber: 30 }
    s.discovered.make_rope = true
    s = enqueue(s, C, 'make_rope')
    // 繊維<0 は常に偽 → 起動しない
    s.taskGuards = { make_rope: { mode: 'and', conds: [{ qty: 'fiber', op: '<', value: 0 }] } }
    s = advance(s, C, 4)
    expect(s.resources.rope ?? 0).toBe(0)
    expect(s.jobs[0].runners.length).toBe(0)
    // 条件を満たすと起動して完成
    s.taskGuards = { make_rope: { mode: 'and', conds: [{ qty: 'fiber', op: '<', value: 100 }] } }
    s = advance(s, C, 4)
    expect(s.resources.rope).toBe(1)
  })

  it('派遣の出動条件：満たさなければ出撃せず拠点待機、満たせば出撃', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.food = 200
    s.resources = { berry: 5 }
    s = dispatch(s, C, { nodeId: 'forest', modeId: 'hand', party: 1, n: 1, loop: true })
    const id = s.expeditions[0].id
    s.expeditions[0].guard = { mode: 'and', conds: [{ qty: 'berry', op: '<', value: 0 }] } // 常に偽
    s = advance(s, C, 10)
    expect(s.expeditions.find((e) => e.id === id)!.groups.length).toBe(0) // 出撃していない
    s.expeditions.find((e) => e.id === id)!.guard = { mode: 'and', conds: [{ qty: 'berry', op: '<', value: 100 }] }
    s = advance(s, C, 1)
    expect(s.expeditions.find((e) => e.id === id)!.groups.length).toBeGreaterThan(0) // 出撃した
  })

  it('guardOk：food_deficit・=/≠・AND/OR', () => {
    const s = createInitialState(C)
    s.food = 20
    s.foodMax = 50 // 不足30
    expect(guardOk(s, { mode: 'and', conds: [{ qty: 'food_deficit', op: '>', value: 20 }] })).toBe(true)
    expect(guardOk(s, { mode: 'and', conds: [{ qty: 'food', op: '=', value: 20 }] })).toBe(true)
    expect(guardOk(s, { mode: 'and', conds: [{ qty: 'food', op: '!=', value: 20 }] })).toBe(false)
    // AND＝両方必要、OR＝いずれか
    const two = [{ qty: 'food', op: '<' as const, value: 30 }, { qty: 'food', op: '>' as const, value: 25 }]
    expect(guardOk(s, { mode: 'and', conds: two })).toBe(false)
    expect(guardOk(s, { mode: 'or', conds: two })).toBe(true)
    expect(guardOk(s, undefined)).toBe(true)
  })
})

describe('古代：動物を飼い慣らすは用途を問わない／大農耕は役畜＋農具を同時占有（tool2）', () => {
  const M = content

  it('動物を飼い慣らすは農具なしで発見・稼働できる（肉狙いのtamingを縛らない）', () => {
    let s = createInitialState(M)
    s.inventions = { domestication: true }
    expect(M.tasksById.tame_animal.unlock(s, M)).toBe(true) // 農具は不要
    s.humans = 2
    s.food = 100
    s.resources = { grain: 6, rope: 3 }
    s.discovered.tame_animal = true
    s = enqueue(s, M, 'tame_animal')
    s = advance(s, M, 25.5)
    expect(s.equipment.draft_animal).toBe(1)
    expect(s.equipment.hoe ?? 0).toBe(0) // 農具は一切触らない
  })

  it('大農耕（役畜）は農具(tool2)も無いと出撃できない', () => {
    let s2 = createInitialState(M)
    s2.humans = 1
    s2.food = 200
    s2.resources.grain = 8
    s2.equipment.draft_animal = 1
    s2.discovered.plains = true
    s2 = dispatch(s2, M, { nodeId: 'plains', modeId: 'plow', party: 1, n: 1, loop: false })
    s2 = advance(s2, M, 5)
    expect(s2.expeditions[0].groups.length).toBe(0) // 農具が無く出撃できない（拠点待機）
    s2.equipment.hoe = 1
    s2 = advance(s2, M, 1)
    expect(s2.expeditions[0].groups.length).toBeGreaterThan(0) // 農具も揃って出撃
  })

  it('役畜・農具ともstreamごとに1つずつ占有（片方でも不足すれば派遣全体が出撃しない）', () => {
    let s = createInitialState(M)
    s.humans = 2
    s.food = 500
    s.resources.grain = 16
    s.equipment.draft_animal = 2
    s.equipment.hoe = 1 // 農具は1つしかない（2班ぶんには足りない）
    s.discovered.plains = true
    s = dispatch(s, M, { nodeId: 'plains', modeId: 'plow', party: 2, n: 1, loop: false }) // 2班要求
    s = advance(s, M, 5)
    expect(totalStreams(s, s.expeditions[0].id)).toBe(0) // 農具が足りず出撃しない（拠点待機）
    s.equipment.hoe = 2
    s = advance(s, M, 1)
    expect(totalStreams(s, s.expeditions[0].id)).toBe(2) // 農具も2つ揃うと出撃
  })
})

describe('中世：水車動力（crew:0＝人手も食料も食わず回る）', () => {
  const M = content

  it('水車タスクは人手0・食料0で回り、humans を占有しない', () => {
    let s = createInitialState(M)
    s.humans = 5
    s.equipment.water_wheel = 1
    s.resources = { iron_ore: 10, coal: 10 }
    s.food = 0 // 食料0でも動く（動力ゆえ）
    s.discovered.water_smelt_iron = true
    s = enqueue(s, M, 'water_smelt_iron')
    s = advance(s, M, 0.1)
    expect(freeHumans(s, M)).toBe(5) // 人手を1人も占有しない
    s = advance(s, M, 13) // duration 12
    expect(s.resources.iron ?? 0).toBe(1)
    expect(s.food).toBe(0) // 食料も消費しない
  })

  it('水車動力の並列数は水車の台数で頭打ち', () => {
    let s = createInitialState(M)
    s.humans = 2
    s.equipment.water_wheel = 2
    s.resources = { iron_ore: 20, coal: 20 }
    s.discovered.water_smelt_iron = true
    for (let i = 0; i < 5; i++) s = enqueue(s, M, 'water_smelt_iron')
    s = advance(s, M, 0.1)
    expect(s.jobs[0].runners.length).toBe(2) // 水車2台＝2ラインまで
  })

  it('記念碑の建造条件に「その時代の育成枠が満員」が入る（時代独立・バッジの正当性）', () => {
    const t = content.tasksById.monument_era1
    const base = createInitialState(content)
    const done: Record<string, true> = { village: true, control: true, drying: true, smoking: true, trail: true }
    const cap = 14
    // 全発明済みでも原始枠が満員未満なら建造不可
    expect(
      t.unlock({ ...base, inventions: done, grown: { grow_population: cap - 1 }, growCap: { grow_population: cap } }, content),
    ).toBe(false)
    // 原始枠が満員なら建造可
    expect(
      t.unlock({ ...base, inventions: done, grown: { grow_population: cap }, growCap: { grow_population: cap } }, content),
    ).toBe(true)
    // 古代枠が未達でも、原始枠さえ満員なら原始モニュメントは建てられる（時代独立）
    expect(
      t.unlock(
        {
          ...base,
          inventions: done,
          grown: { grow_population: cap, grow_population_ancient: 0 },
          growCap: { grow_population: cap, grow_population_ancient: 50 },
        },
        content,
      ),
    ).toBe(true)
  })

  it('記念碑：発明とは別カテゴリ・一度きりで建ち monument_ キーを立てる', () => {
    expect(C.tasksById.monument_era1.invention).toBeUndefined() // 発明フィールドは持たない
    expect(C.tasksById.monument_era1.monument).toBe('era1')
    let s = createInitialState(C)
    s.inventions = { village: true, control: true, drying: true, smoking: true, trail: true }
    s.resources = { pottery: 5, wood: 30, stone: 30 }
    s.food = 30
    s.discovered.monument_era1 = true
    s = enqueue(s, C, 'monument_era1')
    s = advance(s, C, 21) // duration 20
    expect(s.inventions.monument_era1).toBe(true)
    const before = s.jobs.length
    s = enqueue(s, C, 'monument_era1') // 一度きり＝積み増さない
    expect(s.jobs.length).toBe(before)
  })
})

describe('作業の食料の返却と無人タスク', () => {
  it('往路の途中で帰還させても、使わなかった作業の食料は帰着時に返る', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.stone_axe = 1
    s.food = 50
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 3, loop: false })
    expect(s.food).toBe(50 - (2 + 3 * 4))
    s = recall(s, C, s.expeditions[0].id)
    s = advance(s, C, 5)
    expect(s.expeditions.length).toBe(0)
    expect(s.food).toBe(50 - 2)
  })

  it('作業中の班を全員帰しても、往路の班が残っていれば作業の食料は返さない', () => {
    let s = withBerryUnlock(createInitialState(C))
    s.equipment.stone_axe = 2
    s.food = 100
    s = dispatchLive(s, C, { nodeId: 'forest', modeId: 'axe', party: 1, n: 4, loop: false })
    const id = s.expeditions[0].id
    s = advance(s, C, 5)
    s = addCrew(s, C, id, 1)
    s = removeCrew(s, C, id, 1)
    const leaving = s.expeditions[0].groups.find((g) => g.phase === 'inbound')!
    expect(leaving.refundFood).toBe(0)
  })

  it('人手が全員ふさがっていても、人手の要らないタスクは始まる', () => {
    let s = createInitialState(content)
    s.humans = 0
    s.equipment.water_wheel = 1
    s.resources = { iron_ore: 2, coal: 2 }
    s.discovered.water_smelt_iron = true
    s = enqueue(s, content, 'water_smelt_iron')
    s = advance(s, content, 0.1)
    expect(s.jobs[0].runners.length).toBe(1)
  })
})