<script lang="ts">
  import { ToggleGroup, type ToggleGroupItemProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props = Omit<ToggleGroupItemProps, 'children'> & {
    children?: Snippet
  }

  let { children, value = $bindable(), ...rest }: Props = $props()
</script>

<ToggleGroup.Item {...rest} class={['h-7 rounded-lg bg-background',value]} {value}>
  {@render children?.()}
</ToggleGroup.Item>
