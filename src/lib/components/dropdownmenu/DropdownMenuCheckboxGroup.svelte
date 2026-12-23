<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { DropdownMenu, type DropdownMenuCheckboxGroupProps } from 'bits-ui'
  import type { Component, Snippet } from 'svelte'

  type Item = {
    icon?: LucideIcon | Component
    label: string
  }

  type Props = DropdownMenuCheckboxGroupProps & {
    closeOnSelect?: boolean
    items?: Item[]
    item?: Snippet<[Item, boolean, boolean]>
  }

  let { items, closeOnSelect = false, children, item, ...rest }: Props = $props()
</script>

<DropdownMenu.CheckboxGroup {...rest}>
  {@render children?.()}

  {#if item}
    {#each items as value}
      <DropdownMenu.CheckboxItem value={value.label} {closeOnSelect}>
        {#snippet children({ checked, indeterminate })}
          {@render item(value, checked, indeterminate)}
        {/snippet}
      </DropdownMenu.CheckboxItem>
    {/each}
  {/if}
</DropdownMenu.CheckboxGroup>
