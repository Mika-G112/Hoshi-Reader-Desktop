<script lang="ts">
  import { ContextMenu, type ContextMenuRootProps } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { ignoreRightButton, ignoreContextMenu } from './utils'

  type Props = ContextMenuRootProps & {
    trigger?: Snippet<
      [
        {
          props: Record<string, unknown>
        }
      ]
    >
    class?: string
  }

  let { open = $bindable(false), class: className, trigger, children, ...rest }: Props = $props()
</script>

<ContextMenu.Root bind:open {...rest}>
  {#if trigger}
    <ContextMenu.Trigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </ContextMenu.Trigger>
  {/if}
  <ContextMenu.Portal>
    <ContextMenu.Content
      onpointerdowncapture={ignoreRightButton}
      onpointerupcapture={ignoreRightButton}
      oncontextmenucapture={ignoreContextMenu}
      class={[
        'min-w-40 rounded-xl bg-glass p-1.5 shadow backdrop-blur-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {@render children?.()}
    </ContextMenu.Content>
  </ContextMenu.Portal>
</ContextMenu.Root>
