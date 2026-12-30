<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { invoke } from '@tauri-apps/api/core'
  import { message, save } from '@tauri-apps/plugin-dialog'
  import { Check, Copy, Download, Images, X, ZoomIn, ZoomOut } from '@lucide/svelte'
  import { schemeUrl } from './scheme'
  import Button from './components/Button.svelte'
  import Dialog from './components/Dialog.svelte'
  import ZoomableImage from './ZoomableImage.svelte'

  let {
    open = $bindable(false),
    id,
    images,
    imageUrl
  }: {
    open?: boolean
    id: string
    images: string[]
    imageUrl?: string
  } = $props()

  let carouselEl = $state<HTMLDivElement>()
  let thumbStripEl = $state<HTMLDivElement>()
  const galleryImages = $derived(images.map(image => schemeUrl('book', `${id}/${encodeURI(image)}`)))
  let directImage = $state<string | null>(null)
  const displayedImages = $derived(directImage ? [directImage] : galleryImages)
  let galleryIndex = $state(0)
  let galleryViews = $state<ReturnType<typeof ZoomableImage>[]>([])
  const galleryZoom = $derived(galleryViews[galleryIndex]?.getZoom() ?? 1)

  let galleryCopied = $state(false)

  async function copyGalleryImage() {
    const index = Math.round(carouselEl!.scrollLeft / carouselEl!.clientWidth)
    const png = fetch(displayedImages[index])
      .then(response => response.blob())
      .then(blob => createImageBitmap(blob))
      .then(bitmap => {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
        return canvas.convertToBlob()
      })
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      galleryCopied = true
      setTimeout(() => (galleryCopied = false), 1500)
    } catch (error) {
      await message(String(error), { title: 'Error', kind: 'error' })
    }
  }

  async function downloadGalleryImage() {
    const index = Math.round(carouselEl!.scrollLeft / carouselEl!.clientWidth)
    const image = new URL(displayedImages[index])
    const destination = await save({ defaultPath: decodeURIComponent(image.pathname.split('/').pop()!) })
    if (!destination) return
    try {
      await invoke('save_book_image', { path: image.pathname, destination })
    } catch (error) {
      await message(String(error), { title: 'Error', kind: 'error' })
    }
  }

  function galleryScroll(dir: 1 | -1) {
    if (!carouselEl?.clientWidth) return
    const current = Math.round(carouselEl.scrollLeft / carouselEl.clientWidth)
    galleryGoTo(current + dir)
  }

  function galleryGoTo(i: number) {
    if (!carouselEl?.clientWidth || !displayedImages.length) return
    const next = Math.max(0, Math.min(i, displayedImages.length - 1))
    carouselEl.scrollTo({ left: next * carouselEl.clientWidth, behavior: 'instant' })
    onCarouselScroll()
  }

  function onCarouselScroll() {
    if (!carouselEl?.clientWidth) return
    const i = Math.round(carouselEl.scrollLeft / carouselEl.clientWidth)
    if (i === galleryIndex) return
    galleryIndex = i
    thumbStripEl?.children[i]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    })
  }

  let lastGalleryWheel = 0
  function onGalleryWheel(dx: number, dy: number) {
    const now = performance.now()
    if (now - lastGalleryWheel < 50) return
    lastGalleryWheel = now
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (!delta) return
    galleryScroll(delta > 0 ? 1 : -1)
  }

  async function positionGallery() {
    const index = imageUrl ? galleryImages.findIndex(image => new URL(image).href === imageUrl) : galleryIndex
    directImage = index < 0 ? (imageUrl ?? null) : null
    galleryIndex = Math.max(index, 0)
    await tick()
    if (!open) return
    galleryGoTo(galleryIndex)
    thumbStripEl?.children[galleryIndex]?.scrollIntoView({ block: 'center' })
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      galleryScroll(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      galleryScroll(-1)
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      galleryViews[galleryIndex]?.setZoom(galleryZoom * 1.25)
    } else if (e.key === '-') {
      e.preventDefault()
      galleryViews[galleryIndex]?.setZoom(galleryZoom / 1.25)
    } else if (e.key === '0') {
      e.preventDefault()
      galleryViews[galleryIndex]?.reset()
    }
  }

  function onWheel(e: WheelEvent) {
    if (thumbStripEl?.contains(e.target as Node)) return
    e.preventDefault()
    onGalleryWheel(e.deltaX, e.deltaY)
  }

  $effect.pre(() => {
    if (!open) return
    untrack(positionGallery)
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      galleryViews[galleryIndex]?.reset(false)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
    }
  })
