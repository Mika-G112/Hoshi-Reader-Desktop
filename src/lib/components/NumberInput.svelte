<script lang="ts">
  import { Minus, Plus } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  let {
    label,
    formatValue,
    min,
    max,
    step = 1,
    defaultValue = min ?? 0,
    value = $bindable(defaultValue),
    disabled = false,
    class: className,
    'aria-label': ariaLabel,
    onValueChange
  }: {
    label?: string | Snippet
    formatValue?: (value: number) => string
    min?: number
    max?: number
    step?: number
    defaultValue?: number
    value?: number
    disabled?: boolean
    class?: string
    'aria-label'?: string
    onValueChange?: (value: number) => void
  } = $props()

  const id = $props.id()
  const display = $derived(formatValue?.(value))
  const name = $derived(ariaLabel ?? (typeof label === 'string' ? label : 'value'))
  let input: HTMLInputElement

  function commit() {
    let next = input.valueAsNumber
    if (max !== undefined && next > max) next = max
    else if (min !== undefined && next < min) next = min
    else if (!input.validity.valid) {
      input.value = String(value)
      return
    }
    input.value = String(next)
    if (next === value) return
    value = next
    onValueChange?.(next)
  }

  function adjust(direction: number) {
    input.stepUp(direction)
    commit()
  }
</script>

<div
  class={[
    'flex h-8 items-center rounded-xl bg-muted text-sm font-medium text-muted-foreground transition-colors duration-150 ease-linear select-none hover:bg-muted-foreground/15',
    'has-[input:focus]:ring has-[input:focus]:ring-primary',
    disabled && 'opacity-50',
    label && 'w-full',
    className
  ]}
>
  {#if label}
    <label for={id} class="mr-auto truncate pl-3">
      {#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
    </label>
  {/if}
  {#snippet control(direction: number, unavailable: boolean)}
    <button
      type="button"
      aria-label={(direction < 0 ? 'Decrease ' : 'Increase ') + name}
      disabled={disabled || unavailable}
      class="mx-1 grid size-6 shrink-0 place-items-center rounded-xl transition-colors hover:bg-muted-foreground/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40"
      onclick={() => adjust(direction)}
    >
      {#if direction < 0}
        <Minus class="size-4" />
      {:else}
        <Plus class="size-4" />
      {/if}
    </button>
  {/snippet}
  {@render control(-1, min !== undefined && value <= min)}
  <label class={['grid items-center text-center tabular-nums', label ? 'min-w-6' : 'min-w-8']}>
    <input
      bind:this={input}
      {id}
      type="number"
      {value}
      {min}
      {max}
      {step}
      {disabled}
      required
      aria-label={ariaLabel ?? (label ? undefined : name)}
      aria-valuetext={display}
      class={[
        'col-start-1 row-start-1 min-w-0 [appearance:textfield] bg-transparent text-center outline-none supports-[field-sizing:content]:field-sizing-content [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        formatValue && 'peer opacity-0 focus:opacity-100'
      ]}
      onkeydown={event => {
        if (event.key !== 'Enter' || event.isComposing) return
        event.preventDefault()
        input.blur()
      }}
      onchange={commit}
      onblur={commit}
    />
    {#if formatValue}
      <span aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 whitespace-nowrap peer-focus:invisible">
        {display}
      </span>
    {/if}
  </label>
  {@render control(1, max !== undefined && value >= max)}
</div>
