<script lang="ts">
  import { ContextMenu } from 'bits-ui'
  import { ignoreRightButton, ignoreContextMenu } from './utils'

  type Props = ContextMenu.SubProps & {
    trigger?: NonNullable<ContextMenu.SubTriggerProps['child']>
    class?: string
  }

  let { children, class: className, trigger, ...rest }: Props = $props()
</script>

<ContextMenu.Sub {...rest}>
  {#if trigger}
    <ContextMenu.SubTrigger openDelay={400} child={trigger} />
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
