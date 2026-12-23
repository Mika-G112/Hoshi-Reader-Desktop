<script lang="ts">
  import type { Snippet } from 'svelte'
  import Titlebar from './Titlebar.svelte'
  import { shellConfig, saveShellConfig } from './shellConfig.svelte'

  let {
    children,
    footer,
    onClose
  }: {
    children: Snippet
    footer?: Snippet<[width: number | null]>
    onClose: () => void
  } = $props()

  let sidebarEl: HTMLElement
  let resizeStart: { x: number; width: number } | null = null
  let dragWidth = $state<number>()
  const width = $derived(dragWidth ?? shellConfig.sidebarWidth)
</script>

<aside
  bind:this={sidebarEl}
  class="relative flex max-w-[45vw] shrink-0 flex-col border-r bg-background py-2"
  style:width="{width}px"
>
  <Titlebar />
  <div class="min-h-0 flex-1 scrollbar-none overflow-y-auto">
    {@render children()}
  </div>
  {#if footer}
    <div class="flex items-center overflow-hidden px-2">
      {@render footer(Math.max(0, width - 20))}
    </div>
  {/if}
  <div
    class="absolute inset-y-0 -right-1 z-10 w-1 cursor-col-resize touch-none hover:bg-primary"
    onpointerdown={event => {
      if (event.button !== 0) return

      event.preventDefault()

      resizeStart = {
        x: event.clientX,
        width: sidebarEl.getBoundingClientRect().width
      }

      event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onpointermove={event => {
      if (!resizeStart) return

      const next = resizeStart.width + event.clientX - resizeStart.x

      if (next <= 0) {
        resizeStart = null
        dragWidth = undefined
        onClose()
        return
      }

      dragWidth = Math.min(384, window.innerWidth * 0.45, next)
    }}
    onlostpointercapture={() => {
      if (!resizeStart) return

      resizeStart = null

      if (dragWidth === undefined) return

      shellConfig.sidebarWidth = Math.max(160, Math.round(dragWidth))
      dragWidth = undefined

      saveShellConfig()
    }}
  ></div>
</aside>
