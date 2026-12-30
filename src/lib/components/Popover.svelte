<script lang="ts">
  import { Popover } from 'bits-ui'
  import { X } from '@lucide/svelte'

  type Props = Popover.RootProps &
    Omit<Popover.ContentProps, 'child' | 'children' | 'ref'> & {
      trigger: NonNullable<Popover.TriggerProps['child']>
      disabled?: boolean
      showOverlay?: boolean
      showCloseButton?: boolean
      showArrow?: boolean
    }

  let {
    open = $bindable(false),
    onOpenChange,
    onOpenChangeComplete,
    trigger,
    disabled = false,
    showOverlay = false,
    showCloseButton = false,
    showArrow = false,
    sideOffset = 6,
    collisionPadding = 8,
    class: className,
    children,
    ...rest
  }: Props = $props()
</script>

<Popover.Root bind:open {onOpenChange} {onOpenChangeComplete}>
  <Popover.Trigger {disabled} child={trigger} />
  <Popover.Portal>
    {#if showOverlay}
      <Popover.Overlay class="fixed inset-0 z-50 bg-black/20 dark:bg-black/40" />
    {/if}
    <Popover.Content
      {...rest}
      {sideOffset}
      {collisionPadding}
      class={[
        'z-60 origin-(--bits-popover-content-transform-origin) rounded-xl bg-glass p-2 text-sm text-foreground shadow backdrop-blur-lg outline-none',
        'motion-safe:data-[state=closed]:animate-popover-out motion-safe:data-[state=open]:animate-popover-in',
        className
      ]}
    >
      {#if showArrow}
        <Popover.Arrow class="text-glass" />
      {/if}
      {#if showCloseButton}
        <Popover.Close
          aria-label="Close"
          class="absolute top-2 right-2 grid size-6 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X class="size-4" />
        </Popover.Close>
      {/if}
      <div
        class={[
          'max-h-[calc(var(--bits-popover-content-available-height)-1.5rem)] max-w-[calc(var(--bits-popover-content-available-width)-1.5rem)] overflow-auto',
          showCloseButton && 'pr-7'
        ]}
      >
        {@render children?.()}
      </div>
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
