<script lang="ts">
  import { Check, Info } from '@lucide/svelte'
  import { quintInOut } from 'svelte/easing'
  import { fly } from 'svelte/transition'

  let toast = $state<{ message: string; kind: 'success' | 'error' } | null>(
    null
  )

  let timer: ReturnType<typeof setTimeout> | null = null

  export function show(message: string, kind: 'success' | 'error' = 'success') {
    toast = { message, kind }
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => (toast = null), 3000)
  }
</script>

{#if toast}
  <div
    class="fixed inset-x-0 bottom-4 z-9999 flex justify-center pointer-events-none"
  >
    <div
      transition:fly={{
        y: 14,
        duration: 250,
        easing: quintInOut
      }}
      class="pointer-events-auto w-70 rounded-xl px-2 text-sm shadow backdrop-blur-lg bg-glass flex items-center gap-2 h-12"
      role="status"
    >
      {#if toast.kind === 'success'}
        <Check class="size-5" />
      {:else if toast.kind === 'error'}
        <Info class="size-5" />
      {/if}
      <span class="select-text whitespace-pre-line wrap-break-word">
        {toast.message}
      </span>
    </div>
  </div>
{/if}
