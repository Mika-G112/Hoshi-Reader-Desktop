<script lang="ts" generics="T extends string">
  import { RadioGroup } from 'bits-ui'
  import type { LucideIcon } from '@lucide/svelte'
  import type { Component, Snippet } from 'svelte'

  type Option = {
    value: T
    label?: string | Snippet
    icon?: LucideIcon | Component
    iconSize?: 'default' | 'sm'
    disabled?: boolean
  }

  let {
    label,
    options,
    defaultValue,
    value = $bindable(defaultValue ?? options.find(item => !item.disabled)?.value),
    onValueChange,
    onReselect,
    sliderColor = 'muted',
    equalWidth = false,
    disabled = false,
    class: className,
    'aria-label': ariaLabel
  }: {
    label?: string | Snippet
    options: readonly Option[]
    defaultValue?: T
    value?: T
    sliderColor?: 'primary' | 'muted'
    equalWidth?: boolean
    onReselect?: (value: T) => void
    onValueChange?: (value: T) => void
    disabled?: boolean
    class?: string
    'aria-label'?: string
  } = $props()

  const id = $props.id()
  let previousValue: T | undefined

  function positionSlider(slider: HTMLSpanElement) {
    const items = slider.parentElement!.querySelectorAll<HTMLElement>(':scope > [role="radio"]')
    const selected = items[options.findIndex(option => option.value === value)]
    const changed = previousValue !== undefined && previousValue !== value
    previousValue = selected ? value : undefined
    slider.hidden = !selected
    if (!selected) return

    function update(animate: boolean) {
      const width = `${selected.offsetWidth}px`
      const transform = `translateX(${selected.offsetLeft}px)`
      // The observer's initial notification must not interrupt a selection transition.
      if (slider.style.width === width && slider.style.transform === transform) return
      slider.style.transition = animate ? '' : 'none'
      slider.style.width = width
      slider.style.transform = transform
    }

    update(changed)
    // A preceding label can change the selected item's offset without changing its width.
    const observer = new ResizeObserver(() => update(false))
    for (const item of items) observer.observe(item)
    return () => observer.disconnect()
  }

  function select(next: string) {
    const item = options.find(item => item.value === next)
    if (!item || disabled || item.disabled || item.value === value) return
    value = item.value
    onValueChange?.(value)
  }
</script>

<div
  class={[
    'flex h-8 items-center overflow-clip rounded-xl bg-muted text-sm font-medium transition-colors duration-150 ease-linear select-none hover:bg-muted-foreground/15',
    equalWidth ? 'p-0.5' : 'p-1',
    label && 'w-full justify-between pl-3',
    disabled && 'opacity-50',
    className
  ]}
>
  {#if label}
    <span {id} class="truncate text-muted-foreground">
      {#if typeof label === 'string'}
        {label}
      {:else}
        {@render label()}
      {/if}
    </span>
  {/if}

  <RadioGroup.Root
    {value}
    {disabled}
    orientation="horizontal"
    onValueChange={select}
    aria-label={ariaLabel}
    aria-labelledby={label && !ariaLabel ? id : undefined}
    class={[
      'relative h-full items-stretch',
      equalWidth ? 'grid min-w-0 flex-1 auto-cols-fr grid-flow-col' : 'flex shrink-0',
      equalWidth && label && 'ml-2'
    ]}
  >
    <span
      aria-hidden="true"
      {@attach positionSlider}
      class={[
        'slider pointer-events-none absolute inset-y-0 left-0 rounded-lg',
        sliderColor === 'primary' ? 'bg-primary' : 'bg-muted-foreground/20'
      ]}
    ></span>
    {#each options as option (option.value)}
      <RadioGroup.Item
        value={option.value}
        disabled={option.disabled}
        onclick={onReselect && value === option.value ? () => onReselect?.(option.value) : undefined}
        class={[
          option.disabled && 'opacity-50',
          'relative isolate flex items-center justify-center gap-1 rounded-lg whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-primary',
          equalWidth ? 'min-w-7 px-1' : 'min-w-10 shrink-0 px-2',
          sliderColor === 'primary'
            ? 'data-[state=checked]:text-primary-foreground'
            : 'data-[state=checked]:text-foreground'
        ]}
      >
        {#if option.icon}
          <option.icon class={option.iconSize === 'sm' ? 'size-3.5' : 'size-4'} />
        {/if}

        {#if typeof option.label === 'string'}
          {#if equalWidth}
            <span class="truncate">{option.label}</span>
          {:else}
            {option.label}
          {/if}
        {:else}
          {@render option.label?.()}
        {/if}
      </RadioGroup.Item>
    {/each}
  </RadioGroup.Root>
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .slider {
      transition:
        transform 300ms cubic-bezier(0.3333, 1.1667, 0.6667, 1),
        width 300ms cubic-bezier(0.3333, 1.1667, 0.6667, 1);
    }
  }
</style>
