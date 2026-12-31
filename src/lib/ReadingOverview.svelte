<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import type { Snippet } from 'svelte'
  import { Archive, BookCheck, Clock4, Cloud } from '@lucide/svelte'
  import BookCover from './BookCover.svelte'
  import HomeStatistics from './HomeStatistics.svelte'
  import { sortBooks } from './bookSort.svelte'
  import { relativeDate } from './relativeDate'
  import { schemeUrl } from './scheme'
  import { statsConfig } from './statsConfig.svelte'
  import { formatNumber, formatUnits, readingSpeed, StatisticsModel } from './statsModel.svelte'
  import type { BookDocument, BookInfo, Bookmark, BookMetadata } from './types'
  import Progress from './components/Progress.svelte'
  import type { RenderBook } from './Bookshelf.svelte'
  import Button from './components/Button.svelte'
  import { isMac } from './platform'

  let {
    books,
    library,
    downloads,
    tile,
    onSelect,
    contextMenu,
    onStatistics
  }: {
    books: BookMetadata[]
    library: BookMetadata[]
    downloads: Record<string, number>
    tile: Snippet<[BookMetadata, number]>
    onSelect: (book: BookMetadata) => void
    contextMenu: Snippet<[BookMetadata, number, RenderBook]>
    onStatistics: () => void
  } = $props()

  const model = new StatisticsModel()
  let showAllReading = $state(false)
  const readingBooks = $derived(sortBooks(books, 'Recent', []))
  const visibleReadingBooks = $derived(showAllReading ? readingBooks : readingBooks.slice(0, 4))
  const recentBooks = $derived(
    sortBooks(
      library.filter(book => book.progress === 0),
      'Recent',
      []
    ).slice(0, 12)
  )

  let readingInfo = $state<Record<string, { characterCount: number; chapter: string | null }>>({})

  function timeLeft(book: BookMetadata) {
    const totals = (model.books.find(entry => entry.id === book.id)?.days ?? []).reduce(
      (total, day) => ({
        charactersRead: total.charactersRead + day.charactersRead,
        readingTime: total.readingTime + day.readingTime
      }),
      { charactersRead: 0, readingTime: 0 }
    )
    const speed = readingSpeed(totals)
    const count = readingInfo[book.id]?.characterCount ?? book.characterCount ?? 0
    if (count === 0 || speed === 0) return null
    return `${formatUnits((count * (1 - book.progress) * 3600) / speed)} left`
  }

  $effect(() => {
    library
    statsConfig.statisticsResetTime
    model.load()
  })

  $effect(() => {
    const timer = setInterval(() => model.refreshDate(), 1000)
    return () => clearInterval(timer)
  })

  $effect(() => {
    let active = true
    Promise.all(
      visibleReadingBooks
        .filter(book => book.epub && book.hasBookInfo)
        .map(async book => {
          const [info, bookmark, document] = await Promise.all([
            invoke<BookInfo>('load_book_info', { id: book.id }),
            invoke<Bookmark | null>('load_bookmark', { id: book.id }),
            invoke<BookDocument>('load_contents', { id: book.id })
          ])
          const chapter = bookmark
            ? (document.toc.findLast(item => {
                const chapterInfo = info.chapterInfo[document.spine[item.spineIndex]]
                if (!chapterInfo) return false
                const offset = item.fragment ? (chapterInfo.fragmentOffsets?.[item.fragment] ?? 0) : 0
                return chapterInfo.currentTotal + offset <= bookmark.characterCount
              })?.label ?? null)
            : null
          return [book.id, { characterCount: info.characterCount, chapter }] as const
        })
    ).then(entries => {
      if (active) readingInfo = Object.fromEntries(entries)
    })
    return () => {
      active = false
    }
  })

  function displayTitle(book: BookMetadata) {
    return book.renamedTitle ?? book.title
  }
</script>

<svelte:window onfocus={() => model.refreshDate()} />

