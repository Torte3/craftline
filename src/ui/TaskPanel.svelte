<script lang="ts">
  import { content, game } from '../store'
  import OptionPicker from './OptionPicker.svelte'
  import TaskRow from './TaskRow.svelte'
  import { TASK_CATEGORIES, archiveReason, materialOptions, taskCategory, usesMaterial, type MaterialSide, type TaskCategory } from './taskCatalog'

  let selectedCategories: TaskCategory[] = []
  let selectedEras: number[] = []
  let material = ''
  let materialSide: MaterialSide = 'either'

  const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  $: shownTasks = content.tasks.filter((t) => $game.discovered[t.id] && !archiveReason($game, t))
  $: filtered = shownTasks.filter(
    (t) =>
      (selectedCategories.length === 0 || selectedCategories.includes(taskCategory(t))) &&
      (selectedEras.length === 0 || selectedEras.includes(content.taskEra[t.id])) &&
      usesMaterial(t, material, materialSide),
  )
  $: groups = TASK_CATEGORIES.map((c) => ({ ...c, tasks: filtered.filter((t) => taskCategory(t) === c.id) })).filter(
    (g) => g.tasks.length > 0,
  )
</script>

<div class="panel">
  <h2>タスク（実行＝キューに1つ／空いた人手で自動的に同時処理）</h2>
  <div class="task-filters">
    <div class="task-chip-row">
      {#each TASK_CATEGORIES as c}
        <button class="task-chip" class:on={selectedCategories.includes(c.id)} type="button" on:click={() => (selectedCategories = toggle(selectedCategories, c.id))}>
          {c.label}
        </button>
      {/each}
      {#if selectedCategories.length}
        <button class="mini" type="button" on:click={() => (selectedCategories = [])}>クリア</button>
      {/if}
    </div>
    <div class="task-chip-row">
      {#each content.eras as era, i}
        <button class="task-chip" class:on={selectedEras.includes(i)} type="button" on:click={() => (selectedEras = toggle(selectedEras, i))}>
          {era.name}
        </button>
      {/each}
      {#if selectedEras.length}
        <button class="mini" type="button" on:click={() => (selectedEras = [])}>クリア</button>
      {/if}
    </div>
    <div class="task-material-row">
      <OptionPicker
        options={materialOptions(shownTasks)}
        bind:value={material}
        placeholder="🔎 素材・道具で絞り込み…"
        clearable
        clearLabel="（絞り込みなし）"
        columns={3}
      />
      {#if material}
        <select class="task-material-side" bind:value={materialSide}>
          <option value="either">素材／生成物どちらでも</option>
          <option value="input">素材側に含む</option>
          <option value="output">生成物側に含む</option>
        </select>
        <button class="mini" type="button" on:click={() => (material = '')}>クリア</button>
      {/if}
    </div>
  </div>
  {#if groups.length === 0}
    <div class="empty">条件に一致するタスクはありません。</div>
  {/if}
  {#each groups as g (g.id)}
    <h3 class="task-category">{g.label} <span class="task-category-count">{g.tasks.length}</span></h3>
    {#each g.tasks as task (task.id)}
      <TaskRow {task} />
    {/each}
  {/each}
</div>
