<script lang="ts" generics="T extends string">
  import { RadioGroup } from 'bits-ui'
  import type { LucideIcon } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  type Option = { value: T; label: string | Snippet; icon?: LucideIcon; disabled?: boolean }

  let {
    label,
    options,
    defaultValue,
    value = $bindable(defaultValue ?? options.find(item => !item.disabled)?.value),
    onValueChange,
    disabled = false,
    class: className,
    'aria-label': ariaLabel
  }: {
    label?: string | Snippet
    options: readonly Option[]
    defaultValue?: T
    value?: T
    onValueChange?: (value: T) => void
    disabled?: boolean
    class?: string
    'aria-label'?: string
  } = $props()

  const id = $props.id()
  const index = $derived(options.findIndex(item => item.value === value))

  function select(next: string) {
    const item = options.find(item => item.value === next)
    if (!item || disabled || item.disabled || item.value === value) return
    value = item.value
    onValueChange?.(value)
  }
</script>

<div
  class={[
    'flex h-8 w-full items-center rounded-xl bg-muted p-1 text-sm font-medium transition-colors select-none hover:bg-muted-foreground-glass',
    label && 'justify-between pl-3',
    disabled && 'opacity-50',
    className
  ]}
>
  {#if label}
    <span {id} class="truncate text-muted-foreground">
      {#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
    </span>
  {/if}
  <RadioGroup.Root
    {value}
    {disabled}
    orientation="horizontal"
    onValueChange={select}
    aria-label={ariaLabel}
    aria-labelledby={label && !ariaLabel ? id : undefined}
    class="relative grid h-full shrink-0 auto-cols-fr grid-flow-col"
  >
    {#if index >= 0}
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 left-0 rounded-lg bg-muted-foreground/20 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(.2,.9,.3,1.2)]"
        style:width={100 / options.length + '%'}
        style:transform={'translateX(' + index * 100 + '%)'}
      ></span>
    {/if}
    {#each options as option (option.value)}
      <RadioGroup.Item
        value={option.value}
        disabled={option.disabled}
        class={[
          option.disabled && 'opacity-50',
          'relative flex min-w-10 items-center justify-center gap-1 rounded-lg px-1.5 text-muted-foreground transition-colors hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:text-foreground'
        ]}
      >
        {#if option.icon}<option.icon class="size-4" />{/if}
        {#if typeof option.label === 'string'}{option.label}{:else}{@render option.label()}{/if}
      </RadioGroup.Item>
    {/each}
  </RadioGroup.Root>
</div>
