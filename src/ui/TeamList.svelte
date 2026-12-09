<script lang="ts">
  import {
    availability,
    canAddCrew,
    departureNeeds,
    guardOk,
    hasConditions,
    isAwaitingDeparture,
    placeOf,
    totalStreams,
    type Expedition,
    type ExpeditionGroup,
  } from '../engine'
  import { addCrew, content, game, recall, removeCrew, setExpeditionGuard, toggleExpeditionLoop } from '../store'
  import Chip from './Chip.svelte'
  import GuardEditor from './GuardEditor.svelte'
  import { equipmentName, guardQtyLabel, guardQtyOptions, resourceName } from './labels'
  import { pipLeft } from './runnerPips'

  const working = (exp: Expedition) => exp.groups.filter((g) => g.phase === 'working')

  function workerPips(exp: Expedition, duration: number) {
    return working(exp).flatMap((g) =>
      g.workers.flatMap((rem, i) => {
        const pos = pipLeft(duration, rem)
        return pos === null ? [] : [{ key: `${g.gid}-${i}-${g.workerGen[i]}`, pos }]
      }),
    )
  }

  function workStatus(exp: Expedition) {
    const rems = working(exp).flatMap((g) => g.workers.filter((rem) => rem > 0))
    const assigned = exp.groups.filter((g) => g.phase !== 'inbound').reduce((n, g) => n + g.streams, 0)
    const total = assigned || (isAwaitingDeparture(exp) ? exp.loopStreams : 0)
    return { active: rems.length, total: Math.max(total, 1), nextSec: rems.length ? Math.ceil(Math.min(...rems)) : 0 }
  }

  function headcount(exp: Expedition, minCrew: number) {
    const count = { working: 0, outbound: 0, inbound: 0 }
    for (const g of exp.groups) count[g.phase] += g.streams * minCrew
    const team = exp.loopStreams * minCrew || count.working + count.outbound + count.inbound
    return { team, ...count }
  }

  function carriedLabel(groups: ExpeditionGroup[]): string {
    const total: Record<string, number> = {}
    for (const g of groups) for (const [id, n] of Object.entries(g.carried)) total[id] = (total[id] ?? 0) + n
    return Object.entries(total)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => `${resourceName(id)}×${n}`)
      .join(' ')
  }

  $: free = availability($game, content)
</script>

<div class="panel">
  <h2>出動中チーム（{$game.expeditions.length}）</h2>
  {#if $game.expeditions.length === 0}
    <div class="empty">出動中のチームはいない。地図から派遣しよう。</div>
  {/if}
  {#each $game.expeditions as exp (exp.id)}
    {@const place = placeOf(content, exp)}
    {@const minCrew = place?.mode.minCrew ?? 1}
    {@const waiting = isAwaitingDeparture(exp)}
    {@const streams = waiting ? exp.loopStreams : totalStreams(exp)}
    {@const needs = departureNeeds(content, exp)}
    {@const status = workStatus(exp)}
    {@const people = headcount(exp, minCrew)}
    {@const held = carriedLabel(working(exp))}
    {@const returning = carriedLabel(exp.groups.filter((g) => g.phase === 'inbound'))}
    {@const guardBlocked = hasConditions(exp.guard) && !guardOk($game, exp.guard)}
    <div class="team-row">
      <div class="team-head">
        <span class="team-dest">{place?.node.name ?? exp.nodeId}</span>
        {#if place}
          <span class="team-meta">{place.mode.name}（{place.mode.workDuration}s/回）</span>
        {/if}
        {#if exp.recalling}<span class="team-meta muted">中断中</span>{/if}
        <GuardEditor
          guard={exp.guard}
          qtyOptions={guardQtyOptions($game)}
          qtyLabel={guardQtyLabel}
          blocked={guardBlocked}
          commit={(g) => setExpeditionGuard(exp.id, g)}
        />
      </div>

      <div class="team-progress">
        <div class="pbar"><div class="pfill" style="width:{Math.min(1, exp.cyclesDone / exp.n) * 100}%"></div></div>
        <span class="pnum muted">作業回数 {exp.cyclesDone}/{exp.n}</span>
      </div>

      {#if needs}
        <div class="reqs">
          <Chip kind="use" ok={free.humans >= needs.party}>👤 {free.humans}/{needs.party}</Chip>
          {#each needs.tools as tool (tool.id)}
            {@const toolFree = free.tools[tool.id] ?? 0}
            <Chip kind="use" ok={toolFree >= tool.need} marked>🛠{equipmentName(tool.id)} {toolFree}/{tool.need}</Chip>
          {/each}
          {#each needs.resources as res (res.id)}
            {@const have = Math.floor($game.resources[res.id] ?? 0)}
            <Chip kind="req" ok={have >= res.need} marked>{resourceName(res.id)} {have}/{res.need}</Chip>
          {/each}
          <Chip kind="food" ok={$game.food >= needs.food}>🔥 {Math.floor($game.food)}/{needs.food}</Chip>
        </div>
      {/if}

      <div class="statusline">
        <span class="st">稼働 {status.active}/{status.total}{status.active > 0 ? `・次 ${status.nextSec}s` : '・⏳待ち'}</span>
      </div>
      <div class="markerbar">
        {#each workerPips(exp, place?.mode.workDuration ?? 1) as pip (pip.key)}
          <span class="pip" style="left:{pip.pos}%"></span>
        {/each}
      </div>

      <div class="reqs team-phase-summary">
        <Chip kind="use">👤{people.team}</Chip>
        {#if people.working > 0}<Chip kind="use">作業 {people.working}/{people.team}</Chip>{/if}
        {#if people.outbound > 0}<Chip kind="use">往路 {people.outbound}/{people.team}</Chip>{/if}
        {#if people.inbound > 0}<Chip kind="use">復路 {people.inbound}</Chip>{/if}
      </div>

      <div class="team-body">
        {#if held}<span class="carried held">現地: {held}</span>{/if}
        {#if returning}<span class="carried returning">帰還中: {returning}</span>{/if}
        {#if !held && !returning}<span class="carried muted">携行: —</span>{/if}
      </div>

      <div class="team-actions">
        <button
          class="mini"
          on:click={() => removeCrew(exp.id)}
          disabled={streams <= 1 || exp.recalling}
          title={streams <= 1 ? '全員帰還は帰還ボタンを使う' : ''}
        >
          −{minCrew}人
        </button>
        <button class="mini" on:click={() => addCrew(exp.id)} disabled={!canAddCrew($game, content, exp.id)}>＋{minCrew}人</button>
        <button class="loop" class:active={exp.loop} on:click={() => toggleExpeditionLoop(exp.id)} disabled={exp.recalling} title="ループ ON/OFF">
          ⟳ループ
        </button>
        <button class="stop recall-btn" on:click={() => recall(exp.id)} disabled={exp.recalling} title="全員帰還">帰還</button>
      </div>
    </div>
  {/each}
</div>
