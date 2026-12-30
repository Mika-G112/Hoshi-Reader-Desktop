<script lang="ts">
  import { ContextMenu } from 'bits-ui'
  import { ignoreRightButton, ignoreContextMenu } from './utils'

  type Props = ContextMenu.RootProps & {
    trigger?: NonNullable<ContextMenu.TriggerProps['child']>
    contentProps?: ContextMenu.ContentProps
    class?: string
  }

  let { open = $bindable(false), class: className, trigger, contentProps, children, ...rest }: Props = $props()
</script>

<ContextMenu.Root bind:open {...rest}>
  {#if trigger}
    <ContextMenu.Trigger child={trigger} />
  {/if}
  <ContextMenu.Portal>
    <ContextMenu.Content
      {...contentProps}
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
