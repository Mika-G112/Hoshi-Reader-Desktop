<script lang="ts" generics="T extends string">
  import { Select } from 'bits-ui'
  import { ChevronDown, type LucideIcon } from '@lucide/svelte'
  import type { Component, Snippet } from 'svelte'

  type Option = { value: T; label: string | Snippet; disabled?: boolean; icon?: Component | LucideIcon }

  let {
    label,
    options,
    defaultValue,
    value = $bindable(defaultValue ?? options[0]?.value),
    disabled = false,
    class: className,
    'aria-label': ariaLabel,
    onOpen,
    onValueChange
  }: {
    label?: string | Snippet
    options: readonly Option[]
    value?: T
    defaultValue?: T
    disabled?: boolean
    class?: string
    'aria-label'?: string
    onOpen?: () => void
    onValueChange?: (value: T) => void
  } = $props()

  const selected = $derived(options.find(item => item.value === value))
  const items = $derived(
    options.map(({ value, label, disabled }) => ({
      value,
      label: typeof label === 'string' ? label : value,
      disabled
    }))
  )

  function select(next: string) {
    const item = options.find(item => item.value === next)
    if (!item || item.disabled || item.value === value) return
    value = item.value
    onValueChange?.(value)
  }
</script>

{#snippet content(text: string | Snippet | undefined)}
  {#if typeof text === 'string'}
    {text}
  {:else if text}
    {@render text()}
  {/if}
{/snippet}

<Select.Root
  type="single"
  {value}
  {disabled}
  {items}
  allowDeselect={false}
  loop
  onValueChange={select}
  onOpenChange={open => {
    if (open) onOpen?.()
  }}
>
  <Select.Trigger
    aria-label={ariaLabel}
    class={[
      'group flex h-8 min-w-25 items-center gap-2 rounded-xl bg-muted pr-2 pl-3 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-linear select-none hover:bg-muted-foreground/20 disabled:opacity-50 data-[state=open]:bg-muted-foreground/20',
      label && 'w-full',
      className
    ]}
  >
    {#if label}<span>{@render content(label)}</span>{/if}
    <span class={['flex min-w-0 items-center', label && 'ml-auto max-w-1/2']}>
      {#if selected?.icon}
        <selected.icon class="mr-1" />
      {/if}
      <span class="truncate">
        {@render content(selected?.label ?? value)}
      </span>
    </span>
    <ChevronDown
      strokeWidth={2.5}
      class={[
        'size-4 shrink-0 group-data-[state=open]:rotate-180 motion-safe:transition-transform',
        !label && 'ml-auto'
      ]}
    />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content
      sideOffset={4}
      collisionPadding={8}
      class="z-100 w-(--bits-select-anchor-width) origin-(--bits-select-content-transform-origin) overflow-hidden rounded-xl bg-glass shadow backdrop-blur-md motion-safe:data-[state=closed]:animate-popover-out motion-safe:data-[state=open]:animate-popover-in"
    >
      <Select.Viewport
        class="flex max-h-[min(15rem,var(--bits-select-content-available-height))] scroll-fade-y flex-col gap-1 overflow-y-auto overscroll-contain p-1.5 [--fade-size:2rem]"
      >
        {#each options as option, i (option.value)}
          <Select.Item
            value={option.value}
            label={items[i].label}
            disabled={option.disabled}
            class="item-hover-transition flex min-h-8 shrink-0 items-center rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground outline-none data-disabled:opacity-40 data-highlighted:bg-muted-foreground-glass data-highlighted:text-foreground data-selected:bg-muted-foreground-glass data-selected:text-foreground"
          >
            {#if option.icon}
              <option.icon class="mr-1" />
            {/if}
            {@render content(option.label)}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
