<script lang="ts" generics="T">
  import { DropdownMenu } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props<T> = DropdownMenu.GroupProps & {
    items?: T[]
    item?: Snippet<[T]>
  }

  let { items, item, children, ...rest }: Props<T> = $props()
</script>

<DropdownMenu.Group {...rest}>
  {#if items}
    {#each items as value}
      {@render item?.(value)}
    {/each}
  {/if}
  {@render children?.()}
</DropdownMenu.Group>