</script>

<Dialog bind:open showCloseButton={false} class="flex h-[90vh] max-w-none! flex-col overflow-hidden select-none">
  {#snippet title({ props })}
    <span {...props} class="sr-only">Gallery</span>
  {/snippet}

  <div class="flex shrink-0 items-center justify-between gap-2 border-b px-2 py-2 sm:px-4">
    <div class="flex min-w-0 items-center gap-2">
      <Images class="size-5 text-muted-foreground" />
      <span class="text-base font-semibold">Gallery</span>
      {#if displayedImages.length}
        <span class="truncate rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground tabular-nums">
          {galleryIndex + 1} / {displayedImages.length}
        </span>
      {/if}
    </div>
    <div class="flex shrink-0 items-center gap-1">
      {#if displayedImages.length}
        <div class="flex items-center rounded-xl bg-muted p-0.5">
          <Button
            variant="glass"
            class="size-8"
            aria-label="Zoom out"
            disabled={galleryZoom <= 1}
            onclick={() => galleryViews[galleryIndex]?.setZoom(galleryZoom / 1.25)}
          >
            <ZoomOut class="size-4" />
          </Button>
          <Button
            variant="glass"
            class="h-8 w-12 text-xs font-medium tabular-nums hover:bg-transparent"
            aria-label="Reset zoom"
            onclick={() => galleryViews[galleryIndex]?.reset()}
          >
            {galleryZoom.toFixed(1)}×
          </Button>
          <Button
            variant="glass"
            class="size-8"
            aria-label="Zoom in"
            disabled={galleryZoom >= 5}
            onclick={() => galleryViews[galleryIndex]?.setZoom(galleryZoom * 1.25)}
          >
            <ZoomIn class="size-4" />
          </Button>
        </div>
        <Button variant="ghost" class="size-8" aria-label="Download image" onclick={downloadGalleryImage}>
          <Download class="size-4" />
        </Button>
        <Button variant="ghost" class="size-8" aria-label="Copy image" onclick={copyGalleryImage}>
          {#if galleryCopied}
            <Check class="size-4 text-success" />
          {:else}
            <Copy class="size-4" />
          {/if}
        </Button>
        <div class="mx-1 h-4 w-px bg-border"></div>
      {/if}
      <Button variant="ghost" class="size-8" aria-label="Close gallery" onclick={() => (open = false)}>
        <X class="size-4" />
      </Button>
    </div>
  </div>

  {#if displayedImages.length}
    <div class="flex min-h-0 flex-1">
      {#if displayedImages.length > 1}
        <div
          class="grid scrollbar-thin grid-cols-1 gap-2 overflow-y-auto overscroll-contain border-r p-3 lg:grid-cols-2"
          bind:this={thumbStripEl}
        >
          {#each displayedImages as image, i (image)}
            <button
              class={[
                'w-34 shrink-0 scroll-my-3 rounded-xs p-1 transition-colors focus-visible:ring-2 focus-visible:ring-primary',
                i === galleryIndex
                  ? 'bg-primary-glass ring-2 ring-primary'
                  : 'opacity-60 hover:bg-muted hover:opacity-100'
              ]}
              aria-label={`Image ${i + 1}`}
              aria-current={i === galleryIndex ? 'true' : undefined}
              onclick={() => galleryGoTo(i)}
            >
              <img src={image + '?w=256'} alt="" loading="lazy" class="aspect-5/7 w-full rounded object-cover" />
            </button>
          {/each}
        </div>
      {/if}
      <div
        class="flex min-w-0 flex-1 snap-x snap-mandatory scrollbar-none overflow-x-auto overflow-y-hidden bg-muted/50"
        bind:this={carouselEl}
        tabindex="-1"
        onscroll={onCarouselScroll}
      >
        {#each displayedImages as image, i (image)}
          <div class="h-full w-full shrink-0 snap-start">
            <ZoomableImage src={image} active={i === galleryIndex} bind:this={galleryViews[i]} />
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <div class="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
      <div class="grid size-14 place-items-center rounded-2xl bg-muted">
        <Images class="size-6" />
      </div>
      <span>No Images</span>
    </div>
  {/if}
</Dialog>
