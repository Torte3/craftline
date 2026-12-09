<script lang="ts">
  import { content, game } from '../store'
  import { inventionEffect, taskLabel } from './labels'

  $: inventions = content.tasks.filter((t) => t.invention && $game.inventions[t.invention])
</script>

<div class="panel invention-done-panel">
  <h2>達成した発明</h2>
  {#if inventions.length}
    <div class="invention-done-list">
      {#each inventions as t (t.id)}
        <div class="invention-done-item">
          <span class="invention-done-name">{taskLabel(t)}</span>
          {#if inventionEffect(t)}<span class="invention-done-effect">{inventionEffect(t)}</span>{/if}
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty">まだ発明はない。</div>
  {/if}
</div>
