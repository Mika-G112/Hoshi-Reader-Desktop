<script lang="ts">
  import { Trash2, TriangleAlert } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import Dialog from './Dialog.svelte'
  import Button from './Button.svelte'

  type Props = {
    open: boolean
    onConfirm: () => void
    confirmLabel?: string
    title?: string | Snippet
    description?: string | Snippet
  }

  let { onConfirm, open = $bindable(false), title, description, confirmLabel = 'Confirm' }: Props = $props()
</script>

<Dialog
  bind:open
  class="flex min-h-32 max-w-85 flex-col p-4 sm:max-w-85!"
  showCloseButton={false}
  closeOnOutside={false}
>
  <div class="flex gap-4">
    <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
      <TriangleAlert className="size-4 text-destructive" />
    </div>
    <div class="w-full">
      {#if typeof title === 'string'}
        <h3 class="font-bold">{title}</h3>
      {:else if title}
        {@render title()}
      {/if}

      {#if typeof description === 'string'}
        <p class="mt-1 text-xs text-muted-foreground">
          {description}
        </p>
      {:else if description}
        {@render description()}
      {/if}
    </div>
  </div>
  <div class="mt-10 flex justify-end gap-1">
    <Button variant="outline" class="h-7 w-22 px-2" onclick={() => (open = false)}>Cancel</Button>
    <Button variant="destructive" class="h-7 min-w-22 px-2" onclick={onConfirm}>{confirmLabel}</Button>
  </div>
</Dialog>
