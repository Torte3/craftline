<script lang="ts">
  import { modeKey } from '../engine'
  import { content, game, unarchiveMode, unarchiveTask } from '../store'
  import Chip from './Chip.svelte'
  import { eraName, taskLabel } from './labels'
  import { ARCHIVE_BADGES, archiveReason } from './taskCatalog'
  import { inputChips, outputChips } from './taskChips'

  $: archivedTasks = content.tasks.flatMap((task) => {
    const reason = archiveReason($game, task)
    return reason ? [{ task, reason }] : []
  })
  $: archivedModes = content.nodes.flatMap((node) =>
    node.modes.filter((mode) => $game.archivedModes[modeKey(node.id, mode.id)]).map((mode) => ({ node, mode })),
  )
</script>

{#if archivedTasks.length || archivedModes.length}
  <div class="panel invention-archive">
    <h2>アーカイブ</h2>
    {#each archivedModes as { node, mode } (modeKey(node.id, mode.id))}
      <div class="task archive-item">
        <div class="trow">
          <div class="name">
            <span class="badge done-badge">{ARCHIVE_BADGES.manual}</span>
            {node.name}・{mode.name}
          </div>
          <button class="mini" on:click={() => unarchiveMode(node.id, mode.id)} title="地図の選択肢に戻す">戻す</button>
        </div>
        <div class="reqs">
          <Chip kind="out">🗺 探索モード（地図の「{node.name}」で選択できるようになります）</Chip>
        </div>
      </div>
    {/each}
    {#each archivedTasks as { task, reason } (task.id)}
      <div class="task archive-item">
        <div class="trow">
          <div class="name">
            <span class="badge done-badge">{ARCHIVE_BADGES[reason]}</span>
            {taskLabel(task)}
          </div>
          {#if reason === 'manual'}
            <button class="mini" on:click={() => unarchiveTask(task.id)} title="一覧に戻す">戻す</button>
          {/if}
        </div>
        <div class="reqs">
          {#if reason === 'monument'}
            <Chip kind="out">🏛 記念碑を建立（{eraName(task.monument ?? '')}バッジ獲得）</Chip>
          {:else if reason === 'growthMaxed'}
            <Chip kind="out">👥育成枠 {$game.grown[task.id] ?? 0}/{$game.growCap[task.id] ?? 0}（満員・関連発明すべて取得済み）</Chip>
          {:else}
            {#if reason === 'manual'}
              {#each inputChips(task, $game) as chip}<Chip kind="req" ok={chip.ok}>{chip.label}</Chip>{/each}
              <span class="arrow">→</span>
            {/if}
            {#each outputChips(task, $game) as chip}<Chip kind="out">{chip.label}</Chip>{/each}
          {/if}
        </div>
      </div>
    {/each}
  </div>
{/if}
