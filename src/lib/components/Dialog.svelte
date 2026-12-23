<script lang="ts">
  import Button from './Button.svelte'

  import { X } from '@lucide/svelte'
  import { Dialog, type DialogRootProps } from 'bits-ui'
  import type { Snippet } from 'svelte'

  type Props = DialogRootProps & {
    class?: string
    showCloseButton?: boolean
    closeOnOutside?: boolean
    title?: Snippet
    trigger?: Snippet<
      [
        {
          props: Record<string, unknown>
        }
      ]
    >
  }

  let {
    open = $bindable(false),
    class: className,
    showCloseButton = true,
    closeOnOutside = true,
    title,
    trigger,
    children
  }: Props = $props()
</script>

<Dialog.Root bind:open>
  {#if trigger}
    <Dialog.Trigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </Dialog.Trigger>
  {/if}
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 isolate z-50 bg-black/20 dark:bg-black/40" />
    <Dialog.Content
      interactOutsideBehavior={closeOnOutside ? 'close' : 'ignore'}
      class={[
        'fixed top-1/2 left-1/2 z-50 w-[80vw] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background text-sm text-foreground sm:max-w-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      <Dialog.Title class="text-base font-semibold">
        {@render title?.()}
      </Dialog.Title>
      {#if showCloseButton}
        <Dialog.Close class="absolute top-2 right-2">
          <Button variant="ghost" class="size-6">
            <X class="size-4" />
          </Button>
        </Dialog.Close>
      {/if}
      {@render children?.()}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
