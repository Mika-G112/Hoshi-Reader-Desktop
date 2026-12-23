<script lang="ts" generics="T">
  import { ContextMenu, type ContextMenuGroupProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props<T> = ContextMenuGroupProps & {
    items?: T[]
    item?: Snippet<[T]>
  }

  let { items, item, children, ...rest }: Props<T> = $props()
</script>

<ContextMenu.Group {...rest}>
  {@render children?.()}
  {#if item}
    {#each items as value}
      <ContextMenu.Item>
        {@render item(value)}
      </ContextMenu.Item>
    {/each}
  {/if}
</ContextMenu.Group>