{#snippet readingCard(book: BookMetadata, index: number, triggerProps?: Record<string, unknown>)}
  {@const remaining = timeLeft(book)}
  {@const chapter = readingInfo[book.id]?.chapter}

  <button
    {...triggerProps}
    class={[
      'item-hover-transition flex gap-5 rounded-xl border p-4 hover:bg-primary/20',
      index === 0 ? 'bg-muted/40' : ''
    ]}
    onclick={() => onSelect(book)}
  >
    <div class="w-35 shrink-0">
      <BookCover
        disableHover={true}
        bunko
        title={displayTitle(book)}
        author={book.author}
        src={book.cover ? schemeUrl('cover', book.id) + '?w=512' : null}
      />
    </div>
    <div class="flex min-w-0 flex-1 flex-col justify-between text-left">
      <div class="flex flex-col items-start">
        <span class="text-left font-medium">
          {#if book.epubRemoved}
            <Archive class="inline size-5" />
          {:else if !book.epub}
            <Cloud class="inline size-5" />
          {/if}
          {displayTitle(book)}
        </span>
        {#if book.author}
          <span class="text-sm text-muted-foreground">{book.author}</span>
        {/if}
        {#if downloads[book.id] !== undefined}
          <Progress class="mt-2" value={downloads[book.id] * 100} max={100} />
        {/if}
      </div>
      <div class="flex flex-col items-start gap-px">
        {#if chapter}
          <span class="text-[10px] text-muted-foreground">Current chapter</span>
          <div class="flex w-full items-center gap-2">
            <span class="min-w-0 flex-1 truncate text-sm">
              {chapter}
            </span>

            <span class="flex shrink-0 items-center gap-1 text-[10px] whitespace-nowrap text-muted-foreground">
              <Clock4 class="size-4" />
              {relativeDate(book.lastAccess)}
            </span>
          </div>
        {/if}
        <div class="mt-8 w-full">
          <div class="mb-1 flex justify-between px-px">
            <div class="flex">
              {#if remaining}
                <span class="mr-1 text-[10px] font-bold">{remaining}</span>
              {/if}
              <span class="text-[10px] text-muted-foreground">{(book.progress * 100).toFixed(1)}%</span>
            </div>

            {#if book.charactersTotal > 0}
              <span class="text-[10px] text-muted-foreground">
                {formatNumber(book.charactersRead)} / {formatNumber(book.charactersTotal)}
              </span>
            {/if}
          </div>
          <Progress value={Math.min(book.progress, 1) * 100} max={100} />
        </div>
      </div>
    </div>
  </button>
{/snippet}

<div class="min-h-0 flex-1 scroll-fade-t scrollbar-gutter-stable overflow-y-auto [--fade-size:1rem]">
  <div class={['@container flex flex-col gap-4 px-4 pb-4']}>
    <h1 class={['text-xl font-medium', isMac && 'mt-2']}>Home</h1>

    {#if !statsConfig.statisticsHideOnHome}
      <HomeStatistics {model} onOpen={onStatistics} />
    {/if}

    <div class="grid items-start gap-7 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section class="@container/reading flex min-w-0 flex-col gap-3">
        <h2 class="font-bold">Currently Reading</h2>

        {#if readingBooks.length > 0}
          {#each visibleReadingBooks as book, index (book.id)}
            {@render contextMenu(book, index, readingCard)}
          {/each}
          {#if readingBooks.length > 4}
            <Button
              variant="ghost"
              class="h-8 w-full self-center px-2"
              onclick={() => (showAllReading = !showAllReading)}
            >
              {showAllReading ? 'Show less' : 'Show more'}
            </Button>
          {/if}
        {:else}
          <div class="flex flex-col items-start gap-3 rounded-lg border bg-base-200/40 p-5">
            <BookCheck class="size-6 text-muted-foreground" />
            <h3 class="text-sm font-medium">No books in progress.</h3>
          </div>
        {/if}
      </section>

      <section class="flex min-w-0 flex-col gap-4 border-t pt-5 @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
        <div class="flex items-center justify-between gap-3">
          <h2 class="font-bold">Recently Imported</h2>
        </div>
        {#if recentBooks.length > 0}
          <div class="grid items-start gap-5" style="grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));">
            {#each recentBooks as book, index (book.id)}
              {@render contextMenu(book, index, tile)}
            {/each}
          </div>
        {/if}
      </section>
    </div>
  </div>
</div>
