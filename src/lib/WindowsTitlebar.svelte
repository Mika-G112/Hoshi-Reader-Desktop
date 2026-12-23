<script lang="ts">
  import { onMount } from 'svelte'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { Copy, Minus, Square, X } from '@lucide/svelte'

  const win = getCurrentWindow()
  let fullscreen = $state(false)
  let maximized = $state(false)

  async function refreshWindowState() {
    try {
      const [isFullscreen, isMaximized] = await Promise.all([win.isFullscreen(), win.isMaximized()])
      fullscreen = isFullscreen
      maximized = isMaximized
    } catch (error) {
      console.error('Failed to read window state', error)
    }
  }

  onMount(() => {
    const unlisten = win.onResized(refreshWindowState)
    void unlisten.then(refreshWindowState).catch(console.error)

    return () => {
      void unlisten.then(stop => stop()).catch(console.error)
    }
  })
</script>

{#if !fullscreen}
  <div class="flex fixed h-8 w-full shrink-0 justify-end bg-primary select-none">
    <button class="grid w-10 place-items-center bg-transparent hover:bg-muted" onclick={() => win.minimize()}>
      <Minus class="size-4" />
    </button>
    <button class="grid w-10 place-items-center bg-transparent hover:bg-muted" onclick={() => win.toggleMaximize()}>
      {#if maximized}
        <Copy class="size-4" />
      {:else}
        <Square class="size-4" />
      {/if}
    </button>
    <button class="grid w-10 place-items-center bg-transparent hover:bg-muted" onclick={() => win.close()}>
      <X class="size-4" />
    </button>
  </div>
{/if}
