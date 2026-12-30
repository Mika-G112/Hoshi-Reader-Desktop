<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { Copy, Minus, Square, X } from '@lucide/svelte'
  import { isMac, isWindows } from './platform'

  let {
    class: className,
    children,
    fullscreen = $bindable(false),
    onTitleClick
  }: {
    children?: Snippet
    class?: string
    fullscreen?: boolean
    onTitleClick?: () => void
  } = $props()

  const win = getCurrentWindow()
  let maximized = $state(false)
  let dragStart: { x: number; y: number } | null = null
  let dragged = false

  function onPointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (!event.isPrimary || event.button !== 0) return
    dragStart = { x: event.clientX, y: event.clientY }
    dragged = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent) {
    if (!event.isPrimary || !dragStart || !(event.buttons & 1)) return
    if (Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) <= 4) return
    dragStart = null
    dragged = true
    win.startDragging().catch(console.error)
  }

  async function refreshWindowState() {
    try {
      fullscreen = await win.isFullscreen()
      if (isWindows) maximized = await win.isMaximized()
    } catch (error) {
      console.error('Failed to read window state', error)
    }
  }

  onMount(() => {
    const unlisten = win.onResized(refreshWindowState)
    unlisten.then(refreshWindowState).catch(console.error)

    return () => {
      unlisten.then(stop => stop()).catch(console.error)
    }
  })
</script>

{#if !fullscreen}
  {#if isWindows}
    <div
      data-window-titlebar
      class={[
        'pointer-events-auto fixed inset-x-0 top-0 z-99 flex h-8 justify-end bg-transparent select-none',
        className
      ]}
    >
      <div data-tauri-drag-region>
        {@render children?.()}
      </div>

      <div class="w-full" data-tauri-drag-region></div>

      <div class="flex">
        <button class="grid w-10 place-items-center bg-transparent hover:bg-muted" onclick={() => win.minimize()}>
          <Minus class="size-3.5" />
        </button>

        <button class="grid w-10 place-items-center bg-transparent hover:bg-muted" onclick={() => win.toggleMaximize()}>
          {#if maximized}
            <Copy class="size-3 rotate-90" />
          {:else}
            <Square class="size-3" />
          {/if}
        </button>

        <button
          class="grid w-10 place-items-center bg-transparent hover:bg-red-500 hover:text-white"
          onclick={() => win.close()}
        >
          <X class="size-3.5" />
        </button>
      </div>
    </div>
  {:else if isMac && onTitleClick}
    <button
      type="button"
      aria-label="Toggle reader toolbar"
      data-window-titlebar
      class={['fixed inset-x-0 top-0 z-99 h-8 cursor-default bg-transparent select-none', className]}
      onpointerdown={onPointerDown}
      onpointermove={onPointerMove}
      onlostpointercapture={() => (dragStart = null)}
      onclick={event => {
        if (event.detail === 0 || (!dragged && event.detail === 1)) onTitleClick?.()
      }}
      ondblclick={() => {
        if (!dragged) win.toggleMaximize().catch(console.error)
      }}
    ></button>
  {/if}
{/if}
