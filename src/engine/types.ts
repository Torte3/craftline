export type ResourceId = string
export type EquipmentId = string
export type TaskId = string
export type NodeId = string
export type ModeId = string

export type Amounts = Partial<Record<ResourceId, number>>
export type Unlock = (s: GameState, content: Content) => boolean

export interface ResourceDef {
  id: ResourceId
  name: string
}

export interface EquipmentDef {
  id: EquipmentId
  name: string
}

export interface TaskDef {
  id: TaskId
  name: string
  /** 1回の実行で占有する道具（設備）。1実行につき1つ */
  tool?: EquipmentId
  /** 1回の実行で占有する人数。既定1、0なら無人（水車など） */
  crew?: number
  duration: number
  /** 開始時に払う食料ゲージ */
  foodCost: number
  /** 開始時に払う素材 */
  inputs?: Amounts
  /** 開始時に払う道具（家畜を捌くなど） */
  consumeEquipment?: EquipmentId
  outputs?: Amounts
  buildEquipment?: EquipmentId
  foodGain?: number
  /** 人を1人育てるタスク。タスクごとに育成枠を持つ */
  growth?: { baseCap: number; initial: number }
  /** 育成タスクの枠を広げる */
  raiseGrowCap?: { task: TaskId; amount: number }
  addFoodMax?: number
  /** 往復移動時間に掛ける倍率を置き換える */
  setTravelFactor?: number
  /** 一度きりの発明。値は inventions のキー */
  invention?: string
  /** 時代の記念碑。値は eraId。建てるとその時代のバッジが付く */
  monument?: string
  unlock: Unlock
}

export interface DropEntry {
  weight: number
  /** 空なら「何も得られない」 */
  outputs?: Amounts
  requires?: (s: GameState) => boolean
}

/** 地点で、持たせた道具ごとに決まる作業 */
export interface ExpeditionModeDef {
  id: ModeId
  name: string
  /** 1班につき、それぞれ1つずつ占有する */
  tools?: EquipmentId[]
  minCrew: number
  workDuration: number
  workFoodCost: number
  /** 1回の作業で使う素材。出発時に全回数ぶんを払う */
  inputs?: Amounts
  drops: DropEntry[]
}

export interface NodeDef {
  id: NodeId
  name: string
  x: number
  y: number
  /** 片道の移動秒。0 は拠点 */
  distance: number
  /** 1人が片道で使う食料 */
  travelFood: number
  modes: ExpeditionModeDef[]
  unlock: Unlock
}

/** 前の時代の地点に作業を足す。同じ id の作業は置き換える */
export interface NodeModesDef {
  nodeId: NodeId
  modes: ExpeditionModeDef[]
}

export type EraGate = { amount: number; message: string } & (
  | { resource: ResourceId }
  | { equipment: EquipmentId }
)

export interface StartValues {
  food: number
  foodMax: number
}

export interface EraDef {
  id: string
  name: string
  /** 最初の時代だけが持つ */
  start?: StartValues
  gate: EraGate
  resources: ResourceDef[]
  equipment: EquipmentDef[]
  tasks: TaskDef[]
  nodes?: NodeDef[]
  nodeModes?: NodeModesDef[]
}

export interface Content {
  name: string
  eras: { id: string; name: string }[]
  start: StartValues
  gates: EraGate[]
  resources: ResourceDef[]
  equipment: EquipmentDef[]
  tasks: TaskDef[]
  tasksById: Record<TaskId, TaskDef>
  nodes: NodeDef[]
  nodesById: Record<NodeId, NodeDef>
  resourceNames: Record<ResourceId, string>
  equipmentNames: Record<EquipmentId, string>
  /** タスクが属する時代の番号（0 始まり） */
  taskEra: Record<TaskId, number>
  /** キーは `${nodeId}:${modeId}`。最初に定義した時代の番号 */
  modeEra: Record<string, number>
}

export type GuardOp = '<' | '<=' | '=' | '!=' | '>=' | '>'

export interface GuardCond {
  /** 'food' | 'food_deficit'（foodMax - food）| 'humans' | 資源id */
  qty: string
  op: GuardOp
  value: number
}

/** 満たしている間だけ新しいサイクルを始める条件 */
export interface Guard {
  mode: 'and' | 'or'
  conds: GuardCond[]
}

export interface Prepaid {
  food: number
  resources: Record<ResourceId, number>
  equipment: Record<EquipmentId, number>
}

export interface Runner {
  id: number
  /** 残り秒 */
  rem: number
  /** 開始時に払ったもの。中断したら返す */
  prepaid: Prepaid
}

export interface Job {
  taskId: TaskId
  /** 非ループ：稼働中を含む残り回数。ループ：保ちたい同時実行数 */
  queued: number
  repeat: boolean
  runners: Runner[]
}

export type ExpeditionPhase = 'outbound' | 'working' | 'inbound'

/** 同じ位置・フェーズにいる班のまとまり */
export interface ExpeditionGroup {
  gid: number
  /** 班の数。人数は streams × minCrew */
  streams: number
  phase: ExpeditionPhase
  /** 移動の残り秒（outbound / inbound） */
  phaseRem: number
  /** 班ごとの作業の残り秒。0 は手が空いている */
  workers: number[]
  /** 班ごとの完了回数。表示のキーに使う */
  workerGen: number[]
  /** 帰着したら拠点に入る */
  carried: Record<ResourceId, number>
  /** 帰着したら返す、使わなかった作業の食料 */
  refundFood: number
}

export interface Expedition {
  id: number
  nodeId: NodeId
  modeId: ModeId
  /** チーム全体の作業回数 */
  n: number
  cyclesDone: number
  loop: boolean
  /** 次に出発するときの班の数 */
  loopStreams: number
  recalling: boolean
  rng: number
  nextGid: number
  groups: ExpeditionGroup[]
  guard?: Guard
}

export interface GameState {
  version: number
  resources: Record<ResourceId, number>
  equipment: Record<EquipmentId, number>
  humans: number
  /** 各育成タスクの growCap の合計 */
  humanCap: number
  grown: Record<TaskId, number>
  growCap: Record<TaskId, number>
  /** 済んだ発明と記念碑（`monument_<eraId>`） */
  inventions: Record<string, true>
  nextRunnerId: number
  food: number
  foodMax: number
  jobs: Job[]
  taskGuards: Record<TaskId, Guard>
  archivedTasks: Record<TaskId, true>
  /** キーは `${nodeId}:${modeId}` */
  archivedModes: Record<string, true>
  /** 解放済みのタスクと地点（キーは taskId か nodeId） */
  discovered: Record<string, true>
  expeditions: Expedition[]
  nextExpeditionId: number
  rngSeed: number
  travelFactor: number
  /** 最後に保存した時刻（ms）。オフライン進行の起点 */
  lastTimestamp: number
  gatesCleared: number
}
