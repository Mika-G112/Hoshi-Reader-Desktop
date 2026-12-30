<script lang="ts">
  import { Eye, EyeOff } from '@lucide/svelte'
  import type { HTMLInputAttributes } from 'svelte/elements'

  type Props = HTMLInputAttributes & {
    label?: string
    containerClass?: HTMLInputAttributes['class']
  }

  const generatedId = $props.id()
  let {
    label,
    containerClass,
    class: className,
    id = generatedId,
    type = 'text',
    placeholder,
    value = $bindable(),
    disabled,
    ...rest
  }: Props = $props()

  let visible = $state(false)
  const password = $derived(type === 'password')
</script>

<div data-slot="label-input" class={['relative w-full', containerClass]}>
  <input
    {...rest}
    {id}
    {disabled}
    data-slot="label-input-control"
    type={password && visible ? 'text' : type}
    placeholder={placeholder ?? (label ? ' ' : undefined)}
    bind:value
    class={[
      'block min-h-8 w-full rounded-xl border bg-background px-3.5 text-sm text-foreground outline-none focus:ring focus:ring-primary disabled:opacity-50',
      label && 'not-focus:placeholder:text-transparent',
      password && 'pr-8',
      className
    ]}
  />
  {#if label}
    <label
      for={id}
      class={[
        'pointer-events-none absolute inset-y-0 left-2 my-auto h-fit w-fit origin-top-left truncate bg-background pl-1 text-sm text-muted-foreground transition-transform duration-200 motion-reduce:transition-none',
        password ? 'max-w-[calc(100%-2.5rem)]' : 'max-w-[calc(100%-0.75rem)]',
        disabled && 'opacity-50'
      ]}
    >
      {label}
    </label>
  {/if}
  {#if password}
    <button
      type="button"
      {disabled}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      class="absolute inset-y-0 right-0 grid w-8 place-items-center rounded-e-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:ring focus-visible:ring-primary disabled:opacity-50"
      onmousedown={event => event.preventDefault()}
      onclick={() => (visible = !visible)}
    >
      {#if visible}
        <EyeOff class="size-4" aria-hidden="true" />
      {:else}
        <Eye class="size-4" aria-hidden="true" />
      {/if}
    </button>
  {/if}
</div>

<style>
  input:focus + label,
  input:not(:placeholder-shown) + label {
    transform: translateY(-0.9375rem) scale(0.9);
  }
</style>
