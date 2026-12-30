<script lang="ts">
  import { Check } from '@lucide/svelte'
  import { DropdownMenu } from 'bits-ui'

  let {
    children,
    class: className,
    showCheckIcon = true,
    ...rest
  }: DropdownMenu.RadioItemProps & {
    showCheckIcon?: boolean
  } = $props()
</script>

<DropdownMenu.RadioItem
  {...rest}
  class={[
    'item-hover-transition flex h-7 w-full items-center gap-2 rounded-lg px-2 text-sm text-foreground select-none hover:bg-muted-foreground-glass data-disabled:pointer-events-none data-disabled:opacity-50',
    className
  ]}
>
  {#snippet children({ checked })}
    {@render children?.({ checked })}
    {#if checked && showCheckIcon}
      <Check class="ml-auto size-4" />
    {/if}
  {/snippet}
</DropdownMenu.RadioItem>
