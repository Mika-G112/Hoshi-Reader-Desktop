<script module lang="ts">
  const downloadingBooks = $state<Record<string, number>>({})
  let openTarget: string | null = null
  let menuDownloads = Promise.resolve()
</script>

<script lang="ts">
  import { parseDate } from '@internationalized/date'
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { Menu, Submenu, type MenuOptions } from '@tauri-apps/api/menu'
  import { ask, message } from '@tauri-apps/plugin-dialog'
  import {
    Archive,
    ArrowDown,
    ArrowUp,
    Check,
    CircleArrowDown,
    CircleCheck,
    Cloud,
    Folder,
    FolderPen,
    ListCheck,
    ListChecks,
    Move,
    BookmarkIcon,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    SlidersHorizontal,
    X,
    Trash2,
    UserPen,
    ChevronRight,
    Download
  } from '@lucide/svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import BookCover from './BookCover.svelte'
  import PageHeader from './PageHeader.svelte'
  import ReadingOverview from './ReadingOverview.svelte'
  import Titlebar from './Titlebar.svelte'
  import BooksSettingsMenu from './BooksSettingsMenu.svelte'
  import { series } from './series'
  import {
    resetSeriesOrder,
    saveSeries,
    seriesSort,
    seriesStore,
    setSeriesOrder,
    setSeriesSort
  } from './seriesStore.svelte'
  import { isMac, isWindows } from './platform'
  import { relativeDate } from './relativeDate'
  import { schemeUrl } from './scheme'
  import { Sortable } from './sortable.svelte'
  import { bookSort, reverseBookSort, setBookSort, sortBooks, sortOption } from './bookSort.svelte'
  import {
    completionDate,
    createShelf,
    isCompleted,
    isFinished,
    moveBook,
    resetShelfOrder,
    saveShelfOrder,
    setShelfOrder,
    shelves,
    sourceTitle
  } from './shelves.svelte'
  import SettingToggle from './SettingToggle.svelte'
  import { shellConfig } from './shellConfig.svelte'
  import { formatNumber, formatUnits } from './statsModel.svelte'
  import { syncConfig } from './syncConfig.svelte'
  import type {
    Bookmark,
    BookMetadata,
    BookStatistics,
    GoogleDriveSyncStatus,
    Sessions,
    ShelfSource,
    SortOption
  } from './types'
  import Toast from './Toast.svelte'
  import Button from './components/Button.svelte'
  import AnimatedNumber from './components/AnimatedNumber.svelte'
  import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from './components/dropdownmenu'
  import { type Snippet } from 'svelte'
  import Progress from './components/Progress.svelte'
  import Dialog from './components/Dialog.svelte'
  import AlertDialog from './components/AlertDialog.svelte'
  import DatePicker from './components/DatePicker.svelte'
  import BookContextMenu from './BookContextMenu.svelte'

  let {
    books,
    library,
    source,
    onImport,
    onOpen,
    onDelete,
    onDeleteLocal,
    onRename,
    onEditAuthor,
    onEditSeries,
    onReload,
    onStatistics
  }: {
    books: BookMetadata[]
    library: BookMetadata[]
    source: ShelfSource | { kind: 'search' }
    onImport: () => void
    onOpen: (id: string, skipSyncOnOpen?: boolean) => void
    onDelete: (id: string) => Promise<void>
    onDeleteLocal: (id: string) => Promise<void>
    onRename: (id: string, title: string) => void
    onEditAuthor: (id: string, author: string) => void
    onEditSeries: (id: string, series: string) => void
    onReload: () => Promise<void>
    onStatistics: () => void
  } = $props()

  export type RenderBook = Snippet<[BookMetadata, number, Record<string, unknown>?]>

  type DeleteRequest = {
    ids: string[]
    localIds: string[]
    text: string
    confirmLabel: string
    clearAfter: boolean
  }

  function displayTitle(book: BookMetadata) {
    return book.renamedTitle ?? book.title
  }

  const shelfName = $derived(source.kind === 'shelf' ? source.name : null)

  const seriesKey = $derived(source.kind === 'series' ? source.key : null)
  const canCustom = $derived(shelfName !== null || seriesKey !== null)
  const option = $derived(seriesKey !== null ? seriesSort(seriesKey).option : sortOption(shelfName))
  const reversed = $derived(seriesKey !== null ? seriesSort(seriesKey).reversed : bookSort.reversed)
  const order = $derived(
    seriesKey !== null ? (seriesStore.orders[seriesKey] ?? []) : shelfName ? (shelves.orders[shelfName] ?? []) : []
  )

  let readingTimes = $state<Record<string, number>>({})

  $effect(() => {
    library
    if (shellConfig.bookshelfLayout !== 'List' && option !== 'Time Read') return
    invoke<BookStatistics[]>('load_all_statistics', { resetTime: 0 }).then(statistics => {
      readingTimes = Object.fromEntries(
        statistics
          .filter(book => !book.isDeleted)
          .map(book => [book.id, book.days.reduce((total, day) => total + day.readingTime, 0)])
      )
    })
  })

  function sortCompleted(books: BookMetadata[]) {
    const dated = books
      .filter(book => completionDate(book) !== null)
      .toSorted((a, b) => completionDate(b)!.getTime() - completionDate(a)!.getTime())
    const unknown = sortBooks(
      books.filter(book => completionDate(book) === null),
      'Recent',
      []
    )
    return [...(bookSort.reversed ? dated.reverse() : dated), ...unknown]
  }

  const sortedBooks = $derived(
    source.kind === 'completed' && option === 'Recent'
      ? sortCompleted(books)
      : sortBooks(books, option, order, reversed, readingTimes)
  )

  function sortBy(next: SortOption) {
    if (seriesKey !== null) setSeriesSort(seriesKey, next)
    else if (option === next && next !== 'Custom') reverseBookSort()
    else setBookSort(next, shelfName)
  }

  let query = $state('')
  let searchInput = $state<HTMLInputElement>()
  let scrollContainer: HTMLElement | undefined

  function updateQuery(value: string) {
    if (isSelecting) clearSelection()
    query = value
    scrollContainer?.scrollTo(0, 0)
  }

  const visibleBooks = $derived.by(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sortedBooks
    return sortedBooks.filter(
      book => displayTitle(book).toLowerCase().includes(needle) || book.author?.toLowerCase().includes(needle)
    )
  })

  const gap = 20
  const padding = 10

  let shelfWidth = $state(0)
  let shelfHeight = $state(0)
  let scrollTop = $state(0)

  function trackScroll(node: HTMLElement) {
    scrollContainer = node
    const update = () => (scrollTop = node.scrollTop)
    update()
    node.addEventListener('scroll', update)
    return () => {
      node.removeEventListener('scroll', update)
      if (scrollContainer === node) scrollContainer = undefined
    }
  }

  const columns = $derived(
    shellConfig.bookshelfLayout === 'List' ? 1 : Math.max(1, Math.floor((shelfWidth - 2 * padding + gap) / (160 + gap)))
  )
  const rowGap = $derived(shellConfig.bookshelfLayout === 'List' ? 0 : gap)
  const rows = $derived(
    Array.from({ length: Math.ceil(visibleBooks.length / columns) }, (_, row) =>
      visibleBooks.slice(row * columns, (row + 1) * columns)
    )
  )
  const rowHeights = $derived.by(() => {
    shelfWidth
    return new SvelteMap<number, number>()
  })

  const rowTops = $derived.by(() => {
    const heights = [...rowHeights.values()]
    const tileWidth = (shelfWidth - 2 * padding - (columns - 1) * gap) / columns
    const fallback = shellConfig.bookshelfLayout === 'List' ? 48 : tileWidth / 0.709 + 60
    const estimate = heights.length ? heights.reduce((sum, height) => sum + height, 0) / heights.length : fallback

    const tops = [0]
    for (let row = 0; row < rows.length; row++) tops.push(tops[row] + (rowHeights.get(row) ?? estimate) + rowGap)
    return tops
  })

  const shownRows = $derived.by(() => {
    const top = scrollTop - padding - shelfHeight
    const bottom = scrollTop - padding + shelfHeight * 2

    let first = 0
    while (first < rows.length - 1 && rowTops[first + 1] <= top) first++
    let last = first
    while (last < rows.length - 1 && rowTops[last + 1] < bottom) last++
    return { first, last }
  })

  let isSelecting = $state(false)
  let selectedIds = $state<string[]>([])
  let anchor = $state<number | null>(null)

  const selectedBooks = $derived(library.filter(book => selectedIds.includes(book.id)))
  const canReorder = $derived(canCustom && option === 'Custom' && isSelecting && !query.trim())

  const sort = new Sortable({
    commit: () => {
      if (seriesKey !== null) saveSeries()
      else if (shelfName) saveShelfOrder(shelfName)
    },
    threshold: 5,
    move: (from, to) => {
      const folders = sortedBooks.map(book => book.folder)
      folders.splice(to, 0, folders.splice(from, 1)[0])
      if (seriesKey !== null) setSeriesOrder(seriesKey, folders)
      else if (shelfName) setShelfOrder(shelfName, folders)
    }
  })

  let resetOrderOpen = $state(false)

  async function confirmResetOrder() {
    resetOrderOpen = false

    if (seriesKey !== null) {
      resetSeriesOrder(seriesKey)
    } else if (shelfName) {
      await resetShelfOrder(shelfName)
    }
  }

  function startDrag(e: PointerEvent, index: number) {
    sort.dragged = false
    if (canReorder && e.button === 0) sort.start(index, e)
  }

  function clearSelection() {
    isSelecting = false
    selectedIds = []
    anchor = null
  }

  $effect(() => {
    source
    clearSelection()
    query = ''
  })

  function selectBook(book: BookMetadata, e?: MouseEvent) {
    if (sort.dragged) {
      sort.dragged = false
      return
    }
    const index = visibleBooks.indexOf(book)
    const modifier = source.kind !== 'home' && e !== undefined && (e.shiftKey || (isMac ? e.metaKey : e.ctrlKey))
    if (e?.shiftKey && isSelecting && anchor !== null) {
      const [from, to] = anchor < index ? [anchor, index] : [index, anchor]
      selectedIds = [...new Set([...selectedIds, ...visibleBooks.slice(from, to + 1).map(selected => selected.id)])]
    } else if (isSelecting || modifier) {
      isSelecting = true
      selectedIds = selectedIds.includes(book.id)
        ? selectedIds.filter(selected => selected !== book.id)
        : [...selectedIds, book.id]
      anchor = index
    } else if (book.epubRemoved) {
      toast?.show('The EPUB of this book was removed.', 'error')
    } else if (!book.epub) {
      openTarget = book.id
      downloadBook(book, true)
    } else {
      openTarget = null
      onOpen(book.id)
    }
  }

  $effect(() => {
    const unlisten = listen<{ id: string; progress: number }>('sync://download-progress', ({ payload }) => {
      if (downloadingBooks[payload.id] !== undefined) downloadingBooks[payload.id] = payload.progress
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  async function downloadBook(book: BookMetadata, open: boolean) {
    if (downloadingBooks[book.id] !== undefined) return
    downloadingBooks[book.id] = 0
    try {
      const downloaded = await invoke<BookMetadata | null>('gdrive_download_book', { id: book.id })
      if (!downloaded) return
      await onReload()
      if (!open || openTarget !== book.id) return
      openTarget = null
      const status = await invoke<GoogleDriveSyncStatus>('gdrive_sync_state')
      onOpen(downloaded.id, status.errorMessage === null)
    } catch (e) {
      toast?.show(String(e), 'error')
    } finally {
      delete downloadingBooks[book.id]
    }
  }

  function queueDownloads(books: BookMetadata[]) {
    for (const book of books) {
      menuDownloads = menuDownloads.then(() => downloadBook(book, false))
    }
  }

  async function moveTo(ids: string[], name: string | null) {
    for (const id of ids) await moveBook(id, name)
    clearSelection()
  }

  function moveItems(ids: string[]) {
    if (!shelves.list.length) {
      return [
        {
          id: 'move-none',
          text: 'None',
          action: () => moveTo(ids, null)
        }
      ]
    }

    return shelves.list.map(shelf => ({
      id: `move-${shelf.name}`,
      text: shelf.name,
      action: () => moveTo(ids, shelf.name)
    }))
  }

  let newShelfDialogOpen = $state(false)
  let newShelfIds = $state<string[]>([])
  let newShelfName = $state('')

  function openNewShelf(ids: string[]) {
    newShelfIds = ids
    newShelfName = ''
    newShelfDialogOpen = true
  }

  async function saveNewShelf() {
    const name = newShelfName.trim().normalize('NFC')
    if (!name) return
    newShelfDialogOpen = false
    await createShelf(name)
    await moveTo(newShelfIds, name)
  }

  let deleteDialogOpen = $state(false)
  let deleteRequest = $state.raw<DeleteRequest | null>(null)
  let deleteBusy = false
  let localOnly = $state(false)

  function deleteSelected() {
    const text =
      selectedBooks.length > 1 ? `Delete ${selectedBooks.length} books?` : `Delete ${selectedBooks.length} book?`
    deleteBooks(selectedBooks, text, true)
  }

  async function deleteBooks(books: BookMetadata[], text: string, clearAfter = false) {
    if (!books.length || deleteDialogOpen || deleteBusy) return
    deleteBusy = true
    try {
      const syncEnabled = syncConfig.enableSync
      const published = syncEnabled
        ? await Promise.all(books.map(book => !!book.epub && invoke<boolean>('gdrive_published_epub', { id: book.id })))
        : []

      deleteRequest = {
        ids: books.map(book => book.id),
        localIds: books.filter((_, i) => published[i]).map(book => book.id),
        text,
        confirmLabel: syncEnabled ? 'Delete Everywhere' : 'Delete',
        clearAfter
      }
      localOnly = deleteRequest.localIds.length > 0
      deleteDialogOpen = true
    } catch (error) {
      toast?.show(String(error), 'error')
    } finally {
      deleteBusy = false
    }
  }

  async function confirmDelete(localOnly: boolean) {
    const request = deleteRequest
    if (!request || !deleteDialogOpen || deleteBusy) return

    deleteBusy = true
    deleteDialogOpen = false
    const ids = localOnly ? request.localIds : request.ids
    const remove = localOnly ? onDeleteLocal : onDelete

    try {
      for (const id of ids) await remove(id)
      if (request.clearAfter) clearSelection()
    } catch (error) {
      toast?.show(String(error), 'error')
    } finally {
      deleteBusy = false
    }
  }

  let completionDialogOpen = $state(false)
  let completionBooks = $state<BookMetadata[]>([])
  let completionEditing = $state(false)
  let completionDay = $state('')
  let completionUnknown = $state(false)
  let completionRemove = $state(false)
  let completionSize = $state<number | null>(null)

  function dayKey(date: Date) {
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  }

  const today = $derived(dayKey(new Date()))

  function formatSize(bytes: number) {
    return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`
  }

  async function openCompletion(books: BookMetadata[]) {
    const book = books.length === 1 ? books[0] : null
    const date = book ? completionDate(book) : null
    completionBooks = books
    completionEditing = book !== null && isCompleted(book)
    completionDay = dayKey(date ?? new Date())
    completionUnknown = completionEditing && date === null
    completionRemove = false
    const sizes = await Promise.all(
      books.filter(book => book.epub).map(book => invoke<number | null>('book_epub_size', { id: book.id }))
    )
    const known = sizes.filter(size => size !== null)
    completionSize = known.length > 0 ? known.reduce((total, size) => total + size, 0) : null
    completionDialogOpen = true
  }

  async function saveCompletion() {
    const [year, month, day] = completionDay.split('-').map(Number)
    const completed = completionUnknown || !year ? 0 : new Date(year, month - 1, day).getTime()
    completionDialogOpen = false
    try {
      for (const book of completionBooks) {
        if (completionEditing) await invoke('set_book_completed', { id: book.id, completed })
        else await invoke('mark_book_read', { id: book.id, completed })
        if (completionRemove && book.epub) await invoke('remove_book_epub', { id: book.id })
      }
    } catch (e) {
      toast?.show(String(e), 'error')
    }
    await onReload()
    clearSelection()
  }

  let markUnreadOpen = $state(false)
  let markUnreadBooks = $state.raw<BookMetadata[]>([])
  const markUnreadTarget = $derived(
    markUnreadBooks.length === 1 ? `"${displayTitle(markUnreadBooks[0])}"` : `${markUnreadBooks.length} books`
  )

  function markUnread(books: BookMetadata[]) {
    if (!books.length) return
    markUnreadBooks = [...books]
    markUnreadOpen = true
  }

  async function confirmMarkUnread() {
    const books = markUnreadBooks
    if (!markUnreadOpen || !books.length) return

    markUnreadOpen = false

    for (const book of books) {
      const sessions = await invoke<Sessions>('load_statistics', {
        folder: book.folder
      })
      await invoke('delete_reading_sessions', {
        folder: book.folder,
        ids: Object.keys(sessions)
      })
      await invoke('save_bookmark', {
        id: book.id,
        chapterIndex: 0,
        progress: 0,
        characterCount: 0
      })
      await invoke('set_book_completed', { id: book.id, completed: null })
    }

    await onReload()
    clearSelection()
  }

  async function markItems(books: BookMetadata[]) {
    const canMarkUnread = await Promise.all(
      books.map(async book => {
        const [bookmark, sessions] = await Promise.all([
          invoke<Bookmark | null>('load_bookmark', { id: book.id }),
          invoke<Sessions>('load_statistics', { folder: book.folder })
        ])
        return (
          !book.epubRemoved &&
          (isCompleted(book) ||
            (bookmark !== null &&
              (bookmark.chapterIndex > 0 || bookmark.progress > 0 || bookmark.characterCount > 0)) ||
            Object.values(sessions).some(session => session.value !== null))
        )
      })
    )
    const unread = books.filter((_, index) => canMarkUnread[index])
    const unreadItem = {
      id: 'mark-unread',
      text: 'Unread',
      enabled: unread.length > 0,
      action: () => markUnread(unread)
    }
    if (books.length === 1 && isCompleted(books[0])) {
      return [
        {
          id: 'completion-date',
          text: 'Completion Date…',
          enabled: true,
          action: () => openCompletion(books)
        },
        unreadItem
      ]
    }
    const read = books.filter(
      book => !book.epubRemoved && !isCompleted(book) && (book.hasBookInfo || (book.characterCount ?? 0) > 0)
    )
    return [
      {
        id: 'mark-read',
        text: 'Read…',
        enabled: read.length > 0,
        action: () => openCompletion(read)
      },
      unreadItem
    ]
  }

  let renameDialogOpen = $state(false)
  let renameId = $state<string | null>(null)
  let renameText = $state('')

  function openRename(book: BookMetadata) {
    renameId = book.id
    renameText = displayTitle(book)
    renameDialogOpen = true
  }

  function saveRename() {
    if (renameId) onRename(renameId, renameText.trim())
    renameDialogOpen = false
  }

  let authorDialogOpen = $state(false)
  let authorId = $state<string | null>(null)
  let authorText = $state('')

  async function openEditAuthor(book: BookMetadata) {
    authorId = book.id
    authorText = book.author ?? (await invoke<string | null>('epub_author', { id: book.id })) ?? ''
    authorDialogOpen = true
  }

  function saveAuthor() {
    if (authorId) onEditAuthor(authorId, authorText.trim())
    authorDialogOpen = false
  }

  let seriesDialogOpen = $state(false)
  let seriesBook = $state<BookMetadata | null>(null)
  let seriesName = $state('')
  let seriesText = $state('')

  function openEditSeries(book: BookMetadata) {
    seriesBook = book
    seriesName =
      series(library, seriesStore.names).find(group => group.books.some(entry => entry.id === book.id))?.name ?? ''
    seriesText = seriesName
    seriesDialogOpen = true
  }

  function saveEditSeries() {
    const text = seriesText.trim()
    if (seriesBook && (seriesBook.series || text !== seriesName)) onEditSeries(seriesBook.id, text)
    seriesDialogOpen = false
  }

  let toast = $state<ReturnType<typeof Toast>>()
  let activeBookMenuId = $state<string | null>(null)

  function showMenu(bookId: string, open: boolean) {
    if (open) {
      activeBookMenuId = bookId
    } else if (activeBookMenuId === bookId) {
      activeBookMenuId = null
    }
  }

  function charactersRead(book: BookMetadata) {
    return isFinished(book) ? book.charactersTotal : book.charactersRead
  }

  function characters(book: BookMetadata) {
    return `${formatNumber(charactersRead(book))} / ${formatNumber(book.charactersTotal)}`
  }

  const shelfCharacters = $derived(
    books.reduce(
      (sum, book) => ({
        read: sum.read + charactersRead(book),
        total: sum.total + book.charactersTotal
      }),
      { read: 0, total: 0 }
    )
  )

  function lastRead(book: BookMetadata) {
    const label = relativeDate(book.lastAccess)
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
</script>

<svelte:window
  onkeydown={e => {
    if (e.key === 'Escape' && isSelecting) clearSelection()
  }}
/>

{#snippet selectionBar()}
  <div
    class="fixed right-4 bottom-4 z-10 flex h-12 flex-wrap items-center gap-1 overflow-hidden rounded-xl bg-glass pr-2 pl-4 shadow backdrop-blur-lg"
  >
    <div class="text-sm font-bold">
      <span>Selected</span>
      <AnimatedNumber value={selectedIds.length} />
      <span>
        {#if selectedIds.length > 1}
          Books
        {:else}
          Book
        {/if}
      </span>
    </div>
    <DropdownMenu class="min-w-40">
      {#snippet trigger({ props })}
        <Button
          variant="glass"
          class="h-8 px-2 text-sm text-foreground!"
          disabled={selectedIds.length === 0}
          {...props}
        >
          <Folder class="size-4 sm:mr-1" />
          <span class="hidden sm:block">Move to</span>
        </Button>
      {/snippet}
      <DropdownMenuGroup items={moveItems(selectedIds)}>
        {#snippet item({ text, action })}
          <DropdownMenuItem class="h-8 w-full justify-start px-2 text-sm select-none" onSelect={action}>
            {text}
          </DropdownMenuItem>
        {/snippet}
        <div class="my-1 h-px w-full bg-muted-foreground-glass"></div>
        <DropdownMenuItem class="border-muted-foreground-glass" onSelect={() => openNewShelf(selectedIds)}>
          New Shelf…
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenu>
    <DropdownMenu class="min-w-40">
      {#snippet trigger({ props })}
        <Button
          variant="glass"
          class="h-8 px-2 text-sm text-foreground!"
          disabled={selectedIds.length === 0}
          {...props}
        >
          <CircleCheck class="size-4 sm:mr-1" />
          <span class="hidden sm:block">Mark as</span>
        </Button>
      {/snippet}
      {#await markItems(selectedBooks) then items}
        <DropdownMenuGroup>
          {#each items as item (item.id)}
            <DropdownMenuItem disabled={item.enabled === false} onSelect={item.action}>
              {item.text}
            </DropdownMenuItem>
          {/each}
        </DropdownMenuGroup>
      {/await}
    </DropdownMenu>
    <Button
      variant="glass"
      class="h-8 px-2 text-sm text-foreground! hover:text-destructive!"
      disabled={selectedIds.length === 0}
      onclick={deleteSelected}
    >
      <Trash2 class="size-4 sm:mr-1" />
      <span class="hidden sm:block">Delete</span>
    </Button>
    {#if canCustom && option === 'Custom'}
      <Button
        variant="glass"
        class="h-8 px-2 text-sm text-foreground!"
        disabled={order.length === 0}
        onclick={() => (resetOrderOpen = true)}
      >
        <RotateCcw class="size-4 sm:mr-1" />
        <span class="hidden sm:block">Reset Order</span>
      </Button>
    {/if}
    <Button variant="default" class="h-8 px-2 text-sm" onclick={clearSelection}>Done</Button>
  </div>
{/snippet}

{#snippet contextMenu(book: BookMetadata, index: number, renderBook: RenderBook)}
  {#if isSelecting}
    {@render renderBook(book, index)}
  {:else}
    {@const ids = isSelecting ? selectedIds : [book.id]}
    {@const targets = isSelecting ? selectedBooks : [book]}
    <BookContextMenu
      bind:open={() => activeBookMenuId === book.id, open => showMenu(book.id, open)}
      batch={isSelecting}
      moveItems={moveItems(ids)}
      getMarkItems={() => markItems(targets)}
      onNewShelf={() => openNewShelf(ids)}
      onSelectBook={source.kind === 'home'
        ? undefined
        : () => {
            isSelecting = true
            selectBook(book)
          }}
      items={[
        ...(syncConfig.enableSync && !book.epub && !book.epubRemoved
          ? [
              {
                id: `download-${book.id}`,
                text: 'Download',
                icon: Download,
                action: () => queueDownloads([book])
              }
            ]
          : []),
        { id: 'rename', text: 'Rename', icon: Pencil, action: () => openRename(book) },
        { id: 'author', text: 'Edit Author', icon: UserPen, action: () => openEditAuthor(book) },
        ...(shellConfig.showSeries
          ? [{ id: 'series', text: 'Edit Series', icon: FolderPen, action: () => openEditSeries(book) }]
          : []),
        {
          id: 'delete',
          text: 'Delete',
          icon: Trash2,
          action: () => (isSelecting ? deleteSelected() : deleteBooks([book], `Delete "${displayTitle(book)}"?`))
        }
      ]}
    >
      {#snippet children({ props })}
        {@render renderBook(book, index, props)}
      {/snippet}
    </BookContextMenu>
  {/if}
{/snippet}

{#snippet status(book: BookMetadata, bar = true, percentage = true)}
  <div class="flex h-4 items-center gap-1">
    {#if bar}
      <Progress value={Math.min(book.progress, 1) * 100} />
    {/if}
    {#if percentage}
      <span class={['text-[11px] font-medium text-muted-foreground tabular-nums', bar && 'w-10 shrink-0 text-right']}>
        {(book.progress * 100).toFixed(1)}%
      </span>
    {/if}
  </div>
{/snippet}

{#snippet bookTile(book: BookMetadata, index: number, triggerProps?: Record<string, unknown>)}
  {@const isDragging = canReorder && sort.index === index}
  <div {...triggerProps}>
    <div onclick={e => selectBook(book, e)} onpointerdown={e => startDrag(e, index)}>
      <BookCover
        bunko
        {isSelecting}
        isFinished={isFinished(book)}
        disableHover={isSelecting}
        isSelected={isSelecting && selectedIds.includes(book.id)}
        title={displayTitle(book)}
        author={book.author}
        class={canReorder
          ? `cursor-grab transition-[scale,opacity] duration-150 ${isDragging ? 'scale-[0.98] opacity-50' : ''}`
          : undefined}
        src={book.cover ? schemeUrl('cover', book.id) + '?w=512' : null}
      />
    </div>
    {#if source.kind !== 'home' && (shellConfig.bookshelfShowProgressBar || shellConfig.bookshelfShowPercentage || (shellConfig.bookshelfShowCharacters && book.charactersTotal > 0))}
      <div class="mt-0.5 flex flex-col">
        {#if shellConfig.bookshelfShowProgressBar || shellConfig.bookshelfShowPercentage}
          {@render status(book, shellConfig.bookshelfShowProgressBar, shellConfig.bookshelfShowPercentage)}
        {/if}
        {#if shellConfig.bookshelfShowCharacters && book.charactersTotal > 0}
          <span class="text-[11px] leading-4 text-muted-foreground tabular-nums">
            {characters(book)}
          </span>
        {/if}
      </div>
    {/if}
    {#if source.kind === 'home' || shellConfig.bookshelfShowTitle}
      <span
        class={[
          'mt-1 text-sm leading-snug transition-colors',
          downloadingBooks[book.id] === undefined ? 'line-clamp-2' : 'line-clamp-1'
        ]}
      >
        {#if book.epubRemoved}
          <Archive class="inline size-4" />
        {:else if !book.epub}
          <Cloud class="inline size-4" />
        {/if}
        {displayTitle(book)}
      </span>
    {/if}
    {#if source.kind !== 'home' && shellConfig.bookshelfShowAuthor && book.author}
      <span class="truncate text-xs text-muted-foreground">{book.author}</span>
    {/if}
    {#if downloadingBooks[book.id] !== undefined}
      <div class="flex items-center gap-1.5 px-0.5 text-muted-foreground">
        <CircleArrowDown class="size-3.5 shrink-0" />
        <Progress value={downloadingBooks[book.id] * 100} />
      </div>
    {/if}
  </div>
{/snippet}

{#snippet characterTotal()}
  <span>
    {formatNumber(shelfCharacters.read)} / {formatNumber(shelfCharacters.total)}
    <span class="hidden @2xl:inline">{' '}characters</span>
  </span>
{/snippet}

{#snippet sortHeader(label: string, value: SortOption, className = '')}
  <th class={['h-12 border-b bg-background px-3 text-left text-sm font-medium', className]}>
    <button
      class={[
        'inline-flex items-center gap-1.5 font-bold',
        option === value ? 'text-foreground' : 'text-muted-foreground'
      ]}
      onclick={() => sortBy(value)}
    >
      {label}
      {#if option === value}
        {#if (value === 'Title' || value === 'Author') !== reversed}
          <ArrowUp class="size-3" />
        {:else}
          <ArrowDown class="size-3" />
        {/if}
      {/if}
    </button>
  </th>
{/snippet}

{#snippet bookRow(book: BookMetadata, index: number, triggerProps?: Record<string, unknown>)}
  {@const download = downloadingBooks[book.id]}
  <tr
    {...triggerProps}
    tabindex="0"
    onclick={e => selectBook(book, e)}
    onkeydown={e => e.key === 'Enter' && selectBook(book)}
    onpointerdown={e => startDrag(e, index)}
    bind:offsetHeight={null, (height: number) => rowHeights.set(index, height)}
    class={[
      'border-b border-border text-foreground transition-colors focus-visible:bg-muted',
      isSelecting && selectedIds.includes(book.id) ? 'bg-primary-glass' : 'hover:bg-muted/70',
      canReorder ? 'cursor-grab' : 'cursor-pointer',
      sort.index === index && 'opacity-40'
    ]}
  >
    <td class="px-3 py-2 align-middle">
      <div class="flex min-w-0 items-center gap-3">
        <BookCover
          class="w-30 shrink-0"
          bunko
          disableHover={true}
          title={displayTitle(book)}
          author={book.author}
          src={book.cover ? schemeUrl('cover', book.id) + '?w=512' : null}
        />

        <div class="ml-5 flex min-w-0 flex-1 flex-col gap-1">
          <span class="text-base leading-snug font-semibold wrap-anywhere whitespace-normal">
            {#if book.epubRemoved}
              <Archive class="mb-0.5 inline size-3.5" />
            {:else if !book.epub}
              <Cloud class="mb-0.5 inline size-3.5" />
            {/if}
            <span class="text-base">
              {displayTitle(book)}
            </span>
          </span>
          {#if download !== undefined}
            <div class="flex w-32 max-w-full items-center gap-1.5 text-muted-foreground">
              <CircleArrowDown class="size-3.5 shrink-0" />
              <Progress value={download * 100} />
            </div>
          {:else if book.author}
            <span class="truncate text-sm text-muted-foreground">{book.author}</span>
          {/if}
        </div>
      </div>
    </td>

    <td class="px-3">
      <div class="flex items-center gap-2">
        <Progress value={Math.min(book.progress, 1) * 100} />
        <span class="text-xs text-muted-foreground">
          {(book.progress * 100).toFixed(1)}%
        </span>
      </div>

      {#if book.charactersTotal > 0}
        <div class="text-[11px] text-muted-foreground tabular-nums @3xl:hidden">
          {characters(book)}
        </div>
      {/if}
    </td>

    <td class="px-3 text-left align-middle tabular-nums">
      {#if book.charactersTotal > 0}
        <div class="flex items-center gap-1">
          <span>{formatNumber(charactersRead(book))}</span>
          <span class="text-muted-foreground">/ {formatNumber(book.charactersTotal)}</span>
        </div>
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </td>

    <td class="px-3 text-left align-middle whitespace-nowrap tabular-nums">
      {#if readingTimes[book.id]}
        {formatUnits(readingTimes[book.id])}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </td>

    <td class="px-3 text-left align-middle whitespace-nowrap text-muted-foreground">
      {book.progress > 0 ? lastRead(book) : '—'}
    </td>
  </tr>
{/snippet}

<div
  class={['@container flex h-full scroll-fade-y flex-col bg-background', source.kind !== 'search' && 'pt-8']}
  onscrollcapture={() => (activeBookMenuId = null)}
>
  {#if isSelecting}
    {@render selectionBar()}
  {/if}

  {#if source.kind === 'search'}
    <PageHeader title="Search">
      <div class="mt-1 flex gap-1.5">
        <div
          class="flex h-8 min-w-0 flex-1 items-center rounded-xl border px-2 focus-within:ring focus-within:ring-primary"
        >
          <Search class="size-4.5 shrink-0 text-muted-foreground" />
          <input
            bind:this={searchInput}
            bind:value={() => query, updateQuery}
            {@attach node => {
              node.focus()
            }}
            class="min-w-0 flex-1 pl-1"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            aria-label="Search by title or author"
          />
          {#if query}
            <button
              type="button"
              class="ml-auto"
              aria-label="Clear search"
              onmousedown={e => e.preventDefault()}
              onclick={() => {
                updateQuery('')
                searchInput?.focus()
              }}
            >
              <X class="size-4.5 text-muted-foreground hover:text-foreground" />
            </button>
          {/if}
        </div>
        <BooksSettingsMenu contentProps={{ align: 'end', alignOffset: 12, sideOffset: 8 }}>
          {#snippet trigger({ props })}
            <Button
              {...props}
              variant="outline"
              class="size-8 shrink-0 text-muted-foreground"
              aria-label="Books Settings"
            >
              <SlidersHorizontal class="size-4" />
            </Button>
          {/snippet}
        </BooksSettingsMenu>
      </div>
    </PageHeader>
  {:else}
    <Titlebar class="bg-background" />
  {/if}

  {#if source.kind === 'search' && !query.trim()}
    <div class="flex-1"></div>
  {:else if source.kind === 'home' && library.length > 0}
    <ReadingOverview
      {books}
      {library}
      downloads={downloadingBooks}
      tile={bookTile}
      onSelect={selectBook}
      {contextMenu}
      {onStatistics}
    />
  {:else if books.length === 0}
    <div class="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
      No Books
      {#if source.kind === 'home'}
        <Button class="h-7 w-24 shrink-0 px-2" onclick={onImport}>
          <Plus class="size-4" />
          Import
        </Button>
      {/if}
    </div>
  {:else if visibleBooks.length === 0}
    <div class="flex flex-1 items-center justify-center px-6 text-center text-sm text-muted-foreground">No Results</div>
  {:else if shellConfig.bookshelfLayout === 'List'}
    <div
      class="flex-1 overflow-y-auto"
      bind:clientWidth={shelfWidth}
      bind:clientHeight={shelfHeight}
      {@attach trackScroll}
    >
      <table class="w-full min-w-176 table-fixed border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-background">
          <tr>
            {@render sortHeader('Title', 'Title')}
            {@render sortHeader('Progress', 'Progress', 'w-[20%]')}
            {@render sortHeader('Characters', 'Characters', 'w-[15%]')}
            {@render sortHeader('Time Read', 'Time Read', 'w-[10%]')}
            {@render sortHeader('Last Read', 'Recent', 'w-[10%]')}
          </tr>
        </thead>
        <tbody use:sort.container>
          {#if canReorder}
            {#each visibleBooks as book, index (book.id)}
              {@render contextMenu(book, index, bookRow)}
            {/each}
          {:else}
            {@const { first, last } = shownRows}
            {#if first > 0}
              <tr class="border-0" style:height="{rowTops[first]}px"></tr>
            {/if}
            {#each visibleBooks.slice(first, last + 1) as book, offset (book.id)}
              {@render contextMenu(book, first + offset, bookRow)}
            {/each}
            {#if last < rows.length - 1}
              <tr class="border-0" style:height="{rowTops[rows.length] - rowTops[last + 1]}px"></tr>
            {/if}
          {/if}
        </tbody>
      </table>
    </div>
  {:else}
    <div
      class="flex-1 [scrollbar-gutter:stable] overflow-y-auto"
      bind:clientWidth={shelfWidth}
      bind:clientHeight={shelfHeight}
      {@attach trackScroll}
    >
      {#if canReorder}
        <div
          class="grid content-start gap-5 p-5"
          style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));"
          use:sort.container
        >
          {#each visibleBooks as book, index (book.id)}
            {@render contextMenu(book, index, bookTile)}
          {/each}
        </div>
      {:else}
        {@const { first, last } = shownRows}
        <div
          class="flex flex-col gap-5 px-5"
          style:padding-top="{padding + rowTops[first]}px"
          style:padding-bottom="{padding + rowTops[rows.length] - rowTops[last + 1]}px"
        >
          {#each rows.slice(first, last + 1) as row, offset (first + offset)}
            <div
              class="grid gap-5"
              style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
              bind:offsetHeight={null, (height: number) => rowHeights.set(first + offset, height)}
            >
              {#each row as book, column (book.id)}
                {@const index = (first + offset) * columns + column}
                {@render contextMenu(book, index, bookTile)}
              {/each}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <Toast bind:this={toast} />

  {#snippet dialogTitle(title: string, props: Record<string, unknown>)}
    <h3 {...props} class="mb-2 text-center text-base font-semibold">{title}</h3>
  {/snippet}

  <Dialog bind:open={newShelfDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title({ props })}
      {@render dialogTitle('New Shelf', props)}
    {/snippet}
    <div>
      <input
        class="h-9 min-h-8 w-full rounded-xl border px-2"
        placeholder="Shelf name"
        bind:value={newShelfName}
        onkeydown={e => {
          if (e.key === 'Enter') saveNewShelf()
        }}
      />
      <div class="mt-2 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (newShelfDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" onclick={saveNewShelf} disabled={newShelfName.trim() === ''}>Create</Button>
      </div>
    </div>
  </Dialog>

  <Dialog bind:open={renameDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title({ props })}
      {@render dialogTitle('Rename', props)}
    {/snippet}
    <div>
      <input
        class="h-9 min-h-8 w-full rounded-xl border px-2"
        placeholder="Shelf name"
        bind:value={renameText}
        onkeydown={e => {
          if (e.key === 'Enter') saveRename()
        }}
      />
      <div class="mt-2 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (renameDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" onclick={saveRename}>Save</Button>
      </div>
    </div>
  </Dialog>

  <Dialog bind:open={authorDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title({ props })}
      {@render dialogTitle('Edit Author', props)}
    {/snippet}
    <div>
      <input
        class="h-9 min-h-8 w-full rounded-xl border px-2"
        placeholder="Shelf name"
        bind:value={authorText}
        onkeydown={e => {
          if (e.key === 'Enter') saveAuthor()
        }}
      />
      <div class="mt-2 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (authorDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" onclick={saveAuthor}>Save</Button>
      </div>
    </div>
  </Dialog>

  <Dialog bind:open={seriesDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title({ props })}
      {@render dialogTitle('Edit Series', props)}
    {/snippet}
    <div>
      <input
        class="h-9 min-h-8 w-full rounded-xl border px-2"
        placeholder="Shelf name"
        bind:value={seriesText}
        onkeydown={e => {
          if (e.key === 'Enter') saveEditSeries()
        }}
      />
      <div class="mt-2 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (seriesDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" onclick={saveEditSeries}>Save</Button>
      </div>
    </div>
  </Dialog>

  <AlertDialog
    bind:open={deleteDialogOpen}
    title="Delete Book"
    confirmLabel={deleteRequest?.confirmLabel}
    onConfirm={() => confirmDelete(localOnly)}
  >
    {#snippet description()}
      {#if deleteRequest}
        <p class="mt-1 text-xs text-muted-foreground">
          {deleteRequest.text}
        </p>

        {#if deleteRequest.localIds.length}
          <label class="mt-2 flex items-center gap-2">
            <input type="radio" bind:group={localOnly} value={true} />
            Delete Local ({deleteRequest.localIds.length})
          </label>

          <label class="mt-1 flex items-center gap-2">
            <input type="radio" bind:group={localOnly} value={false} />
            Delete Everywhere ({deleteRequest.ids.length})
          </label>
        {/if}
      {/if}
    {/snippet}
  </AlertDialog>

  <AlertDialog
    bind:open={markUnreadOpen}
    title="Mark Unread?"
    description={`This will reset the bookmark and statistics for ${markUnreadTarget}.`}
    confirmLabel="Mark Unread"
    onConfirm={confirmMarkUnread}
  />

  <AlertDialog
    bind:open={resetOrderOpen}
    title="Reset Order?"
    description={seriesKey !== null
      ? 'This restores the default order.'
      : 'This restores the default order on all devices.'}
    confirmLabel="Reset"
    onConfirm={confirmResetOrder}
  />

  <Dialog bind:open={completionDialogOpen} class="max-w-100 p-4 sm:max-w-100!" showCloseButton={false}>
    {#snippet title({ props })}
      {@render dialogTitle('Mark as Read', props)}
    {/snippet}
    <div class="flex flex-col">
      {#if completionBooks.length === 1}
        {@const book = completionBooks[0]}
        <div>
          <BookCover
            class="mx-auto w-50"
            bunko
            disableHover={true}
            title={displayTitle(book)}
            author={book.author}
            src={book.cover ? schemeUrl('cover', book.id) + '?w=512' : null}
          />
          <div class="my-2 flex flex-col border-b pb-1">
            <span class="line-clamp-2 text-sm">{displayTitle(book)}</span>
            {#if book.author}
              <span class="truncate text-xs text-muted-foreground">
                {book.author}
              </span>
            {/if}
          </div>
        </div>
      {:else}
        <p class="mb-2 text-sm text-muted-foreground">
          {completionBooks.length} books
        </p>
      {/if}

      <div class="flex flex-col gap-2">
        {#if completionSize !== null}
          <div class="flex flex-col">
            <SettingToggle
              variant="switch"
              label={completionBooks.length === 1 ? 'Delete EPUB' : 'Delete EPUBs'}
              bind:checked={completionRemove}
              onchange={() => {}}
            />
            <span class="text-xs text-muted-foreground">
              Frees {formatSize(completionSize)} on this device{syncConfig.enableSync ? ' and on Google Drive' : ''}.
            </span>
          </div>
        {/if}

        <SettingToggle variant="switch" label="Unknown Date" bind:checked={completionUnknown} onchange={() => {}} />
        {#if !completionUnknown}
          <div class="flex items-center justify-between gap-3 text-sm">
            Completion Date
            <DatePicker
              class="h-8! w-44"
              maxValue={parseDate(today)}
              bind:value={
                () => (completionDay ? parseDate(completionDay) : undefined),
                date => (completionDay = date?.toString() ?? '')
              }
            />
          </div>
        {/if}
      </div>

      <div class="mt-4 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (completionDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" disabled={!completionUnknown && !completionDay} onclick={saveCompletion}>Done</Button>
      </div>
    </div>
  </Dialog>
</div>
