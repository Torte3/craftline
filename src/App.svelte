<script lang="ts">
  import { freeHumans } from './engine'
  import { GAME_SPEEDS, content, game, gameSpeed, offlineSeconds, saveLoadFailed, setGameSpeed } from './store'
  import ArchivePanel from './ui/ArchivePanel.svelte'
  import GameMap from './ui/GameMap.svelte'
  import InventionList from './ui/InventionList.svelte'
  import RestartPanel from './ui/RestartPanel.svelte'
  import StockPanel from './ui/StockPanel.svelte'
  import TaskPanel from './ui/TaskPanel.svelte'
  import TeamList from './ui/TeamList.svelte'
  import { durationLabel } from './ui/labels'

  $: idleHumans = freeHumans($game, content)
  $: foodPercent = Math.max(0, Math.min(100, ($game.food / $game.foodMax) * 100))
</script>

<div class="wrap">
  <header>
    <h1>CraftLine</h1>
    <span class="era-badge">{content.name}</span>
    <div class="stat" title="空き / 現在 ／ 人口上限（研究で解放）">
      👤 人手 <b class:low={idleHumans <= 0}>{idleHumans}</b>
      <span class="muted">/ {$game.humans} ／ 上限 {$game.humanCap}</span>
    </div>
    <div class="foodbar">
      <div class="label">🔥 食料ゲージ（労働の維持コスト） {Math.floor($game.food)} / {$game.foodMax}</div>
      <div class="track"><div class="fill" style="width:{foodPercent}%"></div></div>
    </div>
    <div class="speed-ctl" title="チートモード：時間加速（テストプレイ用）">
      <span class="muted">⏩</span>
      {#each GAME_SPEEDS as speed}
        <button class="mini" class:on={$gameSpeed === speed} on:click={() => setGameSpeed(speed)}>{speed}×</button>
      {/each}
    </div>
  </header>

  {#if saveLoadFailed}
    <div class="notice bad">
      セーブデータの復元中にエラーが発生したため、初期状態から開始しています（詳細はブラウザのコンソールを確認してください）。
    </div>
  {:else if offlineSeconds >= 60}
    <div class="notice">おかえりなさい。放置していた約 {durationLabel(offlineSeconds)} ぶん進めました。</div>
  {/if}

  {#each content.gates.slice(0, $game.gatesCleared) as gate}
    <div class="banner">🏺 {gate.message}</div>
  {/each}

  <section class="map-section" aria-label="地図">
    <GameMap />
  </section>

  <div class="grid">
    <div class="side">
      <StockPanel />
      <TeamList />
      <InventionList />
      <RestartPanel />
    </div>
    <div>
      <TaskPanel />
      <ArchivePanel />
    </div>
  </div>
</div>
