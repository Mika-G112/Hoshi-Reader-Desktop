<script lang="ts">
  import ToggleInput from './components/ToggleInput.svelte'
  import Button from './components/Button.svelte'
  import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from '@lucide/svelte'
  import { formatUnits, keyToDate, periods, type StatisticsModel } from './statsModel.svelte'

  let { model }: { model: StatisticsModel } = $props()

  const buckets = $derived(model.buckets(model.referenceDate))
  const average = $derived(model.averageReadingTime(model.referenceDate) ?? 0)
  const maxHours = $derived(Math.max(2, Math.ceil(Math.max(...buckets.map(day => day.readingTime), 0) / 3600)))
  const headlineValue = $derived(model.selectedDay?.readingTime ?? average)

  const index = $derived(model.referenceDates.findIndex(date => date.getTime() === model.referenceDate.getTime()))

  const weekdayNarrow = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' })
  const monthNarrow = new Intl.DateTimeFormat(undefined, { month: 'narrow' })
  const monthShortYear = new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' })
  const dayOnly = new Intl.DateTimeFormat(undefined, { day: 'numeric' })
  const dayMonth = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
  const weekdayDayMonth = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  })
  const monthYear = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })

  function axisLabel(key: string, position: number): string {
    const date = keyToDate(key)
    switch (model.period) {
      case 'Week':
        return weekdayNarrow.format(date)
      case 'Month':
        return position % 7 === 0 ? dayOnly.format(date) : ''
      case 'Year':
        return position % 2 === 0 ? monthNarrow.format(date) : ''
      default:
        return position % 3 === 0 ? monthShortYear.format(date) : ''
    }
  }

  const periodTitle = $derived.by(() => {
    if (model.period === 'All') return 'All Time'
    const start = model.periodStart(model.referenceDate)!
    switch (model.period) {
      case 'Week': {
        const end = buckets.at(-1)!
        return `${dayMonth.format(start)} – ${dayMonth.format(keyToDate(end.dateKey))}`
      }
      case 'Month':
        return monthYear.format(start)
      default:
        return String(start.getFullYear())
    }
  })

  const headline = $derived.by(() => {
    const selected = model.selectedDay
    if (!selected) return `${periodTitle} Average`
    const date = keyToDate(selected.dateKey)
    return model.bucketUnit === 'month' ? monthYear.format(date) : weekdayDayMonth.format(date)
  })

  const deltaLabel = $derived(
    model.period === 'Week'
      ? 'from previous week'
      : model.period === 'Month'
        ? 'from previous month'
        : 'from previous year'
  )
</script>

<div class="flex flex-1 flex-col gap-4">
  <ToggleInput
    aria-label="Reading period"
    sliderColor="primary"
    equalWidth
    options={periods.map(value => ({ value, label: value }))}
    value={model.period}
    onValueChange={period => model.setPeriod(period)}
    onReselect={period => model.setPeriod(period)}
  />

  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="flex min-w-0 flex-col">
      <span class="text-xs text-muted-foreground">{headline}</span>
      <span class="text-3xl leading-tight font-medium tabular-nums">{formatUnits(headlineValue)}</span>
    </div>
    <div class="flex shrink-0 items-center gap-2 pt-1">
      {#if model.readingTimeDelta !== null}
        <span class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
          {#if model.readingTimeDelta >= 0}
            <TrendingUp class="size-3.5" />
          {:else}
            <TrendingDown class="size-3.5" />
          {/if}
          {Math.abs(Math.round(model.readingTimeDelta))}% {deltaLabel}
        </span>
      {/if}
      {#if model.period !== 'All'}
        <div class="flex">
          <Button
            variant="ghost"
            class="size-7"
            aria-label="Previous period"
            disabled={index <= 0}
            onclick={() => model.setReferenceDate(model.referenceDates[index - 1])}
          >
            <ChevronLeft class="size-4" />
          </Button>
          <Button
            variant="ghost"
            class="size-7"
            aria-label="Next period"
            disabled={index < 0 || index >= model.referenceDates.length - 1}
            onclick={() => model.setReferenceDate(model.referenceDates[index + 1])}
          >
            <ChevronRight class="size-4" />
          </Button>
        </div>
      {/if}
    </div>
  </div>

  <div class="flex flex-1 gap-2">
    <div class="flex min-w-0 flex-1 flex-col">
      <div class="relative min-h-36 flex-1">
        <div class="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {#each [0, 1, 2, 3, 4] as line (line)}
            <div class="border-t border-border"></div>
          {/each}
        </div>
        {#if average > 0}
          <div
            class="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary"
            style="bottom: {Math.min((average / 3600 / maxHours) * 100, 100)}%"
          >
            <span class="absolute left-full -translate-y-1/2 pl-1 text-[10px] whitespace-nowrap text-primary">
              avg
            </span>
          </div>
        {/if}
        <div class="absolute inset-0 grid grid-flow-col items-end" style="grid-auto-columns: minmax(0, 1fr)">
          {#each buckets as bucket (`${model.period}:${bucket.dateKey}`)}
            {@const active = model.selectedKey === null || model.selectedKey === bucket.dateKey}
            <button
              class="group flex h-full w-3/5 min-w-[3px] items-end justify-self-center"
              aria-label={bucket.dateKey + ' · ' + formatUnits(bucket.readingTime)}
              aria-pressed={model.selectedKey === bucket.dateKey}
              onclick={() => model.select(bucket.dateKey)}
            >
              <span
                class="statistics-bar w-full rounded-t-[3px] {active
                  ? 'bg-primary'
                  : 'bg-primary-glass'} group-hover:bg-primary"
                style="height: {bucket.readingTime > 0
                  ? Math.max((bucket.readingTime / 3600 / maxHours) * 100, 1.5)
                  : 0}%"
              ></span>
            </button>
          {/each}
        </div>
      </div>
      <div class="mt-1 grid grid-flow-col" style="grid-auto-columns: minmax(0, 1fr)">
        {#each buckets as bucket, i (bucket.dateKey)}
          <span class="truncate text-center text-[10px] text-muted-foreground">{axisLabel(bucket.dateKey, i)}</span>
        {/each}
      </div>
    </div>
    <div class="flex w-5 shrink-0 flex-col justify-between pb-[18px] text-[10px] text-muted-foreground">
      <span>{maxHours}h</span>
      <span>0</span>
    </div>
  </div>
</div>
