<script module lang="ts">
  type Point = [number, number]

  const radius = 2
  const margin = 16
  const pageImages = new Map<string, string>()

  function pageBlock(minX: number, maxX: number, minY: number, maxY: number, depth: number, scale: number) {
    const left = Math.round(minX * scale) / scale
    const bottom = Math.round(maxY * scale) / scale
    const pixel = 1 / scale
    const corners = (offset: number) => ({
      topLeft: [left - offset + radius, minY + offset + radius] as Point,
      bottomLeft: [left - offset + radius, bottom + offset - radius] as Point,
      bottomRight: [maxX - offset - radius, bottom + offset - radius] as Point
    })
    const point = (center: Point, degrees: number): Point => {
      const angle = (degrees * Math.PI) / 180
      return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]
    }
    const front = corners(0)
    const back = corners(depth)

    let path = ''
    const move = ([x, y]: Point) => (path += `M${x} ${y}`)
    const line = ([x, y]: Point) => (path += `L${x} ${y}`)
    const arc = (center: Point, from: number, to: number) => {
      line(point(center, from))
      const [x, y] = point(center, to)
      path += `A${radius} ${radius} 0 0 ${to > from ? 1 : 0} ${x} ${y}`
    }
    const take = () => {
      const result = path
      path = ''
      return result
    }
    const pageLine = (offset: number) => {
      const corner = corners(offset)
      move(point(corner.topLeft, 225))
      arc(corner.topLeft, 225, 180)
      arc(corner.bottomLeft, 180, 90)
      arc(corner.bottomRight, 90, 45)
    }

    move(point(front.topLeft, 225))
    line([maxX, minY])
    arc(front.bottomRight, 0, 45)
    arc(back.bottomRight, 45, 90)
    arc(back.bottomLeft, 90, 180)
    arc(back.topLeft, 180, 225)
    path += 'Z'
    const silhouette = take()

    move(point(front.topLeft, 225))
    arc(back.topLeft, 225, 180)
    arc(back.bottomLeft, 180, 135)
    arc(front.bottomLeft, 135, 180)
    arc(front.topLeft, 180, 225)
    path += 'Z'
    const side = take()

    move(point(front.bottomLeft, 135))
    arc(back.bottomLeft, 135, 90)
    arc(back.bottomRight, 90, 45)
    arc(front.bottomRight, 45, 90)
    arc(front.bottomLeft, 90, 135)
    path += 'Z'
    const bottomFace = take()

    for (let offset = 2 * pixel; offset < depth - pixel; offset += 2 * pixel) {
      pageLine(offset - pixel / 2)
    }
    const lines = take()

    const edge = depth - pixel / 2
    pageLine(edge)
    const corner = corners(edge)
    for (const [from, to, degrees] of [
      [front.topLeft, corner.topLeft, 225],
      [front.bottomLeft, corner.bottomLeft, 135],
      [front.bottomRight, corner.bottomRight, 45]
    ] as const) {
      move(point(from, degrees))
      line(point(to, degrees))
    }
    const outline = take()

    return { silhouette, side, bottom: bottomFace, lines, outline, pixel }
  }

  function pagesImage(minX: number, width: number, coverHeight: number, depth: number, scale: number, dark: boolean) {
    const key = `${width}|${scale}|${dark}`
    const cached = pageImages.get(key)
    if (cached) return cached

    const block = pageBlock(minX, width, 0, coverHeight, depth, scale)
    const gray = (light: number, darkValue: number) => {
      const value = Math.round((dark ? darkValue : light) * 255)
      return `rgb(${value}, ${value}, ${value})`
    }
    const shadow = Math.min(1, (width - minX) / 120)

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 2 * margin}" height="${coverHeight + depth + 2 * margin}">
      <defs>
        <linearGradient id="bottom" gradientUnits="userSpaceOnUse" x1="${minX}" y1="0" x2="${width}" y2="0">
          <stop offset="0.94" stop-color="${gray(0.88, 0.46)}" />
          <stop offset="1" stop-color="${gray(0.72, 0.32)}" />
        </linearGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="${4 * shadow}" stdDeviation="${4 * shadow}" flood-color="${dark ? 'white' : 'black'}" flood-opacity="${dark ? 0.12 : 0.4}" />
        </filter>
      </defs>
      <g transform="translate(${margin} ${margin})">
        <path d="${block.silhouette}" fill="${gray(0.8, 0.26)}" filter="url(#shadow)" />
        <path d="${block.side}" fill="${gray(0.94, 0.6)}" />
        <path d="${block.bottom}" fill="url(#bottom)" />
        <path d="${block.lines}" fill="none" stroke="rgba(0, 0, 0, 0.16)" stroke-width="${block.pixel}" />
        <path d="${block.outline}" fill="none" stroke="${gray(0.75, 0.27)}" stroke-width="${block.pixel}" />
      </g>
    </svg>`
    const image = `data:image/svg+xml,${encodeURIComponent(svg)}`

    if (pageImages.size > 32) pageImages.clear()
    pageImages.set(key, image)
    return image
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import { shellConfig } from './shellConfig.svelte'
  import { resolvedScheme } from './theme.svelte'
  import { BadgeCheck, Check, CircleCheck } from '@lucide/svelte'

  let {
    title,
    author,
    src,
    bunko = false,
    isSelected,
    isSelecting,
    disableHover = false,
    isFinished,
    class: className,
    children
  }: {
    title: string
    author?: string | null
    src: string | null
    class?: string
    bunko?: boolean
    disableHover?: boolean
    isSelecting?: boolean
    isSelected?: boolean
    isFinished?: boolean
    children?: Snippet
  } = $props()

  const aspectRatio = 0.709

  let width = $state(0)
  let scale = $state(window.devicePixelRatio || 1)

  function color(hue: number, saturation: number, brightness: number) {
    const channel = (n: number) => {
      const k = (n + hue * 6) % 6
      return Math.round((brightness - brightness * saturation * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
    }
    return `rgb(${channel(5)}, ${channel(3)}, ${channel(1)})`
  }

  const gradient = $derived.by(() => {
    let hash = 0xcbf29ce484222325n
    for (const byte of new TextEncoder().encode(title)) {
      hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
    }
    const hue = Number(hash % 3600n) / 3600
    return `linear-gradient(to bottom right, ${color(hue, 0.42, 0.6)}, ${color((hue + 0.06) % 1, 0.58, 0.6 * 0.61)})`
  })

  function depthOf(coverWidth: number) {
    return Math.max(4, Math.round((coverWidth * 0.02 * scale) / 2) * 2) / scale
  }

  const coverWidth = $derived(width - depthOf(width))
  const depth = $derived(depthOf(coverWidth))
  const coverHeight = $derived(coverWidth / aspectRatio)
  const minX = $derived(width - coverWidth)

  const pages = $derived(
    width > 0 ? pagesImage(minX, width, coverHeight, depth, scale, resolvedScheme() === 'dark') : null
  )

  let isHovered = $state(false)
</script>

<svelte:window onresize={() => (scale = window.devicePixelRatio || 1)} />

{#snippet image()}
  <div class="[container-type:inline-size] h-full w-full overflow-hidden">
    {#if src && shellConfig.bookshelfCoverMode !== 'Hide'}
      <img
        {src}
        alt=""
        decoding="async"
        class="h-full w-full rounded object-cover"
        style:filter={shellConfig.bookshelfCoverMode === 'Blur' ? 'blur(5cqw)' : ''}
      />
    {:else}
      <div
        class="flex h-full flex-col gap-[8cqw] px-[8cqw] pt-[13.333cqw] pb-[8cqw] text-center text-white"
        style:background={gradient}
      >
        <span class="line-clamp-5 text-[10cqw] leading-snug font-semibold">{title}</span>
        {#if author}
          <span class="mt-auto line-clamp-2 text-[8cqw] leading-snug font-medium text-white/75">{author}</span>
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

{#if bunko}
  <div
    class={['relative aspect-5/7 select-none', className]}
    onmouseenter={() => (isHovered = !disableHover)}
    onmouseleave={() => (isHovered = false)}
  >
    <!-- bottom -->
    <div
      class={[
        'absolute top-3 bottom-0 left-[10px] w-full rounded-xs bg-base-200 shadow',
        isSelected && 'ring-2 ring-primary/80 transition duration-200 ease-out'
      ]}
    ></div>
    <!-- center -->
    <div
      class="absolute top-1.5 bottom-0 left-[5px] w-full rounded-xs bg-base-100 shadow"
      style:transform-origin="left center"
      style:perspective="3000px"
      style:transform={`rotateY(${isHovered ? -17 : 0}deg)`}
      style:transition="transform 600ms cubic-bezier(0.19, 1.74, 0.47, 0.62) 50ms"
    ></div>
    <!-- top -->
    <div
      class={[
        'absolute inset-0 overflow-hidden rounded-xs bg-muted shadow',
        isSelected && 'ring-2 ring-primary/80 transition duration-200 ease-out'
      ]}
      style:perspective="3000px"
      style:transform-origin="left center"
      style:transform={`rotateY(${isHovered ? -27 : 0}deg)`}
      style:transition="transform 600ms cubic-bezier(0.19, 1.74, 0.47, 0.62)"
    >
      {#if isSelecting}
        <div class={['absolute inset-0 rounded-xs transition-colors', isSelected && 'bg-primary/30']}>
          <button class="absolute top-1.5 right-1.5">
            <span
              aria-hidden="true"
              class={[
                'grid size-8 place-items-center rounded-xl bg-glass shadow backdrop-blur-xs lg:size-6',
                isSelected &&
                  'bg-primary text-primary-foreground backdrop-blur-none transition-colors duration-200 ease-out'
              ]}
            >
              {#if isSelected}
                <Check class="size-6 sm:size-4" />
              {/if}
            </span>
          </button>
        </div>
      {/if}
      {#if isFinished && !isSelecting}
        <BadgeCheck
          class="absolute right-1.5 bottom-1.5 size-8 fill-primary text-white drop-shadow lg:size-6"
          strokeWidth={2.5}
        />
      {/if}
      {@render image()}
    </div>
  </div>
{:else}
  {@render image()}
{/if}
