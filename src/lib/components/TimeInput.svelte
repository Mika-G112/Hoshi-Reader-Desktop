<script lang="ts">
  import { Clock } from '@lucide/svelte'
  import { RadioGroup } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import Popover from './Popover.svelte'

  let {
    label,
    defaultValue = '',
    value = $bindable(defaultValue),
    disabled = false,
    class: className,
    'aria-label': ariaLabel,
    onValueChange
  }: {
    label?: string | Snippet
    defaultValue?: string
    value?: string
    disabled?: boolean
    class?: string
    'aria-label'?: string
    onValueChange?: (value: string) => void
  } = $props()

  const id = $props.id()
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
  const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
  const [hour, minute] = $derived((value || '00:00').split(':'))
  let picker: HTMLDivElement

  function select(next: string) {
    if (value === next) return
    value = next
    onValueChange?.(next)
  }

  function focusSelection(event: Event) {
    event.preventDefault()
    const selected = picker.querySelectorAll<HTMLElement>('[role="radio"][aria-checked="true"]')
    selected[0]?.focus({ preventScroll: true })
    requestAnimationFrame(() => {
      for (const item of selected) item.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }
</script>

{#snippet column(title: string, options: string[], selected: string, change: (next: string) => void)}
  <div class="flex min-w-0 flex-1 flex-col gap-1">
    <span class="text-center text-xs font-medium text-muted-foreground">{title}</span>
    <RadioGroup.Root
      aria-label={title}
      orientation="vertical"
      value={selected}
      onValueChange={change}
      class="scroll-fade-b-4 scroll-fade-t-4 flex h-40 max-h-[calc(var(--bits-popover-content-available-height)-3rem)] scroll-fade-y scrollbar-none flex-col overflow-y-auto overscroll-contain px-1 [&::-webkit-scrollbar]:hidden"
    >
      {#each options as option (option)}
        <RadioGroup.Item
          value={option}
          class="my-px h-8 shrink-0 rounded-lg text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary data-[state=checked]:bg-muted data-[state=checked]:font-semibold data-[state=checked]:text-foreground"
        >
          {option}
        </RadioGroup.Item>
      {/each}
    </RadioGroup.Root>
  </div>
{/snippet}

<div
  class={[
    'flex h-8 items-center gap-2 rounded-xl bg-muted text-sm font-medium text-muted-foreground transition-colors select-none',
    disabled ? 'opacity-50' : 'focus-within:text-foreground hover:bg-muted-foreground/15',
    label && 'w-full',
    className
  ]}
>
  {#if label}
    <span {id} class="truncate pl-3">
      {#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
    </span>
  {/if}
  <Popover {disabled} align="end" aria-label={ariaLabel ?? 'Choose time'} onOpenAutoFocus={focusSelection}>
    {#snippet trigger({ props })}
      <button
        {...props}
        type="button"
        aria-label={ariaLabel ?? (label ? undefined : 'Choose time')}
        aria-labelledby={label && !ariaLabel ? id : undefined}
        aria-describedby={id + '-time'}
        class={[
          'flex h-full items-center justify-end gap-2 rounded-xl px-2.5 tabular-nums select-none focus-visible:outline-2 focus-visible:outline-primary data-[state=open]:text-foreground',
          label && 'min-w-24 flex-1'
        ]}
      >
        <span id={id + '-time'}>{value || '--:--'}</span>
        <Clock aria-hidden="true" strokeWidth={2.5} class="size-4" />
      </button>
    {/snippet}
    <div bind:this={picker} class="flex w-44 divide-x py-1 tabular-nums select-none">
      {@render column('Hours', hours, hour, next => select(next + ':' + minute))}
      {@render column('Minutes', minutes, minute, next => select(hour + ':' + next))}
    </div>
  </Popover>
</div>
