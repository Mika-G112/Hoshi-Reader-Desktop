<script lang="ts">
  import Button from './Button.svelte'
  import { X } from '@lucide/svelte'
  import { Dialog } from 'bits-ui'

  type Props = Dialog.RootProps &
    Omit<Dialog.ContentProps, 'child' | 'children' | 'ref' | 'title'> & {
      trigger?: NonNullable<Dialog.TriggerProps['child']>
      title?: NonNullable<Dialog.TitleProps['child']>
      disabled?: boolean
      showOverlay?: boolean
      showCloseButton?: boolean
      closeOnOutside?: boolean
    }

  let {
    open = $bindable(false),
    class: className,
    showCloseButton = true,
    closeOnOutside = true,
    escapeKeydownBehavior,
    showOverlay = true,
    title,
    trigger,
    children
  }: Props = $props()
</script>

<Dialog.Root bind:open>
  {#if trigger}
    <Dialog.Trigger child={trigger} />
  {/if}
  <Dialog.Portal>
    {#if showOverlay}
      <Dialog.Overlay class="fixed inset-0 isolate z-50 bg-black/20 dark:bg-black/40" />
    {/if}
    <Dialog.Content
      {escapeKeydownBehavior}
      interactOutsideBehavior={closeOnOutside ? 'close' : 'ignore'}
      onInteractOutside={event => {
        if (event.target instanceof Element && event.target.closest('[data-titlebar]')) {
          event.preventDefault()
        }
      }}
      class={[
        'fixed top-1/2 left-1/2 z-50 w-[80vw] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background text-sm text-foreground sm:max-w-lg',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {#if title}
        <Dialog.Title child={title} />
      {/if}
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
