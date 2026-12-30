<script lang="ts">
  import { ContextMenu } from 'bits-ui'

  let {
    children,
    class: className,
    ...rest
  }: ContextMenu.ItemProps & {
    class?: string
  } = $props()
</script>

<ContextMenu.Item
  {...rest}
  class={[
    'item-hover-transition flex h-7 w-full items-center rounded-lg px-2 text-sm text-foreground select-none hover:bg-muted-foreground-glass data-disabled:pointer-events-none data-disabled:opacity-50',
    className
  ]}
>
  {@render children?.()}
</ContextMenu.Item>
