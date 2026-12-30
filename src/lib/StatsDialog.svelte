<script lang="ts">
  import { Pause, Play, Timer } from '@lucide/svelte'
  import Button from './components/Button.svelte'
  import Dialog from './components/Dialog.svelte'
  import { formatNumber, readingSpeed } from './statsModel.svelte'
  import type { StatsTracker } from './statsTracker.svelte'

  let {
    open = $bindable(false),
    stats,
    timeToFinishChapter,
    timeToFinishBook,
    onToggleTracking
  }: {
    open?: boolean
    stats: StatsTracker
    timeToFinishChapter: number
    timeToFinishBook: number
    onToggleTracking: () => void
  } = $props()

  function formatDuration(seconds: number): string {
    const total = Math.round(seconds)
    const h = Math.trunc(total / 3600)
    const m = Math.trunc((total % 3600) / 60)
    const s = total % 60
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
</script>

{#snippet speed(data: { charactersRead: number; readingTime: number })}
  {formatNumber(readingSpeed(data))}<span class="ml-1 text-xs font-normal text-muted-foreground">/h</span>
{/snippet}

<Dialog
  bind:open
  class="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)]! max-w-md! flex-col overflow-hidden rounded-3xl! shadow-xl"
  showCloseButton={true}
>
  {#snippet title({ props })}
    <h2 {...props} class="shrink-0 px-14 py-4 text-center text-base font-semibold">Reading Statistics</h2>
  {/snippet}

  <div class="@container min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 tabular-nums">
    <section class="rounded-xl border bg-primary/20 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="flex items-center gap-1.5 text-sm font-medium">
            <Timer class="size-4 text-primary" />Session
          </h3>
          <p class="mt-1 text-3xl font-semibold tracking-tight">
            <span class="sr-only">Reading Time </span>{formatDuration(stats.currentSession.readingTime)}
          </p>
        </div>
        <Button
          class="h-9 min-w-24 gap-1.5 bg-primary px-4 font-medium text-background! hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          onclick={onToggleTracking}
        >
          {#if stats.isTracking}
            <Pause class="size-3.5" fill="currentColor" /> Pause
          {:else}
            <Play class="size-3.5" fill="currentColor" /> Start
          {/if}
        </Button>
      </div>
      <dl class="mt-3 grid gap-2 border-t border-foreground/10 pt-3 @[19rem]:grid-cols-2 @[19rem]:gap-y-3">
        <div class="flex items-baseline justify-between gap-1 @[19rem]:block">
          <dt class="text-xs text-muted-foreground">Characters Read</dt>
          <dd class="text-base font-semibold">{formatNumber(stats.currentSession.charactersRead)}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-1 @[19rem]:block @[19rem]:pl-4">
          <dt class="text-xs text-muted-foreground">Reading Speed</dt>
          <dd class="text-base font-semibold">{@render speed(stats.currentSession)}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-1 @[19rem]:block">
          <dt class="text-xs text-muted-foreground">Time Left in Chapter</dt>
          <dd class="text-base font-semibold">{formatDuration(timeToFinishChapter)}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-1 @[19rem]:block @[19rem]:pl-4">
          <dt class="text-xs text-muted-foreground">Time Left in Book</dt>
          <dd class="text-base font-semibold">{formatDuration(timeToFinishBook)}</dd>
        </div>
      </dl>
    </section>

    <table class="mt-3 w-full text-right">
      <thead>
        <tr class="text-xs text-muted-foreground">
          <th scope="col" class="text-left"><span class="sr-only">Metric</span></th>
          <th scope="col">Today</th>
          <th scope="col">All Time</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Characters Read</th>
          <td>{formatNumber(stats.todaysTotal.charactersRead)}</td>
          <td>{formatNumber(stats.allTimeTotal.charactersRead)}</td>
        </tr>
        <tr>
          <th scope="row">Reading Speed</th>
          <td>{@render speed(stats.todaysTotal)}</td>
          <td>{@render speed(stats.allTimeTotal)}</td>
        </tr>
        <tr>
          <th scope="row">Reading Time</th>
          <td>{formatDuration(stats.todaysTotal.readingTime)}</td>
          <td>{formatDuration(stats.allTimeTotal.readingTime)}</td>
        </tr>
      </tbody>
    </table>
  </div>
</Dialog>

<style>
  th,
  td {
    padding: 0.5rem;
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  tbody th {
    text-align: left;
    font-weight: 400;
  }

  tbody tr {
    border-top: 1px solid var(--border);
  }

  @container (width < 22rem) {
    tr {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    th:first-child {
      grid-column: 1 / -1;
      padding-bottom: 0;
    }

    thead th:first-child {
      display: none;
    }

    th:nth-child(2),
    td:nth-child(2) {
      text-align: left;
    }
  }
</style>
