<script lang="ts">
  import { okMark } from './labels'

  /** use：占有する人手・道具 / req：消費する素材 / food：食料 / out：生成物 */
  export let kind: 'use' | 'req' | 'food' | 'out'
  export let ok = true
  /** ✓・✗ を頭に付けるか */
  export let marked = false
</script>

<span class={kind} class:ok={kind === 'req' && ok} class:bad={!ok}>{marked ? `${okMark(ok)} ` : ''}<slot /></span>
