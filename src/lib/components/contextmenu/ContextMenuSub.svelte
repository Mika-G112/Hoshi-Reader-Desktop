<script lang="ts">
  import { ContextMenu, type ContextMenuSubProps } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { ignoreRightButton, ignoreContextMenu } from './utils'

  type Props = ContextMenuSubProps & {
    trigger?: Snippet<
      [
        {
          props: Record<string, unknown>
        }
      ]
    >
    class?: string
  }

  let { children, class: className, trigger, ...rest }: Props = $props()
</script>

<ContextMenu.Sub {...rest}>
  {#if trigger}
    <ContextMenu.SubTrigger openDelay={400}>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </ContextMenu.SubTrigger>
  {/if}
  <ContextMenu.Portal>
    <ContextMenu.SubContent
      onpointerdowncapture={ignoreRightButton}
      onpointerupcapture={ignoreRightButton}
      oncontextmenucapture={ignoreContextMenu}
      align="start"
      class={[
        'rounded-xl bg-glass p-1.5 shadow backdrop-blur-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {@render children?.()}
    </ContextMenu.SubContent>
  </ContextMenu.Portal>
</ContextMenu.Sub>
