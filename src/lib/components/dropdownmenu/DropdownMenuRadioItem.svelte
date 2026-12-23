<script lang="ts">
  import { Check } from '@lucide/svelte'
  import { DropdownMenu, type DropdownMenuRadioItemProps } from 'bits-ui'
  import Button from '../Button.svelte'
  let { children, ...rest }: DropdownMenuRadioItemProps = $props()
</script>

<DropdownMenu.RadioItem {...rest}>
  {#snippet children({ checked })}
    <Button class="h-7 w-full justify-start px-2 text-sm" variant="glass">
      {@render children?.({ checked })}
      {#if checked}
        <Check class="ml-auto size-4" />
      {/if}
    </Button>
  {/snippet}
</DropdownMenu.RadioItem>
