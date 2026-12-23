<script lang="ts">
  import { Tooltip } from 'bits-ui'
  import type { Snippet } from 'svelte'

  let {
    tip,
    side = 'right',
    children
  }: {
    tip: string
    side?: 'top' | 'right' | 'bottom' | 'left'
    children: Snippet
  } = $props()
</script>

<Tooltip.Provider delayDuration={500}>
  <Tooltip.Root>
    <Tooltip.Trigger>
      {@render children()}
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Content
        {side}
        class={[
          'z-50 rounded-md bg-glass px-3 py-1.5 ml-1',
          'text-sm text-foreground shadow backdrop-blur-lg',
          'data-[state=delayed-open]:animate-tooltip-in',
          'data-[state=instant-open]:animate-tooltip-in',
          'data-[state=closed]:animate-tooltip-out'
        ]}
      >
        {tip}
      </Tooltip.Content>
    </Tooltip.Portal>
  </Tooltip.Root>
</Tooltip.Provider>
