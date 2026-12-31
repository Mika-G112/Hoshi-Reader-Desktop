<script lang="ts">
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { isMac, isWindows } from './platform'

  let { class: className }: { class?: string } = $props()

  let fullscreen = $state(false)

  $effect(() => {
    if (!isMac) return
    const win = getCurrentWindow()
    win.isFullscreen().then(f => (fullscreen = f))
    const unlisten = win.onResized(async () => {
      fullscreen = await win.isFullscreen()
    })
    return () => {
      unlisten.then(f => f())
    }
  })
</script>

{#if !fullscreen}
  {#if isMac}
    <div
      data-tauri-drag-region
      data-titlebar
      class={['pointer-events-auto absolute top-0 left-0 z-99 shrink-0', className]}
    ></div>
  {:else if isWindows}
    <div
      data-tauri-drag-region
      data-titlebar
      class={['pointer-events-auto absolute top-0 left-0 z-99 shrink-0', className]}
    ></div>
  {/if}
{/if}
