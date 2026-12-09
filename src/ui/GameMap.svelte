<script lang="ts">
  import { availability, departureFood, groupProgress, modeKey, roundTripFood, travelTime } from '../engine'
  import type { ExpeditionModeDef, GameState, NodeDef } from '../engine'
  import { isEraCleared } from '../engine/content'
  import { archiveMode, content, dispatch, game, uiSession } from '../store'
  import Chip from './Chip.svelte'
  import { equipmentName, resourceName, secondsLabel } from './labels'

  const NODE_STYLES: Record<string, { icon: string; color: string }> = {
    base: { icon: '🏠', color: 'var(--terrain-base)' },
    forest: { icon: '🌲', color: 'var(--terrain-forest)' },
    deep_forest: { icon: '🌳', color: 'var(--terrain-deep-forest)' },
    plains: { icon: '🌾', color: 'var(--terrain-plains)' },
    waterside: { icon: '💧', color: 'var(--terrain-waterside)' },
    mine: { icon: '⛏️', color: 'var(--terrain-mine)' },
  }
  const DEFAULT_STYLE = { icon: '📍', color: 'var(--terrain-default)' }
  const styleOf = (nodeId: string) => NODE_STYLES[nodeId] ?? DEFAULT_STYLE

  /** データの座標を地図の座標へ拡大する倍率 */
  const MAP_SCALE = 1.75
  const MAX_WORK_COUNT = 99
  const toMap = (node: NodeDef) => ({ x: node.x * MAP_SCALE, y: node.y * MAP_SCALE })

  const baseNode = content.nodes.find((n) => n.distance === 0)!

  let selectedNode: NodeDef | null = null
  let selectedModeId = ''
  let streams = 1
  let workCount = 1
  let loop = false

  $: $uiSession, (selectedNode = null)

  function selectNode(node: NodeDef) {
    selectedNode = node
    selectedModeId = visibleModes(node, $game)[0]?.id ?? ''
    streams = 1
    workCount = 1
    loop = false
  }

  /** 道具が揃っていて、隠していない作業 */
  const visibleModes = (node: NodeDef, s: GameState) =>
    node.modes.filter(
      (m) => (m.tools ?? []).every((t) => (s.equipment[t] ?? 0) > 0) && !s.archivedModes[modeKey(node.id, m.id)],
    )

  function dropRows(mode: ExpeditionModeDef, s: GameState) {
    const pool = mode.drops.filter((d) => !d.requires || d.requires(s))
    const total = pool.reduce((sum, d) => sum + d.weight, 0) || 1
    return pool.map((d) => {
      const outputs = Object.entries(d.outputs ?? {}).filter(([, n]) => (n ?? 0) > 0)
      return {
        label: outputs.length ? outputs.map(([id, n]) => `${resourceName(id)}×${n}`).join('＋') : '何も得られない',
        pct: Math.round((d.weight / total) * 100),
        empty: outputs.length === 0,
      }
    })
  }

  /** 地図に出す短い作業名（「伐採（石斧）」→「伐採」） */
  const shortModeName = (name: string) => name.replace(/（[^）]*）/g, '') || name

  $: free = availability($game, content)
  $: mapNodes = content.nodes.filter((n) => n.distance > 0 && $game.discovered[n.id])
  $: availableModes = selectedNode ? visibleModes(selectedNode, $game) : []
  $: if (selectedNode && !availableModes.some((m) => m.id === selectedModeId)) selectedModeId = availableModes[0]?.id ?? ''
  $: selectedMode = availableModes.find((m) => m.id === selectedModeId)
  $: crewSize = selectedMode?.minCrew ?? 1
  $: party = streams * crewSize
  $: isRemote = (selectedNode?.distance ?? 0) > 0
  $: legSec = selectedNode ? travelTime(selectedNode, $game) : 0
  $: travelFood = selectedNode && isRemote ? roundTripFood(selectedNode, party) : 0
  $: totalFood = selectedNode && selectedMode ? departureFood(selectedNode, selectedMode, party, workCount) : 0
  $: totalSec = selectedMode ? (isRemote ? legSec * 2 : 0) + Math.ceil(workCount / streams) * selectedMode.workDuration : 0
  $: totalInputs = Object.entries(selectedMode?.inputs ?? {}).map(([id, n]) => ({
    id,
    need: (n ?? 0) * workCount,
    have: Math.floor($game.resources[id] ?? 0),
  }))
  $: pin = selectedNode ? toMap(selectedNode) : null

  $: travellingGroups = $game.expeditions.flatMap((exp) => {
    const node = content.nodesById[exp.nodeId]
    const mode = node?.modes.find((m) => m.id === exp.modeId)
    if (!node || !mode) return []
    const end = toMap(node)
    return exp.groups
      .filter((g) => g.phase !== 'working')
      .map((g) => {
        const t = groupProgress($game, content, exp, g)
        return {
          key: `${exp.id}-${g.gid}`,
          x: end.x * t,
          y: end.y * t,
          phase: g.phase,
          label: `${node.name} ${shortModeName(mode.name)} 👤${g.streams * mode.minCrew}`,
        }
      })
  })

  $: workingByNode = content.nodes.flatMap((node) => {
    const rows = $game.expeditions
      .filter((exp) => exp.nodeId === node.id)
      .flatMap((exp) => {
        const mode = node.modes.find((m) => m.id === exp.modeId)
        const working = exp.groups.filter((g) => g.phase === 'working').reduce((n, g) => n + g.streams, 0)
        if (!mode || working === 0) return []
        return [{ id: exp.id, label: `${shortModeName(mode.name)} 👤${working * mode.minCrew} (${exp.cyclesDone}/${exp.n})` }]
      })
    return rows.length ? [{ node, ...toMap(node), rows }] : []
  })

  function confirmDispatch() {
    if (!selectedNode || !selectedMode) return
    dispatch({ nodeId: selectedNode.id, modeId: selectedMode.id, party, n: workCount, loop })
    selectedNode = null
  }
