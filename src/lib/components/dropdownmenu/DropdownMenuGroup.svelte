<script lang="ts" generics="T">
  import { DropdownMenu, type DropdownMenuGroupProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props<T> = DropdownMenuGroupProps & {
    items?: T[]
    item?: Snippet<[T]>
  }

  let { items, item, children, ...rest }: Props<T> = $props()
</script>

<DropdownMenu.Group {...rest}>
  {#if items}
    {#each items as value}
      <DropdownMenu.Item>
        {@render item?.(value)}
      </DropdownMenu.Item>
    {/each}
  {/if}
  {@render children?.()}
</DropdownMenu.Group>
