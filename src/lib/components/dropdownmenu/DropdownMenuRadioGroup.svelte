<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { DropdownMenu } from 'bits-ui'
  import type { Snippet, Component } from 'svelte'

  type Item = {
    icon?: LucideIcon | Component
    label: string
  }

  type Props = DropdownMenu.RadioGroupProps & {
    items?: Item[]
    item?: Snippet<[Item]>
  }

  let { items, item, children, ...rest }: Props = $props()
</script>

<DropdownMenu.RadioGroup {...rest}>
  {@render children?.()}
  {#if item}
    {#each items as value}
      {@render item(value)}
    {/each}
  {/if}
</DropdownMenu.RadioGroup>
