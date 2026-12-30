<script lang="ts" generics="T">
  import { ContextMenu } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props<T> = ContextMenu.GroupProps & {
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
