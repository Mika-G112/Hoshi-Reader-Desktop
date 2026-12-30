<script lang="ts">
  import { DropdownMenu } from 'bits-ui'

  type Props = DropdownMenu.RootProps & {
    trigger?: NonNullable<DropdownMenu.TriggerProps['child']>
    contentProps?: DropdownMenu.ContentProps
    width?: number | null
    class?: string
  }

  let { trigger, children, class: className, width, contentProps, ...rest }: Props = $props()
</script>

<DropdownMenu.Root {...rest}>
  {#if trigger}
    <DropdownMenu.Trigger child={trigger} />
  {/if}

  <DropdownMenu.Portal>
    <DropdownMenu.Content
      {...contentProps}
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
