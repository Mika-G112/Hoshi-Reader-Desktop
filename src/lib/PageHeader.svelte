<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    title,
    subtitle,
    children,
    actions
  }: { title: string; subtitle?: Snippet; children?: Snippet; actions?: Snippet } = $props()
</script>

<header class="@container min-h-0 gap-2 border-b px-2 pt-1 pb-3">
  <div class="flex items-baseline gap-2.5">
    <h1 class="shrink-0 text-lg leading-8 font-semibold">{title}</h1>
    {#if subtitle}
      <span class="truncate text-sm text-muted-foreground tabular-nums">{@render subtitle()}</span>
    {/if}
  </div>
  {@render children?.()}
  {#if actions}
    <div class="ml-auto flex shrink-100 items-center gap-2 whitespace-nowrap">
      {@render actions()}
    </div>
  {/if}
</header>
