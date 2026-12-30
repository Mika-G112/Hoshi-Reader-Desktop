<script lang="ts">
  import type { Snippet } from 'svelte'
  import { shellConfig, saveShellConfig } from './shellConfig.svelte'
  import { fade } from 'svelte/transition'

  let {
    open = $bindable(),
    header,
    children,
    footer,
    onscrollcapture
  }: {
    open: boolean
    header?: Snippet
    children: Snippet
    footer?: Snippet<[width: number | null]>
    onscrollcapture?: () => void
  } = $props()

  const MIN_WIDTH = 160
  const MAX_WIDTH = 384
  const CLOSE_AT = 48
  const OPEN_AT = 12

  const maxWidth = () => Math.min(MAX_WIDTH, window.innerWidth * 0.45)

  let resizeStart:
    | {
        id: number
        x: number
        width: number
        wasOpen: boolean
      }
    | undefined

  let dragWidth = $state<number>()

  const width = $derived(dragWidth ?? Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, shellConfig.sidebarWidth)))

  function startResize(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (event.button !== 0 || resizeStart) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)

    resizeStart = {
      id: event.pointerId,
      x: event.clientX,
      width: open ? Math.min(width, maxWidth()) : 0,
      wasOpen: open
    }
  }

  function resize(event: PointerEvent) {
    if (!resizeStart || resizeStart.id !== event.pointerId) return

    const next = resizeStart.width + event.clientX - resizeStart.x

    const threshold = resizeStart.wasOpen ? CLOSE_AT : OPEN_AT
    open = next >= threshold
    dragWidth = open ? Math.max(MIN_WIDTH, Math.min(maxWidth(), next)) : undefined
  }

  function finishResize(event: PointerEvent) {
    if (!resizeStart || resizeStart.id !== event.pointerId) return

    const next = dragWidth

    resizeStart = undefined
    dragWidth = undefined

    if (!open || next === undefined) return

    const newWidth = Math.round(next)

    if (newWidth === shellConfig.sidebarWidth) return

    shellConfig.sidebarWidth = newWidth
    saveShellConfig()
  }

  function cancelResize(event: PointerEvent) {
    if (!resizeStart || resizeStart.id !== event.pointerId) return

    open = resizeStart.wasOpen
    resizeStart = undefined
    dragWidth = undefined
  }
</script>

<div
  class={['relative max-w-[45vw] shrink-0 bg-background transition-[width] duration-250']}
  style:width="{open ? width : 0}px"
>
  <div class="h-full overflow-clip">
    {#if open}
      <aside
        class="flex h-full flex-col border-r py-2"
        style:min-width="{MIN_WIDTH}px"
        transition:fade={{ duration: 120 }}
      >
        {@render header?.()}

        <div
          class="scroll-fade-b-4 scroll-fade-t-4 min-h-0 flex-1 scroll-fade-y scrollbar-none overflow-y-auto"
          {onscrollcapture}
        >
          {@render children()}
        </div>

        {#if footer}
          <div class="flex shrink-0 items-center overflow-hidden px-2">
            {@render footer(Math.max(0, width - 20))}
          </div>
        {/if}
      </aside>
    {/if}
  </div>

  <div
    role="separator"
    aria-orientation="vertical"
    class="group absolute inset-y-0 -right-1 z-10 flex w-2 cursor-col-resize touch-none justify-center"
    onpointerdown={startResize}
    onpointermove={resize}
    onpointerup={finishResize}
    onpointercancel={cancelResize}
    onlostpointercapture={cancelResize}
  >
    <div class="pointer-events-none w-px group-hover:bg-primary/50 group-active:bg-primary"></div>
  </div>
</div>
