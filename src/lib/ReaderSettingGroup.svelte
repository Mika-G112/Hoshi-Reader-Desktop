<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Accordion } from 'bits-ui'
  import { ChevronDown, type LucideIcon } from '@lucide/svelte'

  interface Props {
    value: string
    label: string
    icon: LucideIcon
    children: Snippet
  }

  let { value, label, icon: Icon, children }: Props = $props()
</script>

<Accordion.Item {value} class="shrink-0 border-b border-muted-foreground-glass px-2 last:border-none">
  <Accordion.Header>
    <Accordion.Trigger
      class="group flex w-full cursor-pointer items-center
        gap-2 py-2 text-sm font-medium text-foreground
        select-none"
    >
      <span
        class="flex items-center justify-center rounded-lg
          bg-muted p-1.5 text-muted-foreground"
      >
        <Icon class="size-4" />
      </span>
      <span>{label}</span>
      <ChevronDown
        class="ml-auto size-4 text-muted-foreground
          transition-transform duration-200
          group-data-[state=open]:rotate-180"
      />
    </Accordion.Trigger>
  </Accordion.Header>

  <Accordion.Content
    class="data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up grid
    grid-rows-[1fr]
    overflow-hidden
    motion-reduce:animate-none"
  >
    <div class="min-h-0 overflow-hidden">
      <div class="flex flex-col gap-1.5 pb-2">
        {@render children()}
      </div>
    </div>
  </Accordion.Content>
</Accordion.Item>
