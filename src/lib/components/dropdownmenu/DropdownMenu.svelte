<script lang="ts">
  import { DropdownMenu, type DropdownMenuRootProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props = DropdownMenuRootProps & {
    trigger?: Snippet<
      [
        {
          props: Record<string, unknown>
        }
      ]
    >
    width?: number | null
    class?: string
  }

  let { trigger, children, class: className, width, ...rest }: Props = $props()
</script>

<DropdownMenu.Root {...rest}>
  {#if trigger}
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </DropdownMenu.Trigger>
  {/if}

  <DropdownMenu.Portal>
    <DropdownMenu.Content
      style={{
        width: `${width}px`
      }}
      class={[
        'z-50 rounded-xl bg-glass p-1.5 shadow backdrop-blur-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {@render children?.()}
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
