<script lang="ts">
  import { onDestroy } from 'svelte'

  let {
    label,
    value,
    min = 0,
    max = 100,
    step = 1,
    size = 'default',
    orientation = 'horizontal',
    disabled = false,
    class: className,
    preview = $bindable(null),
    onValueChange,
    onValueCommit
  }: {
    label?: string
    value: number
    min?: number
    max?: number
    step?: number
    size?: 'default' | 'sm'
    orientation?: 'horizontal' | 'vertical'
    disabled?: boolean
    class?: string
    preview?: number | null
    onValueChange?: (value: number) => void
    onValueCommit?: (value: number) => void
  } = $props()

  const vertical = $derived(orientation === 'vertical')

  const valid = $derived(Number.isFinite(max) && max > min)

  const shown = $derived(valid ? Math.max(min, Math.min(max, preview ?? value)) : min)

  const percent = $derived(valid ? ((shown - min) / (max - min)) * 100 : 0)

  let pointer = $state<number | null>(null)
  let changed = false

  function start(e: PointerEvent & { currentTarget: HTMLInputElement }) {
    if (!e.isPrimary || e.button !== 0 || pointer !== null || disabled || !valid) {
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)

    pointer = e.pointerId
    changed = false
    preview = shown
  }

  function input(e: Event & { currentTarget: HTMLInputElement }) {
    const next = e.currentTarget.valueAsNumber

    if (pointer !== null) {
      preview = next
      changed = true
    }

    onValueChange?.(next)

    if (pointer === null) {
      onValueCommit?.(next)
    }
  }

  function finish(id: number, commit: boolean) {
    if (pointer !== id) return

    const next = preview

    pointer = null
    preview = null

    if (commit && changed && next !== null && !disabled && valid) {
      onValueCommit?.(next)
    }
  }

  onDestroy(() => {
    if (pointer !== null) finish(pointer, false)
  })
</script>

<div
  class={[
    'flex items-center justify-center select-none',
    vertical ? 'h-full min-h-24 w-8' : ['w-full min-w-0', size === 'sm' ? 'h-6' : 'h-8'],
    className
  ]}
>
  <input
    type="range"
    aria-label={label}
    {min}
    max={valid ? max : min}
    {step}
    value={shown}
    disabled={disabled || !valid}
    class={[
      'cursor-pointer touch-none appearance-none rounded-full outline-none disabled:cursor-default disabled:opacity-50',
      {
        vertical,
        small: size === 'sm',
        active: pointer !== null
      }
    ]}
    style:--progress={percent + '%'}
    onpointerdown={start}
    oninput={input}
    onpointerup={e => finish(e.pointerId, true)}
    onpointercancel={e => finish(e.pointerId, false)}
    onlostpointercapture={e => finish(e.pointerId, false)}
  />
</div>

<style>
  input {
    --thumb: 1.25rem;
    --track: 0.5rem;
    --dir: to right;

    margin: 0;
    inline-size: 100%;
    block-size: 100%;
    background: transparent;
  }

  .small {
    --thumb: 0.75rem;
    --track: 0.25rem;
  }

  .vertical {
    writing-mode: vertical-lr;
    direction: rtl;

    --dir: to top;
    --track: 0.375rem;
  }

  input::-webkit-slider-runnable-track {
    block-size: var(--track);
    border-radius: 999px;

    background: linear-gradient(var(--dir), var(--muted-foreground) var(--progress), var(--muted) var(--progress));
  }

  input::-webkit-slider-thumb {
    appearance: none;

    width: var(--thumb);
    height: var(--thumb);
    margin-block-start: calc((var(--track) - var(--thumb)) / 2);

    border-radius: 50%;
    background: var(--muted-foreground);
  }

  input:focus-visible::-webkit-slider-thumb {
    box-shadow:
      0 0 0 2px var(--background),
      0 0 0 4px var(--primary);
  }

  @media (prefers-reduced-motion: no-preference) {
    input::-webkit-slider-thumb {
      transition: transform 150ms;
    }

    .active::-webkit-slider-thumb {
      transform: scale(1.2);
    }
  }
</style>
