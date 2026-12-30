<script lang="ts">
  import Popover from './components/Popover.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import { ChevronRight } from '@lucide/svelte'
  import { statsConfig, saveStatsConfig, type StatisticsGoalMetric } from './statsConfig.svelte'
  import { formatMinuteSecond, formatNumber, type StatisticsModel } from './statsModel.svelte'

  let { model, editable = true }: { model: StatisticsModel; editable?: boolean } = $props()

  const metric = $derived(statsConfig.statisticsGoalMetric)
  const percent = $derived(Math.min(Math.round((model.metricValue(model.todaysReading) / model.goal) * 100), 100))

  const headline = $derived(
    metric === 'time'
      ? formatMinuteSecond(model.todaysReading.readingTime)
      : formatNumber(model.todaysReading.charactersRead)
  )

  const secondary = $derived(
    metric === 'time'
      ? `${formatNumber(model.todaysReading.charactersRead)} characters`
      : `${Math.round(model.todaysReading.readingTime / 60)} minutes`
  )

  const goalLabel = $derived(
    metric === 'time'
      ? `/ ${statsConfig.statisticsDailyTimeGoal} minute goal`
      : `/ ${formatNumber(statsConfig.statisticsDailyCharacterGoal)} character goal`
  )

  function setMetric(value: StatisticsGoalMetric) {
    if (statsConfig.statisticsGoalMetric === value) return
    statsConfig.statisticsGoalMetric = value
    saveStatsConfig()
  }
</script>

<div class="relative w-64 max-w-full shrink-0">
  <svg viewBox="0 0 124 64" class="w-full">
    <path
      d="M 2 62 A 60 60 0 0 1 122 62"
      fill="none"
      stroke="currentColor"
      stroke-width="4"
      stroke-linecap="round"
      class="text-muted"
    />
    <path
      d="M 2 62 A 60 60 0 0 1 122 62"
      fill="none"
      stroke="currentColor"
      stroke-width="4"
      stroke-linecap="round"
      pathLength="100"
      stroke-dasharray="100 200"
      stroke-dashoffset={100 - Math.max(percent, 0.5)}
      class="statistics-gauge text-primary"
    />
  </svg>
  <div class="absolute inset-0 flex flex-col items-center justify-end px-6 pb-2">
    <span class="text-sm font-semibold">
      Today{#if percent >= 100}<span class="ml-1 text-primary">✓</span>{/if}
    </span>
    <span class="text-[2rem] leading-tight tabular-nums">{headline}</span>
    <span class="text-xs text-muted-foreground tabular-nums">{secondary}</span>

    {#if editable}
      <Popover class="w-60" aria-label="Daily goal">
        {#snippet trigger({ props })}
          <button
            {...props}
            class="flex h-6 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted"
          >
            {goalLabel}
            <ChevronRight class="size-3" />
          </button>
        {/snippet}
        <div class="flex flex-col gap-2 p-1">
          <ToggleInput
            sliderColor="primary"
            aria-label="Goal metric"
            options={[
              { value: 'time', label: 'Time' },
              { value: 'characters', label: 'Characters' }
            ]}
            equalWidth
            value={metric}
            onValueChange={setMetric}
          />
          {#if metric === 'time'}
            <label
              class="flex h-8 w-full items-center rounded-lg border bg-background px-3 focus-within:border-primary"
            >
              <input
                type="number"
                aria-label="Daily minutes"
                class="min-w-0 flex-1 tabular-nums outline-none"
                min="1"
                step="1"
                required
                value={statsConfig.statisticsDailyTimeGoal}
                onchange={e => {
                  if (!e.currentTarget.reportValidity()) return
                  statsConfig.statisticsDailyTimeGoal = e.currentTarget.valueAsNumber
                  saveStatsConfig()
                }}
              />
              <span class="text-muted-foreground">min</span>
            </label>
          {:else}
            <input
              type="number"
              aria-label="Daily characters"
              class="h-8 w-full rounded-lg border bg-background px-3 tabular-nums outline-none focus:border-primary"
              min="1"
              step="1"
              required
              value={statsConfig.statisticsDailyCharacterGoal}
              onchange={e => {
                if (!e.currentTarget.reportValidity()) return
                statsConfig.statisticsDailyCharacterGoal = e.currentTarget.valueAsNumber
                saveStatsConfig()
              }}
            />
          {/if}
        </div>
      </Popover>
    {:else}
      <span class="flex h-6 items-center text-xs text-muted-foreground">{goalLabel}</span>
    {/if}
  </div>
</div>
