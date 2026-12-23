<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { DropdownMenu, type DropdownMenuRadioGroupProps } from 'bits-ui'
  import type { Snippet, Component } from 'svelte'

  type Item = {
    icon?: LucideIcon | Component
    label: string
  }

  type Props = DropdownMenuRadioGroupProps & {
    closeOnSelect?: boolean
    items?: Item[]
    item?: Snippet<[Item, boolean]>
    groupLabel?: Snippet
  }

  let { items, closeOnSelect = false, item, children, groupLabel, ...rest }: Props = $props()
</script>

<DropdownMenu.RadioGroup {...rest}>
  {#if groupLabel}
    <DropdownMenu.GroupHeading>
      {@render groupLabel()}
    </DropdownMenu.GroupHeading>
  {/if}
  {@render children?.()}
  {#if item}
    {#each items as value}
      <DropdownMenu.RadioItem value={value.label} {closeOnSelect}>
        {#snippet children({ checked })}
          {@render item(value, checked)}
        {/snippet}
      </DropdownMenu.RadioItem>
    {/each}
  {/if}
</DropdownMenu.RadioGroup>