</script>

<div class="panel">
  <h2>地図（地点をクリックして探索）</h2>
  <div class="map-wrap">
    <div class="map-canvas">
      <svg class="map-svg" viewBox="-210 -200 420 350" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="mapbg" gradientUnits="userSpaceOnUse" cx="0" cy="-25" r="300">
            <stop offset="0%" style="stop-color: var(--map-bg-center)" />
            <stop offset="60%" style="stop-color: var(--map-bg-middle)" />
            <stop offset="100%" style="stop-color: var(--map-bg-edge)" />
          </radialGradient>
          <filter id="pinshadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.45" />
          </filter>
          <filter id="soft" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="15" />
          </filter>
        </defs>
        <rect x="-2000" y="-2000" width="4000" height="4000" fill="url(#mapbg)" />

        <g class="terrains">
          {#each mapNodes as node (node.id)}
            {@const pos = toMap(node)}
            <circle class="terrain" cx={pos.x} cy={pos.y} r="72" style="fill: {styleOf(node.id).color}" filter="url(#soft)" />
          {/each}
          <circle class="terrain" cx="0" cy="0" r="56" style="fill: {styleOf(baseNode.id).color}" filter="url(#soft)" />
        </g>

        {#each mapNodes as node (node.id)}
          {@const pos = toMap(node)}
          <line class="route" x1="0" y1="0" x2={pos.x} y2={pos.y} />
          <text class="route-label" x={pos.x * 0.5} y={pos.y * 0.5 - 4} text-anchor="middle">
            {travelTime(node, $game).toFixed(0)}s
          </text>
        {/each}

        {#each [baseNode, ...mapNodes] as node (node.id)}
          {@const pos = toMap(node)}
          {@const isBase = node === baseNode}
          <g
            class="map-node"
            class:selected={selectedNode?.id === node.id}
            role="button"
            tabindex="0"
            aria-label={node.name}
            on:click={() => selectNode(node)}
            on:keydown={(e) => e.key === 'Enter' && selectNode(node)}
          >
            <circle class="node-disc" class:base-disc={isBase} cx={pos.x} cy={pos.y} r={isBase ? 17 : 16} />
            <text class="node-icon" x={pos.x} y={pos.y + 1}>{styleOf(node.id).icon}</text>
            <text class="node-label" x={pos.x} y={pos.y + (isBase ? 34 : 32)} text-anchor="middle">{node.name}</text>
          </g>
        {/each}

        {#each workingByNode as w (w.node.id)}
          {#each w.rows as row, i (row.id)}
            <text class="team-label work-row" x={w.x} y={w.y + 48 + i * 15} text-anchor="middle">{row.label}</text>
          {/each}
        {/each}

        {#each travellingGroups as g (g.key)}
          <circle class="team-marker team-marker-{g.phase}" cx={g.x} cy={g.y} r="5.5" />
          <text class="team-label" x={g.x} y={g.y - 11} text-anchor="middle">{g.label}</text>
        {/each}

        {#if pin}
          <g class="pin" transform="translate({pin.x},{pin.y - 15})" filter="url(#pinshadow)">
            <path class="pin-body" d="M0 0 L-8 -22 A11 11 0 1 1 8 -22 Z" />
            <circle class="pin-dot" cx="0" cy="-30" r="4.5" />
          </g>
        {/if}
      </svg>
    </div>

    <div class="dispatch-panel">
      {#if selectedNode}
        {@const node = selectedNode}
        <div class="pop-title-row">
          <div class="pop-title">{styleOf(node.id).icon} {node.name}{isRemote ? ' を探索' : ' で採取'}</div>
          {#if isRemote}
            <span class="sub">{secondsLabel(legSec)}秒</span>
          {/if}
          {#if travelFood > 0}
            <Chip kind="food" ok={$game.food >= travelFood}>🔥 {Math.floor($game.food)}/{travelFood}</Chip>
          {/if}
        </div>
        <div class="mode-list">
          {#each availableModes as mode (mode.id)}
            <div
              class="mode-opt"
              class:sel={selectedModeId === mode.id}
              role="button"
              tabindex="0"
              on:click={() => (selectedModeId = mode.id)}
              on:keydown={(e) => e.key === 'Enter' && (selectedModeId = mode.id)}
            >
              <div class="mode-title">
                {mode.name} <span class="sub">{mode.workDuration}秒</span>
                {#if isEraCleared($game.gatesCleared, content.modeEra[modeKey(node.id, mode.id)])}
                  <button class="mini mode-archive-btn" on:click|stopPropagation={() => archiveMode(node.id, mode.id)} title="このモードを選択肢から隠す">
                    アーカイブ
                  </button>
                {/if}
              </div>
              <div class="mode-reqs">
                <Chip kind="use" ok={free.humans >= mode.minCrew}>👤 {free.humans}/{mode.minCrew}</Chip>
                {#each mode.tools ?? [] as tool (tool)}
                  {@const toolFree = free.tools[tool] ?? 0}
                  <Chip kind="use" ok={toolFree >= 1} marked>🛠{equipmentName(tool)} {toolFree}/1</Chip>
                {/each}
                {#each Object.entries(mode.inputs ?? {}) as [id, n]}
                  {@const have = Math.floor($game.resources[id] ?? 0)}
                  <Chip kind="req" ok={have >= (n ?? 0)}>{resourceName(id)} {have}/{n}</Chip>
                {/each}
                {#if mode.workFoodCost > 0}
                  <Chip kind="food" ok={$game.food >= mode.workFoodCost}>🔥 {Math.floor($game.food)}/{mode.workFoodCost}</Chip>
                {/if}
              </div>
            </div>
          {/each}
        </div>
        {#if selectedMode}
          <div class="drop-table">
            <div class="drop-title">獲得（1回あたり）</div>
            {#each dropRows(selectedMode, $game) as d}
              <div class="drop-row" class:empty={d.empty}>
                <span class="drop-name">{d.label}</span>
                <span class="drop-pct">{d.pct}%</span>
              </div>
            {/each}
          </div>
        {/if}
        <div class="pop-row">
          <span>人数</span>
          <div class="stepper">
            <button class="mini" on:click={() => (streams = Math.max(1, streams - 1))} disabled={streams <= 1}>−</button>
            <span class="cval" title="{streams}班 × {crewSize}人">{party}</span>
            <button class="mini" on:click={() => (streams += 1)}>＋</button>
          </div>
          {#if crewSize > 1}
            <span class="crew-hint muted">{streams}班 × {crewSize}人</span>
          {/if}
        </div>
        <div class="pop-row">
          <span>作業回数</span>
          <div class="stepper">
            <button class="mini" on:click={() => (workCount = Math.max(1, workCount - 1))} disabled={workCount <= 1}>−</button>
            <span class="cval">{workCount}</span>
            <button class="mini" on:click={() => (workCount = Math.min(MAX_WORK_COUNT, workCount + 1))} disabled={workCount >= MAX_WORK_COUNT}>＋</button>
          </div>
        </div>
        <label class="pop-row loop-row">
          <input type="checkbox" bind:checked={loop} />
          <span>ループ（帰着後すぐ再探索）</span>
        </label>
        {#if selectedMode}
          <div class="pop-summary">
            <div class="pop-row pop-summary-head">
              <span class="pop-summary-label">合計</span>
              <span class="sub">{secondsLabel(totalSec)}秒</span>
            </div>
            <div class="pop-summary-reqs">
              <Chip kind="use" ok={free.humans >= party}>👤 {free.humans}/{party}</Chip>
              {#each selectedMode.tools ?? [] as tool (tool)}
                {@const toolFree = free.tools[tool] ?? 0}
                <Chip kind="use" ok={toolFree >= streams} marked>🛠{equipmentName(tool)} {toolFree}/{streams}</Chip>
              {/each}
              {#each totalInputs as input (input.id)}
                <Chip kind="req" ok={input.have >= input.need}>{resourceName(input.id)} {input.have}/{input.need}</Chip>
              {/each}
              {#if totalFood > 0}
                <Chip kind="food" ok={$game.food >= totalFood}>🔥 {Math.floor($game.food)}/{totalFood}</Chip>
              {/if}
            </div>
          </div>
        {/if}
        <div class="pop-actions">
          <button class="mini" on:click={() => (selectedNode = null)}>クリア</button>
          <button class="mini run" on:click={confirmDispatch} disabled={!selectedMode}>探索へ</button>
        </div>
      {:else}
        <div class="dispatch-empty muted">地図の地点をクリックすると、ここに探索の準備が表示されます。</div>
      {/if}
    </div>
  </div>
</div>

<style>
  .team-label {
    font-size: 12px;
    font-weight: 700;
    fill: var(--map-label);
    paint-order: stroke;
    stroke: var(--map-label-outline);
    stroke-width: 3px;
    stroke-linejoin: round;
    pointer-events: none;
  }
  .team-label.work-row {
    fill: var(--map-label-working);
  }
</style>
