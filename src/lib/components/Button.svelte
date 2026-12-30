<script lang="ts">
  import { Button, mergeProps, type ButtonRootProps } from 'bits-ui'
  import Tooltip from './Tooltip.svelte'

  type Variant = 'default' | 'outline' | 'glass' | 'ghost' | 'ghost-primary' | 'destructive'

  let {
    variant = 'default',
    children,
    class: className,
    tip,
    tipSide,
    ...rest
  }: ButtonRootProps & {
    variant?: Variant
    tip?: string
    tipSide?: 'top' | 'right' | 'bottom' | 'left'
  } = $props()

  const variants: Record<Variant, string> = {
    default: 'bg-primary text-primary-foreground hover:bg-primary/80',
    outline:
      'border bg-background hover:bg-muted hover:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
    glass: 'text-foreground hover:bg-muted-foreground-glass',
    ghost: 'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 text-muted-foreground',
    'ghost-primary': 'hover:bg-primary-glass hover:text-primary text-foreground',
    destructive: 'bg-destructive/10 text-destructive hover:bg-destructive/20'
  }
</script>

{#snippet button(props: Record<string, unknown> = {})}
  <Button.Root
    {...mergeProps(rest, props)}
    class={[
      'inline-flex items-center justify-center rounded-xl select-none',
      'transition-colors duration-200 ease-linear outline-none',
      'disabled:pointer-events-none disabled:opacity-50',
      variants[variant],
      className
    ]}
  >
    {@render children?.()}
  </Button.Root>
{/snippet}

{#if tip}
  <Tooltip {tip} side={tipSide}>
    {#snippet trigger({ props })}
      {@render button(props)}
    {/snippet}
  </Tooltip>
{:else}
  {@render button()}
{/if}
