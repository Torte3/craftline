<script lang="ts">
  import { createEventDispatcher } from 'svelte'

  /** group を付けると、左のタブで分けて出す */
  export let options: { v: string; label: string; group?: string }[] = []
  export let value = ''
  export let placeholder = '選択…'
  /** 「なし」に戻す項目を出すか */
  export let clearable = false
  export let clearLabel = '（なし）'
  export let columns = 1

  const dispatch = createEventDispatcher<{ change: string }>()

  let open = false
  let query = ''
  let activeGroup = ''
  let root: HTMLElement

  $: groupNames = [...new Set(options.flatMap((o) => (o.group === undefined ? [] : [o.group])))]
  $: grouped = groupNames.length > 0
  $: selectedLabel = options.find((o) => o.v === value)?.label ?? placeholder
  $: shown = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options.filter((o) => !grouped || o.group === activeGroup)

  function toggle() {
    open = !open
    if (!open) return
    query = ''
    if (!groupNames.includes(activeGroup)) activeGroup = groupNames[0] ?? ''
  }

  function selectGroup(g: string) {
    activeGroup = g
    query = ''
  }

  function choose(v: string) {
    value = v
    open = false
    dispatch('change', v)
  }

  function closeOnOutsideClick(e: MouseEvent) {
    if (open && !root.contains(e.target as Node)) open = false
  }

  // autofocus 属性はアクセシビリティの警告が出るので action で入れる
  const focusOnMount = (node: HTMLElement) => node.focus()
</script>

<svelte:window on:mousedown={closeOnOutsideClick} />
<span class="opt-picker" bind:this={root}>
  <button class="opt-picker-btn" class:placeholder={!value} type="button" on:click={toggle}>{selectedLabel} ▾</button>
  {#if open}
    <div class="opt-picker-pop" class:grouped>
      {#if grouped}
        <div class="opt-picker-tabs">
          {#each groupNames as g}
            <button class="opt-picker-tab" class:on={g === activeGroup && !query} type="button" on:click={() => selectGroup(g)}>{g}</button>
          {/each}
        </div>
      {/if}
      <div class="opt-picker-body">
        <input class="opt-picker-search" type="text" placeholder="🔎 検索…" bind:value={query} use:focusOnMount />
        {#if clearable}
          <button class="opt-picker-clear-item" type="button" on:click={() => choose('')}>{clearLabel}</button>
        {/if}
        <div class="opt-picker-list" style="grid-template-columns: repeat({columns}, 1fr)">
          {#each shown as o (o.v)}
            <button class="opt-picker-item" class:sel={o.v === value} type="button" on:click={() => choose(o.v)}>{o.label}</button>
          {/each}
          {#if shown.length === 0}
            <div class="opt-picker-empty muted">一致する項目なし</div>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</span>
