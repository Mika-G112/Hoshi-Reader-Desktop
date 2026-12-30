<script lang="ts">
  import type { Snippet } from 'svelte'

  let { title, compact = false, children }: { title: string; compact?: boolean; children: Snippet } = $props()
</script>

<div class="rounded-lg border p-4">
  <div>
    <h2 class="mb-4 text-base font-medium">{title}</h2>
    <div class="flex flex-col gap-2">
      {@render children()}
    </div>
  </div>
</div>
