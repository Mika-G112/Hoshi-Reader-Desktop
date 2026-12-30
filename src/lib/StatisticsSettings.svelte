<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { ask } from '@tauri-apps/plugin-dialog'
  import NumberInput from './components/NumberInput.svelte'
  import TimeInput from './components/TimeInput.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import Button from './components/Button.svelte'
  import { statsConfig, saveStatsConfig, type StatisticsAutostartMode } from './statsConfig.svelte'
  import { configureSync } from './syncConfig.svelte'
  import type { BookStatistics } from './types'
  import SwitchInput from './components/SwitchInput.svelte'

  const autostartModes: StatisticsAutostartMode[] = ['Off', 'Page Turn', 'On']

  let archivedCount = $state(0)

  $effect(() => {
    loadArchivedCount()
    const unlisten = listen('sync://books-changed', loadArchivedCount)
    return () => {
      unlisten.then(fn => fn())
    }
  })

  async function loadArchivedCount() {
    const books = await invoke<BookStatistics[]>('load_all_statistics', {
      resetTime: Math.round(statsConfig.statisticsResetTime * 60)
    })
    archivedCount = books.filter(book => book.isDeleted).length
  }

  async function clearArchive() {
    if (
      !(await ask(`This will delete the statistics of ${archivedCount} deleted books.`, {
        title: 'Clear Archive?',
        kind: 'warning'
      }))
    )
      return
    await invoke('clear_statistics_archive')
    await loadArchivedCount()
  }

  function resetTimeToInput(hours: number): string {
    const total = Math.round(hours * 60)
    const h = Math.floor(total / 60)
    const m = total % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }

  function parseResetTime(value: string): number {
    const [h, m] = value.split(':').map(Number)
    if (!Number.isFinite(h) || !Number.isFinite(m)) return statsConfig.statisticsResetTime
    return h + m / 60
  }
</script>

<section class="flex flex-col gap-3">
  <div class="flex items-center">
    <span>Autostart</span>
    <ToggleInput
      sliderColor="primary"
      aria-label="Autostart"
      class="ml-auto w-40 min-w-max shrink-0"
      options={autostartModes.map(value => ({ value, label: value }))}
      value={statsConfig.statisticsAutostartMode}
      onValueChange={mode => {
        if (statsConfig.statisticsAutostartMode === mode) return
        statsConfig.statisticsAutostartMode = mode
        saveStatsConfig()
      }}
    />
  </div>
  <div class="flex items-center gap-2">
    <span>Reset Time</span>
    <TimeInput
      aria-label="Reset Time"
      class="ml-auto w-fit shrink-0"
      value={resetTimeToInput(statsConfig.statisticsResetTime)}
      onValueChange={time => {
        statsConfig.statisticsResetTime = parseResetTime(time)
        saveStatsConfig()
        configureSync()
      }}
    />
  </div>
  <div class="flex min-h-8 items-center justify-between gap-2">
    <span>Pause in Background</span>
    <SwitchInput
      sliderColor="primary"
      aria-label="Pause in Background"
      bind:checked={statsConfig.statisticsPauseInBackground}
      onCheckedChange={saveStatsConfig}
    />
  </div>
  <div class="flex min-h-8 items-center justify-between gap-2">
    <span>Pause When Idle</span>
    <SwitchInput
      sliderColor="primary"
      aria-label="Pause When Idle"
      bind:checked={statsConfig.statisticsPauseWhenIdle}
      onCheckedChange={saveStatsConfig}
    />
  </div>
  {#if statsConfig.statisticsPauseWhenIdle}
    <div class="flex items-center gap-2">
      <span>Idle Time</span>
      <NumberInput
        class="ml-auto shrink-0"
        aria-label="Idle time in minutes"
        formatValue={value => `${value} min`}
        min={1}
        bind:value={statsConfig.statisticsIdleTime}
        onValueChange={saveStatsConfig}
      />
    </div>
  {/if}
  <div class="flex min-h-8 items-center justify-between gap-2">
    <span>Skip Saving Empty Sessions</span>
    <SwitchInput
      sliderColor="primary"
      aria-label="Skip Saving Empty Sessions"
      bind:checked={statsConfig.statisticsSkipEmptySessions}
      onCheckedChange={saveStatsConfig}
    />
  </div>
  <div class="flex min-h-8 items-center justify-between gap-2">
    <span>Hide Stats Overview on Home</span>
    <SwitchInput
      sliderColor="primary"
      aria-label="Hide Stats Overview on Home"
      bind:checked={statsConfig.statisticsHideOnHome}
      onCheckedChange={saveStatsConfig}
    />
  </div>
</section>

{#if archivedCount > 0}
  <section class="mt-4 flex flex-col gap-2 border-t pt-4">
    <div class="flex items-center gap-2">
      <span>Clear Archive</span>
      <Button variant="destructive" class="ml-auto h-8 px-4" onclick={clearArchive}>Clear</Button>
    </div>
    <p class="text-xs text-muted-foreground">
      This will delete the statistics of {archivedCount} deleted {archivedCount === 1 ? 'book' : 'books'}.
    </p>
  </section>
{/if}
