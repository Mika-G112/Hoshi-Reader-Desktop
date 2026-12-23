<script lang="ts">
  import { DropdownMenu, type DropdownMenuSubProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props = DropdownMenuSubProps & {
    trigger?: Snippet<
      [
        {
          props: Record<string, unknown>
        }
      ]
    >
    class?: string
  }

  let { children, class: className, trigger, ...rest }: Props = $props()
</script>

<DropdownMenu.Sub {...rest}>
  {#if trigger}
    <DropdownMenu.SubTrigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </DropdownMenu.SubTrigger>
  {/if}
  <DropdownMenu.Portal>
    <DropdownMenu.SubContent
      align="start"
      class={[
        'z-50 rounded-xl bg-glass p-1.5 shadow backdrop-blur-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {@render children?.()}
    </DropdownMenu.SubContent>
  </DropdownMenu.Portal>
</DropdownMenu.Sub>
