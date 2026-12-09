<script lang="ts">
  import { availability, crewOf, guardOk, hasConditions, oneTimeKey, type TaskDef } from '../engine'
  import { isEraCleared } from '../engine/content'
  import { archiveTask, content, dequeue, enqueue, game, setTaskGuard, stopTask, toggleLoop } from '../store'
  import Chip from './Chip.svelte'
  import GuardEditor from './GuardEditor.svelte'
  import { equipmentName, guardQtyLabel, guardQtyOptions } from './labels'
  import { pipLeft } from './runnerPips'
  import { inputChips, isAtGrowthCap, outputChips } from './taskChips'

  export let task: TaskDef

  const MAX_PIPS = 30

  $: job = $game.jobs.find((j) => j.taskId === task.id)
  $: free = availability($game, content)
  $: crew = crewOf(task)
  $: isOneTime = !!oneTimeKey(task)
  $: queued = job?.queued ?? 0
  $: runners = job?.runners ?? []
  $: nextSec = runners.length ? Math.ceil(Math.min(...runners.map((r) => r.rem))) : 0
  $: atGrowthCap = isAtGrowthCap($game, task)
  $: hasTool = !task.tool || ($game.equipment[task.tool] ?? 0) > 0
  $: canStart = hasTool && !atGrowthCap
  $: guard = $game.taskGuards[task.id]
  $: guardBlocked = hasConditions(guard) && !guardOk($game, guard)
  $: archivable = !isOneTime && isEraCleared($game.gatesCleared, content.taskEra[task.id])
</script>

<div
  class="task"
  class:active={!!job}
  class:task-capped={atGrowthCap}
  class:research-task={task.id === 'research'}
  class:invention-task={!!task.invention}
  class:monument-task={!!task.monument}
>
  <div class="trow">
    <div class="name">
      {#if task.invention}<span class="badge invention-badge">発明</span>{/if}
      {#if task.monument}<span class="badge monument-badge">記念碑</span>{/if}
      {#if task.id === 'research'}<span class="badge research-badge">研究</span>{/if}
      {task.name} <span class="sub">{crew > 1 ? `${crew}人必須・` : ''}{task.duration}秒</span>
      {#if !isOneTime}
        <GuardEditor
          {guard}
          qtyOptions={guardQtyOptions($game)}
          qtyLabel={guardQtyLabel}
          blocked={guardBlocked}
          commit={(g) => setTaskGuard(task.id, g)}
        />
      {/if}
      {#if archivable}
        <button
          class="mini archive-btn"
          on:click={() => archiveTask(task.id)}
          disabled={!!job}
          title={job ? '実行中はアーカイブできません（先に中断してください）' : 'このタスクを一覧から隠す'}
        >
          アーカイブ
        </button>
      {/if}
    </div>
    <div class="controls">
      {#if isOneTime}
        {#if job}
          <button class="stop" on:click={() => stopTask(task.id)}>キャンセル</button>
        {:else}
          <button class="mini run" on:click={() => enqueue(task.id)} disabled={!canStart}>実行</button>
        {/if}
      {:else}
        <button class="mini" on:click={() => dequeue(task.id)} disabled={queued <= 0} title="1つ停止">−</button>
        <span class="cval">{queued}</span>
        <button
          class="mini run"
          on:click={() => enqueue(task.id)}
          disabled={!canStart}
          title={atGrowthCap ? '人口上限に達しています（研究の発明で解放）' : '実行（キューに1つ）'}
        >
          実行 ＋
        </button>
        <button class="loop" class:active={job?.repeat} on:click={() => toggleLoop(task.id)} disabled={!canStart} title="ループ ON/OFF（無限キュー）">
          ⟳ループ
        </button>
        <button class="stop" on:click={() => stopTask(task.id)} disabled={!job} title="全停止">中断</button>
      {/if}
    </div>
  </div>
  <div class="reqs">
    {#if crew > 0}
      <Chip kind="use" ok={free.humans >= crew}>👤 {free.humans}/{crew}</Chip>
    {/if}
    {#if task.growth}
      <Chip kind="use" ok={!atGrowthCap} marked>👥育成枠 {$game.grown[task.id] ?? 0}/{$game.growCap[task.id] ?? 0}</Chip>
    {/if}
    {#if task.tool}
      {@const toolFree = free.tools[task.tool] ?? 0}
      <Chip kind="use" ok={toolFree >= 1} marked>🛠{equipmentName(task.tool)} {toolFree}/1</Chip>
    {/if}
    {#each inputChips(task, $game) as chip}
      <Chip kind="req" ok={chip.ok} marked>{chip.label}</Chip>
    {/each}
    {#if task.foodCost > 0}
      <Chip kind="food" ok={$game.food >= task.foodCost}>🔥 {Math.floor($game.food)}/{task.foodCost}</Chip>
    {/if}
    <span class="arrow">→</span>
    {#each outputChips(task, $game) as chip}
      <Chip kind="out" ok={chip.ok}>{chip.label}</Chip>
    {/each}
  </div>
  <div class="statusline">
    {#if job}
      <span class="st">{job.repeat ? '⟳ ループ・' : ''}稼働 {runners.length}/{queued}{runners.length ? `・次 ${nextSec}s` : '・⏳待ち'}</span>
    {:else if atGrowthCap}
      <span class="st capped">⛔ 上限到達（研究の発明で人口上限を解放）</span>
    {:else}
      <span class="st muted">停止中</span>
    {/if}
  </div>
  <div class="markerbar">
    {#each runners.slice(0, MAX_PIPS) as r (r.id)}
      {@const pos = pipLeft(task.duration, r.rem)}
      {#if pos !== null}
        <span class="pip" style="left:{pos}%"></span>
      {/if}
    {/each}
  </div>
</div>
