<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { ask } from '@tauri-apps/plugin-dialog'
  import Dialog from './components/Dialog.svelte'
  import NumberInput from './components/NumberInput.svelte'
  import Button from './components/Button.svelte'
  import { Trash2, X } from '@lucide/svelte'
  import { formatNumber, formatUnits, keyToDate } from './statsModel.svelte'
  import { statsConfig } from './statsConfig.svelte'
  import { statisticsDay } from './statsTracker.svelte'
  import type { ReadingSession, Sessions } from './types'

  type SessionEntry = { id: string; session: ReadingSession }
  type SessionDay = { key: string; entries: SessionEntry[] }

  let { onChanged }: { onChanged: () => void } = $props()

  let open = $state(false)
  let folder = $state('')
  let bookTitle = $state('')
  let sessionDays = $state<SessionDay[]>([])
  let editing = $state<SessionEntry | null>(null)
  let characters = $state(0)
  let hours = $state(0)
  let minutes = $state(0)

  const dayMonthYearTime = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric'
  })

  const dayMonthYear = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })

  const time = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: 'numeric'
  })

  const dayMonthTime = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: 'numeric'
  })

  export async function show(bookFolder: string, title: string) {
    folder = bookFolder
    bookTitle = title
    editing = null
    await loadSessions()
    open = true
  }

  async function loadSessions() {
    const sessions = await invoke<Sessions>('load_statistics', { folder })
    const entries = Object.entries(sessions)
      .filter(([, change]) => change.value !== null)
      .map(([id, change]) => ({ id, session: change.value! }))
      .sort((first, second) =>
        first.session.startedAt === second.session.startedAt
          ? first.id > second.id
            ? -1
            : 1
          : second.session.startedAt - first.session.startedAt
      )
    const resetTime = Math.round(statsConfig.statisticsResetTime * 60)
    const days = new Map<string, SessionEntry[]>()
    for (const entry of entries) {
      const key = statisticsDay(entry.session.startedAt, resetTime)
      days.set(key, [...(days.get(key) ?? []), entry])
    }
    sessionDays = [...days]
      .map(([key, entries]) => ({ key, entries }))
      .sort((first, second) => (first.key > second.key ? -1 : 1))
  }

  function edit(entry: SessionEntry) {
    editing = entry
    characters = entry.session.charactersRead
    const total = Math.round(entry.session.readingTime / 60)
    hours = Math.trunc(total / 60)
    minutes = total % 60
  }

  async function save() {
    const entry = editing!
    const totalMinutes = hours * 60 + minutes
    const readingTime =
      totalMinutes === Math.round(entry.session.readingTime / 60) ? entry.session.readingTime : totalMinutes * 60
    const charactersRead = Math.max(characters, 0)
    await invoke('edit_reading_session', {
      folder,
      id: entry.id,
      charactersRead: charactersRead === entry.session.charactersRead ? null : charactersRead,
      readingTime: readingTime === entry.session.readingTime ? null : readingTime
    })
    editing = null
    await loadSessions()
    onChanged()
  }

  async function deleteSessions(ids: string[]) {
    await invoke('delete_reading_sessions', { folder, ids })
    await loadSessions()
    onChanged()
  }

  async function deleteSession(entry: SessionEntry) {
    if (
      !(await ask(`This will delete the session from ${dayMonthYearTime.format(new Date(entry.session.startedAt))}.`, {
        title: 'Delete Session?',
        kind: 'warning',
        okLabel: 'Delete',
        cancelLabel: 'Cancel'
      }))
    )
      return
    await deleteSessions([entry.id])
  }

  async function deleteAll() {
    if (
      !(await ask('This will delete all recorded statistics for this book.', {
        title: 'Delete All Statistics?',
        kind: 'warning'
      }))
    )
      return
    await deleteSessions(sessionDays.flatMap(day => day.entries).map(entry => entry.id))
    open = false
  }
</script>

<Dialog bind:open showCloseButton={false} class={['flex flex-col gap-4 p-4', editing ? 'max-w-sm!' : 'max-w-lg!']}>
  {#snippet title({ props })}
    <h2 {...props} class="shrink-0 truncate px-8 text-center font-medium" title={bookTitle}>{bookTitle}</h2>
  {/snippet}
  <Button
    variant="ghost"
    class="absolute top-3 right-3 size-8"
    aria-label="Close statistics"
    onclick={() => (open = false)}
  >
    <X class="size-4" />
  </Button>

  {#if editing}
    <div class="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain">
      <span class="text-xs font-medium text-muted-foreground">
        {dayMonthTime.format(new Date(editing.session.startedAt))}
      </span>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm">Characters Read</span>
        <NumberInput aria-label="Characters Read" min={0} bind:value={characters} />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm">Reading Time</span>
        <div class="flex flex-wrap gap-2">
          <NumberInput aria-label="Hours" formatValue={value => `${value}h`} min={0} max={23} bind:value={hours} />
          <NumberInput aria-label="Minutes" formatValue={value => `${value}m`} min={0} max={59} bind:value={minutes} />
        </div>
      </div>
      <div class="flex justify-end gap-2">
        <Button variant="outline" class="h-8 px-4" onclick={() => (editing = null)}>Cancel</Button>
        <Button class="h-8 px-4" onclick={save}>Save</Button>
      </div>
    </div>
  {:else}
    {#if sessionDays.length === 0}
      <div class="flex h-24 items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
        No Statistics
      </div>
    {:else}
      <div class="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain">
        {#each sessionDays as day (day.key)}
          <div class="flex flex-col gap-2">
            <h4 class="text-xs font-medium text-muted-foreground">
              {dayMonthYear.format(keyToDate(day.key))}
            </h4>
            <ul class="divide-y overflow-hidden rounded-xl border">
              {#each day.entries as entry (entry.id)}
                <li class="item-hover-transition flex items-center gap-1 pr-2 hover:bg-muted">
                  <button
                    class="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-2 pl-4 text-left tabular-nums focus-visible:-outline-offset-2"
                    onclick={() => edit(entry)}
                  >
                    <span class="flex flex-col">
                      <span class="font-medium">{time.format(new Date(entry.session.startedAt))}</span>
                      <span class="text-xs text-muted-foreground">
                        {formatNumber(entry.session.charactersRead)} characters
                      </span>
                    </span>
                    <span class="text-muted-foreground">{formatUnits(entry.session.readingTime)}</span>
                  </button>
                  <Button
                    variant="ghost"
                    class="size-8 shrink-0 hover:bg-transparent! hover:text-destructive!"
                    aria-label="Delete session"
                    onclick={() => deleteSession(entry)}
                  >
                    <Trash2 class="size-4" />
                  </Button>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    {/if}

    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-3">
      <Button variant="destructive" class="h-8 px-3" onclick={deleteAll}>Delete All Statistics</Button>
      <Button class="h-8 px-4" onclick={() => (open = false)}>Done</Button>
    </div>
  {/if}
</Dialog>
