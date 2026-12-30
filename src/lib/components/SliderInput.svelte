<script lang="ts">
  let {
    label,
    min = 0,
    max = 1,
    step = 0.01,
    defaultValue,
    onRelease,
    value = $bindable(defaultValue ?? min),
    formatValue,
    onValueChange,
    disabled = false,
    class: className
  }: {
    label?: string
    min?: number
    max?: number
    step?: number
    value?: number
    defaultValue?: number
    onRelease?: () => void
    formatValue?: (value: number) => string
    onValueChange?: (value: number) => void
    disabled?: boolean
    class?: string
  } = $props()

  const range = $derived(max - min)
  const steps = $derived(range > 0 && step > 0 ? range / step : 1)
  const marks = $derived(steps > 10 ? 10 : Math.max(1, Math.ceil(steps)))
  const precision = $derived(Math.max(decimals(min), decimals(step)))
  const display = $derived(formatValue?.(value) ?? value.toFixed(precision))
  let width = $state(0)
  let labelWidth = $state(0)
  let valueWidth = $state(0)
  let drag = $state<number>()
  let stretch = $state(0)
  let changed = $state(false)
  let start: { id: number; x: number; y: number; rect: DOMRect } | undefined

  const fraction = $derived(drag ?? (range > 0 ? clamp((value - min) / range) : 0))
  const overlaps = $derived((label && fraction * width < labelWidth + 24) || (1 - fraction) * width < valueWidth + 12)

  function decimals(n: number) {
    const [base, exponent = '0'] = String(n).split('e')
    return Math.min(100, Math.max(0, (base.split('.')[1]?.length ?? 0) - Number(exponent)))
  }

  function clamp(n: number) {
    return Math.max(0, Math.min(1, n))
  }

  function change(next: number) {
    if (next === value || disabled) return

    value = next
    onValueChange?.(next)

    if (start) {
      changed = true
    } else {
      onRelease?.()
    }
  }

  function update(position: number) {
    const index = Math.min(Math.round(position * steps), Math.floor(steps + 1e-10))
    change(Math.min(max, Number((min + index * step).toFixed(precision))))
  }

  function reset() {
    start = undefined
    drag = undefined
    stretch = 0

    if (changed) {
      changed = false
      onRelease?.()
    }
  }
</script>

<div bind:clientWidth={width} class={['group relative h-8 w-full select-none', disabled && 'opacity-50', className]}>
  <div
    aria-hidden="true"
    class={[
      'pointer-events-none absolute inset-y-0 flex items-center justify-between overflow-hidden rounded-lg bg-muted px-3 text-sm font-medium text-muted-foreground group-has-focus-visible:ring-2 group-has-focus-visible:ring-primary',
      drag === undefined && 'motion-safe:transition-[left,right] motion-safe:duration-300'
    ]}
    style:left={Math.min(0, stretch) + 'px'}
    style:right={-Math.max(0, stretch) + 'px'}
  >
    {#each Array(marks - 1) as _, i (i)}
      <span
        class="absolute h-2 w-px bg-muted-foreground/30 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
        style:left={((i + 1) * 100) / (steps > 10 ? 10 : steps) + '%'}
      ></span>
    {/each}
    <span
      class={[
        'absolute inset-y-0 left-0 bg-muted-foreground/10 group-focus-within:bg-muted-foreground/20 group-hover:bg-muted-foreground/15',
        drag === undefined && 'motion-safe:transition-[width,background-color] motion-safe:duration-200'
      ]}
      style:width={fraction * 100 + '%'}
    ></span>
    <span
      class={[
        'absolute h-5 w-1 rounded-full bg-foreground opacity-0',
        overlaps
          ? 'scale-y-75 group-focus-within:opacity-10 group-hover:opacity-10'
          : 'group-focus-within:opacity-80 group-hover:opacity-60',
        drag === undefined && 'motion-safe:transition-all motion-safe:duration-200'
      ]}
      style:left={'max(4px, calc(' + fraction * 100 + '% - 8px))'}
    ></span>
    <span bind:clientWidth={labelWidth} class="relative truncate">{label ?? ''}</span>
    <span bind:clientWidth={valueWidth} class="relative font-mono group-hover:text-foreground">{display}</span>
  </div>
  <input
    type="range"
    {min}
    {max}
    {step}
    {value}
    disabled={disabled || range <= 0 || step <= 0}
    aria-label={label}
    aria-valuetext={display}
    class="absolute inset-0 m-0 size-full cursor-pointer touch-none opacity-0 disabled:cursor-not-allowed"
    oninput={event => change(event.currentTarget.valueAsNumber)}
    onpointerdown={event => {
      if (event.button !== 0 || start || event.currentTarget.disabled) return
      event.preventDefault()
      const input = event.currentTarget
      input.focus({ preventScroll: true })
      input.setPointerCapture(event.pointerId)
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, rect: input.getBoundingClientRect() }
    }}
    onpointermove={event => {
      if (start?.id !== event.pointerId) return
      if (drag === undefined && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 3) return
      const { left, right, width } = start.rect
      const overflow = event.clientX - Math.max(left, Math.min(right, event.clientX))
      stretch = Math.sign(overflow) * 8 * Math.sqrt(clamp((Math.abs(overflow) - 32) / 200))
      drag = clamp((event.clientX - left) / width)
      update(drag)
    }}
    onpointerup={event => {
      if (start?.id !== event.pointerId) return
      if (drag === undefined) {
        const position = clamp((event.clientX - start.rect.left) / start.rect.width)
        const nearest = Math.round(position * 10) / 10
        update(steps > 10 && Math.abs(position - nearest) <= 0.03125 ? nearest : position)
      }
      reset()
    }}
    onlostpointercapture={reset}
  />
</div>
