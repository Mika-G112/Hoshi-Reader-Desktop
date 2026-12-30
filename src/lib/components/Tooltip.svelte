<script lang="ts">
  import { Tooltip } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props = Tooltip.RootProps & {
    trigger?: NonNullable<Tooltip.TriggerProps['child']>
    tip: string
    side?: 'top' | 'right' | 'bottom' | 'left'
    class?: string
    children?: Snippet
  }

  let { tip, side = 'right', trigger, children, class: className }: Props = $props()
</script>

<Tooltip.Root>
  <Tooltip.Trigger child={trigger} />

  <Tooltip.Portal>
    <Tooltip.Content
      {side}
      sideOffset={4}
      collisionPadding={8}
      class={[
        'z-50 rounded-md bg-glass px-3 py-1.5',
        'max-w-[min(20rem,var(--bits-tooltip-content-available-width,100vw),calc(100vw-16px))]',
        'text-sm wrap-anywhere whitespace-normal text-foreground shadow backdrop-blur-lg',
        'data-[state=delayed-open]:animate-tooltip-in',
        'data-[state=instant-open]:animate-tooltip-in',
        'data-[state=closed]:animate-tooltip-out',
        className
      ]}
    >
      {#if children}
        {@render children()}
      {:else}
        {tip}
      {/if}
    </Tooltip.Content>
  </Tooltip.Portal>
</Tooltip.Root>
