<script lang="ts">
  import { DropdownMenu } from 'bits-ui'

  type Props = DropdownMenu.SubProps & {
    trigger?: NonNullable<DropdownMenu.SubTriggerProps['child']>
    class?: string
  }

  let { children, class: className, trigger, ...rest }: Props = $props()
</script>

<DropdownMenu.Sub {...rest}>
  {#if trigger}
    <DropdownMenu.SubTrigger openDelay={400} child={trigger} />
  {/if}
  <DropdownMenu.Portal>
    <DropdownMenu.SubContent
      align="start"
      class={[
        'z-50 rounded-xl bg-glass p-1.5 shadow backdrop-blur-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {@render children?.()}
    </DropdownMenu.SubContent>
  </DropdownMenu.Portal>
</DropdownMenu.Sub>
