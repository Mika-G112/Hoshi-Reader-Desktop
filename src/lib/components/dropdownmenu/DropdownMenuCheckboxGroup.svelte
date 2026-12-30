<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { DropdownMenu } from 'bits-ui'
  import type { Component, Snippet } from 'svelte'

  type Item = {
    icon?: LucideIcon | Component
    label: string
  }

  type Props = DropdownMenu.CheckboxGroupProps & {
    items?: Item[]
    item?: Snippet<[Item]>
  }

  let { items, children, item, ...rest }: Props = $props()
</script>

<DropdownMenu.CheckboxGroup {...rest}>
  {@render children?.()}

  {#if item}
    {#each items as value}
      {@render item(value)}
    {/each}
  {/if}
</DropdownMenu.CheckboxGroup>
