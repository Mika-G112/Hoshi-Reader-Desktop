<script lang="ts">
  import { listen } from '@tauri-apps/api/event'
  import { Settings, Trash2, X } from '@lucide/svelte'
  import BookCover from './BookCover.svelte'
  import DailyGoal from './DailyGoal.svelte'
  import Dialog from './components/Dialog.svelte'
  import ReadingTime from './ReadingTime.svelte'
  import StatisticsEdit from './StatisticsEdit.svelte'
  import StatisticsSettings from './StatisticsSettings.svelte'
  import { schemeUrl } from './scheme'
  import { statsConfig } from './statsConfig.svelte'
  import { formatNumber, formatUnits, readingSpeed, StatisticsModel } from './statsModel.svelte'
  import Button from './components/Button.svelte'

  const model = new StatisticsModel()
  let edit = $state<ReturnType<typeof StatisticsEdit>>()

  $effect(() => {
    statsConfig.statisticsResetTime
    model.load()
  })

  $effect(() => {
    const timer = setInterval(() => model.refreshDate(), 1000)
    const unlisten = listen('sync://books-changed', () => model.scheduleLoad())
    return () => {
      clearInterval(timer)
      unlisten.then(fn => fn())
    }
  })

  const books = $derived(model.periodBooks)
  const visible = $derived(books.slice(0, model.visibleBookCount))
  const longest = $derived(books[0]?.readingTime ?? 0)
</script>

<svelte:window onfocus={() => model.refreshDate()} />

<div class="flex h-full flex-col bg-background">
  <header class="h-8"></header>

  <main class="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto">
    <div class="mx-auto flex max-w-7xl justify-between px-5 pt-2">
      <h1 class="text-lg font-semibold">Statistics</h1>
      <Dialog class="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)]! max-w-lg flex-col p-5">
        {#snippet trigger({ props })}
          <Button {...props} variant="ghost" class="size-8" title="Settings" aria-label="Statistics settings">
            <Settings class="size-4" />
          </Button>
        {/snippet}
        {#snippet title({ props })}
          <h2 {...props} class="mb-4 text-center font-medium">Statistics Settings</h2>
        {/snippet}
        <div class="-mx-2 min-h-0 overflow-y-auto overscroll-contain px-2 pb-1">
          <StatisticsSettings />
        </div>
      </Dialog>
    </div>

    <div class="@container mx-auto flex max-w-7xl flex-col gap-6 px-5 pt-2 pb-5">
      <div class="grid gap-5 @5xl:grid-cols-2">
        <section class="@container/goal flex min-w-0 flex-col gap-4 rounded-xl border p-4">
          <h2 class="text-sm font-medium">Daily Goal</h2>
          <DailyGoal {model} />
        </section>
        <section class="@container/chart flex min-w-0 flex-col gap-4 rounded-xl border p-4">
          <h2 class="text-sm font-medium">Reading Time</h2>
          <ReadingTime {model} />
          <dl
            class="grid gap-2 border-t pt-4 text-sm tabular-nums @[21rem]/chart:auto-cols-fr @[21rem]/chart:grid-flow-col @[21rem]/chart:gap-0 @[21rem]/chart:divide-x"
          >
            {#snippet stat(label: string, value: string)}
              <div class="flex items-center justify-between gap-1 @[21rem]/chart:flex-col">
                <dt class="text-xs text-muted-foreground">{label}</dt>
                <dd class="font-semibold">{value}</dd>
              </div>
            {/snippet}
            {@render stat('Characters Read', formatNumber(model.summary.charactersRead))}
            {@render stat('Reading Speed', formatNumber(readingSpeed(model.summary)) + ' / h')}
            {#if model.selectedDay === null}
              {@render stat('Total Time', formatUnits(model.summary.readingTime))}
            {/if}
          </dl>
        </section>
      </div>

      {#if books.length > 0}
        <section class="flex flex-col gap-3">
          <h2 class="font-bold">Books</h2>
          <ul class="grid gap-4 @4xl:grid-cols-2">
            {#each visible as book (book.id)}
              <li class="min-w-0">
                <button
                  class="item-hover-transition flex size-full items-center gap-5 rounded-xl border p-3 text-left hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary @md:gap-6 @md:p-4"
                  onclick={() => edit?.show(book.folder, book.title)}
                >
                  <span class="relative w-20 shrink-0 @md:w-24">
                    <BookCover
                      bunko
                      disableHover
                      title={book.title}
                      src={book.cover
                        ? schemeUrl('cover', book.isDeleted ? `archive/${book.id}` : book.id) + '?w=256'
                        : null}
                    />
                    {#if book.isDeleted}
                      <span class="absolute bottom-1 left-1 rounded-md bg-glass p-1 text-white">
                        <Trash2 class="size-3.5 text-destructive" aria-hidden="true" />
                        <span class="sr-only">Deleted</span>
                      </span>
                    {/if}
                  </span>
                  <span
                    class="@container/details flex min-w-0 flex-1 flex-col justify-between gap-3 self-stretch py-0.5"
                  >
                    <span class="line-clamp-2 leading-snug font-semibold wrap-anywhere" title={book.title}>
                      {book.title}
                    </span>
                    <span class="flex flex-col gap-3">
                      <span class="grid gap-1 tabular-nums @[17rem]/details:grid-cols-3 @[17rem]/details:gap-3">
                        {#snippet metric(label: string, amount: string)}
                          <span
                            class="flex items-baseline justify-between gap-1 @[17rem]/details:flex-col-reverse @[17rem]/details:items-start"
                          >
                            <span class="text-xs text-muted-foreground">{label}</span>
                            <span class="text-sm font-semibold wrap-anywhere @[21rem]/details:text-base">{amount}</span>
                          </span>
                        {/snippet}
                        {@render metric('Reading Time', formatUnits(book.readingTime))}
                        {@render metric('Characters', formatNumber(book.charactersRead))}
                        {@render metric('Speed', formatNumber(readingSpeed(book)) + ' / h')}
                      </span>
                      <span class="h-1 overflow-hidden rounded-full bg-primary-glass">
                        <span
                          class="block h-full rounded-full bg-primary"
                          style:width="{longest > 0 ? (book.readingTime / longest) * 100 : 0}%"
                        ></span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
          {#if model.visibleBookCount < books.length}
            <Button variant="ghost" class="h-8 w-full text-sm" onclick={() => (model.visibleBookCount += 5)}>
              Show More
            </Button>
          {/if}
        </section>
      {/if}
    </div>
  </main>
</div>

<StatisticsEdit bind:this={edit} onChanged={() => model.load()} />
