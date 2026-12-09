<script lang="ts">
  import { badges, content, resetGame, startFromCleared } from '../store'

  $: jumps = content.eras.map((era, index) => ({ ...era, index })).filter((era) => $badges[era.id])

  function confirmReset() {
    if (confirm('セーブデータを削除し、ゲームを最初からやり直します。\n進行状況・資源・発明はすべて失われます。よろしいですか？')) resetGame()
  }

  function confirmJump(index: number, name: string) {
    if (confirm(`「${name}クリア」の状態から新しく始めます。\n現在の進行は失われます（バッジは残ります）。よろしいですか？`)) startFromCleared(index)
  }
</script>

<div class="panel reset-panel">
  {#if jumps.length}
    <div class="jump-list">
      <div class="jump-head muted">🏛 時代ジャンプ（バッジ獲得済み）</div>
      {#each jumps as era (era.id)}
        <button class="jump-btn" type="button" on:click={() => confirmJump(era.index, era.name)}>{era.name}クリアから始める</button>
      {/each}
    </div>
  {:else}
    <p class="reset-hint muted">🏛 各時代の全発明を達成しモニュメントを建てると、以後その時代のクリア状態から始められます。</p>
  {/if}
  <button class="reset-btn" type="button" on:click={confirmReset}>データをリセット</button>
  <p class="reset-hint muted">セーブを削除し、最初からやり直します（獲得バッジは残ります）。</p>
</div>
