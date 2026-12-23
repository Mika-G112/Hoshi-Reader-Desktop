<script lang="ts">
  import { ContextMenu, type ContextMenuItemProps } from 'bits-ui'
  import Button from '../Button.svelte'

  let {
    children,
    class: className,
    ...rest
  }: ContextMenuItemProps & {
    class?: string
  } = $props()
</script>

<ContextMenu.Item {...rest}>
  {#snippet child({ props })}
    <Button class={['h-7 w-full justify-start px-2 text-sm', className]} variant="glass" {...props}>
      {@render children?.()}
    </Button>
  {/snippet}
</ContextMenu.Item>
