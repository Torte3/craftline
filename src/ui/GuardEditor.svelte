<script lang="ts">
  import { hasConditions, type Guard, type GuardCond, type GuardOp } from '../engine'
  import OptionPicker from './OptionPicker.svelte'

  export let guard: Guard | undefined = undefined
  export let qtyOptions: { v: string; label: string }[] = []
  export let qtyLabel: (qty: string) => string = (qty) => qty
  /** 条件を満たさず止まっているか */
  export let blocked = false
  /** 確定したとき。null は条件なし */
  export let commit: (guard: Guard | null) => void

  const MAX_CONDS = 3
  const OP_LABELS: Record<GuardOp, string> = { '<': '<', '<=': '≤', '=': '=', '!=': '≠', '>=': '≥', '>': '>' }

  let open = false
  /** 確定を押すまで guard に反映しない下書き */
  let draft: Guard = { mode: 'and', conds: [] }
  let root: HTMLElement

  const newCond = (): GuardCond => ({ qty: qtyOptions[0]?.v ?? 'food', op: '<', value: 0 })

  function toggle() {
    open = !open
    if (open) draft = guard ? structuredClone(guard) : { mode: 'and', conds: [newCond()] }
  }

  function closeOnOutsideClick(e: MouseEvent) {
    if (open && !root.contains(e.target as Node)) open = false
  }

  function updateCond(i: number, patch: Partial<GuardCond>) {
    draft = { ...draft, conds: draft.conds.map((c, j) => (j === i ? { ...c, ...patch } : c)) }
  }

  const setOp = (i: number, op: string) => updateCond(i, { op: op as GuardOp })

  function confirmDraft() {
    commit(draft.conds.length ? draft : null)
    open = false
  }

  function summary(g: Guard): string {
    const parts = g.conds.map((c) => `${qtyLabel(c.qty)}${OP_LABELS[c.op]}${c.value}`)
    if (g.conds.length === 1) return parts[0]
    return g.mode === 'or' ? `${parts.join(' / ')}（いずれか）` : `${parts.join('・')}（すべて）`
  }
</script>

<svelte:window on:mousedown={closeOnOutsideClick} />
<span class="guard-block" bind:this={root}>
  <button class="guard-btn" class:on={hasConditions(guard)} on:click={toggle} title="実行条件（満たす間だけ実行）">条件</button>
  {#if hasConditions(guard)}
    <span class="guard-tag" class:blocked>{blocked ? '⏸' : '⚙'} {summary(guard)}{blocked ? '・停止中' : ''}</span>
  {/if}
  {#if open}
    <div class="guard-editor">
      <div class="guard-help muted">この条件を満たす間だけ実行（満たさなければ一時停止・満たせば再開）。確定を押すまで反映されません</div>
      {#each draft.conds as c, i (i)}
        <div class="guard-cond">
          <span class="guard-qty">
            <OptionPicker options={qtyOptions} value={c.qty} on:change={(e) => updateCond(i, { qty: e.detail })} />
          </span>
          <select class="guard-op" value={c.op} on:change={(e) => setOp(i, e.currentTarget.value)}>
            {#each Object.entries(OP_LABELS) as [op, label]}<option value={op}>{label}</option>{/each}
          </select>
          <input class="guard-val" type="number" value={c.value} on:input={(e) => updateCond(i, { value: +e.currentTarget.value })} />
          <button class="guard-x" on:click={() => (draft = { ...draft, conds: draft.conds.filter((_, j) => j !== i) })} title="この条件を削除">×</button>
        </div>
      {/each}
      <div class="guard-actions">
        {#if draft.conds.length < MAX_CONDS}
          <button class="mini" on:click={() => (draft = { ...draft, conds: [...draft.conds, newCond()] })}>＋条件</button>
        {/if}
        {#if draft.conds.length >= 2}
          <span class="guard-mode">
            <button class:on={draft.mode === 'and'} on:click={() => (draft = { ...draft, mode: 'and' })}>すべて</button>
            <button class:on={draft.mode === 'or'} on:click={() => (draft = { ...draft, mode: 'or' })}>いずれか</button>
          </span>
        {/if}
        <button class="mini" on:click={() => (draft = { mode: 'and', conds: [] })}>クリア</button>
        <button class="mini run" on:click={confirmDraft}>確定</button>
      </div>
    </div>
  {/if}
</span>
