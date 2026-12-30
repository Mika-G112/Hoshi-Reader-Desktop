<script lang="ts">
  import { DropdownMenu } from 'bits-ui'

  let {
    children,
    class: className,
    ...rest
  }: DropdownMenu.ItemProps & {
    class?: string
  } = $props()
</script>

<DropdownMenu.Item
  {...rest}
  class={[
    'item-hover-transition flex h-7 w-full items-center gap-2 rounded-lg px-2 text-sm text-foreground select-none hover:bg-muted-foreground-glass data-disabled:pointer-events-none data-disabled:opacity-50',
    className
  ]}
>
  {@render children?.()}
</DropdownMenu.Item>
