<script lang="ts">
  import { DropdownMenu, type DropdownMenuItemProps } from 'bits-ui'
  import Button from '../Button.svelte'

  let {
    children,
    class: className,
    ...rest
  }: DropdownMenuItemProps & {
    class?: string
  } = $props()
</script>

<DropdownMenu.Item {...rest}>
  {#snippet child({ props })}
    <Button class={['h-7 w-full justify-start px-2 text-sm', className]} variant="glass" {...props}>
      {@render children?.()}
    </Button>
  {/snippet}
</DropdownMenu.Item>
