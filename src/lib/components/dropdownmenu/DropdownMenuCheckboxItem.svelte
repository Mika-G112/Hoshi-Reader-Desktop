<script lang="ts">
  import { DropdownMenu, type DropdownMenuCheckboxItemProps } from 'bits-ui'
  let { children, checked = $bindable(), ...rest }: DropdownMenuCheckboxItemProps = $props()
</script>

<DropdownMenu.CheckboxItem {...rest} bind:checked>
  {#snippet children({ checked, indeterminate })}
    {@render children?.({ checked, indeterminate })}
  {/snippet}
</DropdownMenu.CheckboxItem>
