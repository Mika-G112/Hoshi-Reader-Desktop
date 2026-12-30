<script lang="ts">
  import type { Snippet } from 'svelte'

  let { label, compact = false, children }: { label: string; compact?: boolean; children: Snippet } = $props()
</script>

{#if compact}
  {@render children()}
{:else}
  <div class="flex h-8 items-center justify-between px-0.5">
    <span class="text-sm">{label}</span>
    {@render children()}
  </div>
{/if}
