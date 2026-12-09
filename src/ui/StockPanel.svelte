<script lang="ts">
  import { availability } from '../engine'
  import { revealedResourceIds } from '../engine/content'
  import { content, game } from '../store'

  $: revealed = revealedResourceIds($game, content)
  $: resources = content.resources.filter((r) => revealed.has(r.id))
  $: tools = content.equipment.filter((e) => ($game.equipment[e.id] ?? 0) > 0)
  $: free = availability($game, content)
</script>

<div class="panel">
  <h2>資源</h2>
  {#if resources.length}
    <div class="chips">
      {#each resources as r (r.id)}
        {@const amount = Math.floor($game.resources[r.id] ?? 0)}
        <span class="chip" class:chip-unseen={amount <= 0}>{r.name} <b>{amount}</b></span>
      {/each}
    </div>
  {:else}
    <div class="empty">まだ何も持っていない。「採取」から始めよう。</div>
  {/if}
</div>

<div class="panel">
  <h2>道具（特定タスクに必要・空き/合計）</h2>
  {#if tools.length}
    <div class="chips">
      {#each tools as e (e.id)}
        <span class="chip equip">🛠 {e.name} <b>{free.tools[e.id] ?? 0}</b><span class="muted">/{$game.equipment[e.id]}</span></span>
      {/each}
    </div>
  {:else}
    <div class="empty">まだ道具はない。素材を集めて作ろう。</div>
  {/if}
</div>
