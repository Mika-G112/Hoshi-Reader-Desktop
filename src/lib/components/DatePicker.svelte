<script lang="ts">
  import { CalendarDays, ChevronLeft, ChevronRight } from '@lucide/svelte'
  import { DatePicker, type DatePickerRootProps } from 'bits-ui'

  type Props = Omit<DatePickerRootProps, 'children'> & {
    label?: string
    name?: string
    class?: string
  }

  let {
    value = $bindable(),
    placeholder = $bindable(),
    open = $bindable(false),
    label = 'Date',
    name,
    class: className,
    ...rest
  }: Props = $props()

  const iconButton = [
    'inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground',
    'transition-colors duration-200 outline-none hover:bg-muted-foreground-glass hover:text-foreground',
    'focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40'
  ]
</script>

<DatePicker.Root bind:value bind:placeholder bind:open weekdayFormat="short" fixedWeeks {...rest}>
  <DatePicker.Label class="sr-only">{label}</DatePicker.Label>
  <DatePicker.Input
    {name}
    class={[
      'inline-flex h-9 items-center gap-0.5 rounded-xl border pr-1 pl-2 text-sm text-foreground tabular-nums select-none',
      'transition-colors focus-within:border-primary data-disabled:opacity-50 data-invalid:border-destructive',
      'dark:border-input dark:bg-input/30',
      className
    ]}
  >
    {#snippet children({ segments })}
      {#each segments as { part, value: segment }, index (part + index)}
        <DatePicker.Segment
          {part}
          class={part === 'literal'
            ? 'text-muted-foreground'
            : 'rounded-md px-0.5 outline-none hover:bg-muted focus:bg-primary-glass aria-[valuetext=Empty]:text-muted-foreground'}
        >
          {segment}
        </DatePicker.Segment>
      {/each}
      <DatePicker.Trigger aria-label={label} disabled={rest.disabled} class={[iconButton, 'ml-auto']}>
        <CalendarDays class="size-4" />
      </DatePicker.Trigger>
    {/snippet}
  </DatePicker.Input>

  <DatePicker.Portal>
    <DatePicker.Content
      sideOffset={6}
      collisionPadding={8}
      class={[
        'z-50 rounded-xl bg-glass p-2 text-sm text-foreground shadow backdrop-blur-lg select-none',
        'data-[state=closed]:animate-popover-out data-[state=open]:animate-popover-in'
      ]}
    >
      <DatePicker.Calendar>
        {#snippet children({ months, weekdays })}
          <DatePicker.Header class="mb-1 flex items-center justify-between">
            <DatePicker.PrevButton class={iconButton}>
              <ChevronLeft class="size-4" />
            </DatePicker.PrevButton>
            <DatePicker.Heading class="font-medium" />
            <DatePicker.NextButton class={iconButton}>
              <ChevronRight class="size-4" />
            </DatePicker.NextButton>
          </DatePicker.Header>
          <div class="flex gap-3">
            {#each months as month (month.value)}
              <DatePicker.Grid class="border-collapse">
                <DatePicker.GridHead>
                  <DatePicker.GridRow>
                    {#each weekdays as weekday, index (index)}
                      <DatePicker.HeadCell class="h-7 min-w-8 text-xs font-normal text-muted-foreground">
                        {weekday}
                      </DatePicker.HeadCell>
                    {/each}
                  </DatePicker.GridRow>
                </DatePicker.GridHead>
                <DatePicker.GridBody>
                  {#each month.weeks as week (week)}
                    <DatePicker.GridRow>
                      {#each week as date (date)}
                        <DatePicker.Cell {date} month={month.value} class="p-0 text-center">
                          <DatePicker.Day
                            class={[
                              'inline-flex size-8 items-center justify-center rounded-lg tabular-nums outline-none',
                              'transition-colors hover:bg-muted-foreground-glass focus-visible:ring-2 focus-visible:ring-primary',
                              'data-outside-month:text-muted-foreground data-today:ring-1 data-today:ring-primary data-today:ring-inset',
                              'data-selected:bg-primary data-selected:text-primary-foreground data-selected:hover:bg-primary',
                              'data-disabled:pointer-events-none data-disabled:opacity-30 data-unavailable:line-through'
                            ]}
                          >
                            {date.day}
                          </DatePicker.Day>
                        </DatePicker.Cell>
                      {/each}
                    </DatePicker.GridRow>
                  {/each}
                </DatePicker.GridBody>
              </DatePicker.Grid>
            {/each}
          </div>
        {/snippet}
      </DatePicker.Calendar>
    </DatePicker.Content>
  </DatePicker.Portal>
</DatePicker.Root>
