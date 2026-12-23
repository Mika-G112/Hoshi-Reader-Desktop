<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { ToggleGroup, type ToggleGroupRootProps } from 'bits-ui'
  import type { Component, Snippet } from 'svelte'

  type Item = {
    icon?: LucideIcon | Component
    label: string
  }

  type Props = Omit<ToggleGroupRootProps, 'value' | 'onValueChange' | 'type'> & {
    value: string
    items?: Item[]
    item?: Snippet<[Item]>
  }

  let { items, item, value = $bindable(), children, ...rest }: Props = $props()

  function getValue() {
    return value
  }

  function setValue(newValue: string) {
    if (newValue) value = newValue
  }
</script>

<ToggleGroup.Root
  {...rest}
  type="single"
  bind:value={getValue, setValue}
  class="grid rounded-xl bg-muted-foreground-glass p-1"
  style="grid-template-columns: repeat({items?.length}, minmax(0, 1fr))"
>
  {#if item}
    {#each items as value}
      <ToggleGroup.Item
        class={[
          'flex h-7 items-center justify-center gap-2 rounded-lg px-2 text-sm select-none',
          'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow'
        ]}
        value={value.label}
      >
        {@render item(value)}
      </ToggleGroup.Item>
    {/each}
  {:else if children}
    {@render children()}
  {/if}
</ToggleGroup.Root>
