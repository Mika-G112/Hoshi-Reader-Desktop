<script lang="ts">
  import { Popover } from 'bits-ui'
  import { onDestroy } from 'svelte'

  let {
    label,
    showLabel = true,
    color = $bindable(),
    onColorPreview,
    onColorChange,
    disabled = false,
    class: className
  }: {
    label?: string
    showLabel?: boolean
    color: string
    onColorPreview?: (color: string) => void
    onColorChange?: (color: string) => void
    disabled?: boolean
    class?: string
  } = $props()

  function normalize(text: string) {
    const hex = text.trim().replace(/^#/, '').toLowerCase()
    if (/^[\da-f]{6}$/.test(hex)) return '#' + hex
    if (/^[\da-f]{3}$/.test(hex))
      return (
        '#' +
        hex
          .split('')
          .map(c => c + c)
          .join('')
      )
  }

  function fromHex(hex: string) {
    const rgb = parseInt(normalize(hex)?.slice(1) ?? '000000', 16)
    const r = rgb >> 16,
      g = (rgb >> 8) & 255,
      b = rgb & 255
    const max = Math.max(r, g, b),
      delta = max - Math.min(r, g, b)
    const sector = !delta ? 0 : max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta
    return { h: (sector * 60 + 360) % 360, s: max ? delta / max : 0, v: max / 255 }
  }

  function toHex({ h, s, v }: ReturnType<typeof fromHex>) {
    function channel(offset: number) {
      const k = (offset + h / 60) % 6
      const intensity = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))
      return Math.round(255 * intensity)
        .toString(16)
        .padStart(2, '0')
    }
    return '#' + channel(5) + channel(3) + channel(1)
  }

  // Preserve hue even when saturation or brightness drops to zero.
  let hsv = $derived(fromHex(color))
  let draft = $state<string>()
  let pending = $state<string>()
  let frame: number | undefined
  let timer: number | undefined
  const displayed = $derived(pending ?? color)

  function commit() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    window.clearTimeout(timer)
    const next = pending
    pending = undefined
    if (next !== undefined) {
      const position = hsv
      color = next
      hsv = position
      onColorChange?.(next)
    }
  }

  onDestroy(commit)

  function preview(next: typeof hsv) {
    hsv = next
    const hex = toHex(next)
    if (hex === displayed) return
    pending = hex
    frame ??= requestAnimationFrame(() => {
      frame = undefined
      if (pending) onColorPreview?.(pending)
    })
    window.clearTimeout(timer)
    timer = window.setTimeout(commit, 180)
  }

  function commitHex() {
    const hex = normalize(draft ?? '')
    draft = undefined
    if (hex && hex !== displayed) {
      hsv = fromHex(hex)
      pending = hex
    }
    commit()
  }

  const clamp = (n: number) => Math.min(1, Math.max(0, n))

  function pick(event: PointerEvent & { currentTarget: HTMLElement }) {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    preview({ h: hsv.h, s: clamp((event.clientX - left) / width), v: clamp(1 - (event.clientY - top) / height) })
  }
</script>

<div
  class={[
    'flex h-8 w-full items-center rounded-xl bg-muted pr-1.5 text-sm font-medium text-muted-foreground transition-colors select-none hover:bg-muted-foreground-glass',
    disabled && 'opacity-50',
    className
  ]}
>
  {#if label && showLabel}<span class="truncate pl-3">{label}</span>{/if}
  <Popover.Root
    onOpenChange={open => {
      if (!open) commitHex()
    }}
  >
    <Popover.Trigger {disabled} aria-label={label ?? '颜色'} class="ml-auto flex items-center gap-2 tabular-nums">
      {displayed}
      <span aria-hidden="true" class="size-5 rounded-md border" style:background-color={displayed}></span>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content
        align="end"
        sideOffset={6}
        aria-label={label ?? '颜色'}
        onEscapeKeydown={() => {
          draft = undefined
        }}
        class="z-60 w-56 rounded-md border bg-glass p-2 shadow backdrop-blur-md outline-none motion-safe:data-[state=closed]:animate-popover-out motion-safe:data-[state=open]:animate-popover-in"
      >
        <div
          role="presentation"
          class="relative h-40 touch-none rounded-t-lg"
          style:background={'linear-gradient(transparent, black), linear-gradient(to right, white, hsl(' +
            hsv.h +
            ' 100% 50%))'}
          onpointerdown={event => {
            if (event.button !== 0 || !event.isPrimary) return
            event.currentTarget.setPointerCapture(event.pointerId)
            pick(event)
          }}
          onpointermove={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
          }}
        >
          <span
            class="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-2 border-white shadow"
            style:left={hsv.s * 100 + '%'}
            style:top={(1 - hsv.v) * 100 + '%'}
            style:background-color={displayed}
          ></span>
        </div>
        <input
          type="range"
          aria-label="色相"
          min="0"
          max="360"
          value={hsv.h}
          class="hue block h-6 w-full appearance-none rounded-b-lg"
          oninput={event => preview({ ...hsv, h: event.currentTarget.valueAsNumber })}
        />
        <input
          aria-label={(label ?? '颜色') + '十六进制值'}
          spellcheck={false}
          class="mt-2 h-8 w-full rounded-xl border pl-3"
          value={draft ?? displayed}
          oninput={event => {
            draft = event.currentTarget.value
          }}
          onblur={commitHex}
          onkeydown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitHex()
            }
          }}
        />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
</div>

<style>
  .hue {
    background: linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red);
  }
  .hue::-webkit-slider-thumb {
    appearance: none;
    width: 20px;
    height: 20px;
    border: 2px solid white;
    border-radius: 50%;
    box-shadow: 0 1px 4px #0005;
  }
</style>
