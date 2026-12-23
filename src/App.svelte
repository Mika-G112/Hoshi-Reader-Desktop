<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { message, open } from '@tauri-apps/plugin-dialog'
  import { getCurrentWebview } from '@tauri-apps/api/webview'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import {
    ALargeSmall,
    ArrowDown,
    ArrowDownUp,
    ArrowUp,
    Check,
    ChevronRight,
    ChevronUp,
    Clock,
    Eye,
    GripVertical,
    Hourglass,
    LayoutGrid,
    Library,
    List,
    Pencil,
    Percent,
    Plus,
    SlidersHorizontal,
    Trash2,
    UserPen,
    UserRound,
    type LucideIcon
  } from '@lucide/svelte'
  import { chromeOverride, chromeTheme } from './lib/theme.svelte'
  import Bookshelf from './lib/Bookshelf.svelte'
  import DictionarySearch from './lib/DictionarySearch.svelte'
  import Statistics from './lib/Statistics.svelte'
  import ManageShelves from './lib/ManageShelves.svelte'
  import Rail from './lib/Rail.svelte'
  import Reader from './lib/Reader.svelte'
  import { readerConfig } from './lib/readerConfig.svelte'
  import type { BookHighlight } from './lib/highlights'
  import Settings, { settingsTabs, type SettingsTab } from './lib/Settings.svelte'
  import SourceList from './lib/SourceList.svelte'
  import ChangelogDialog from './lib/ChangelogDialog.svelte'
  import UpdateDialog from './lib/UpdateDialog.svelte'
  import AttachDialog from './lib/AttachDialog.svelte'
  import type {
    AppView,
    BookMetadata,
    BookDocument,
    BookInfo,
    Bookmark,
    ShelfSource,
    TocItem,
    SortOption
  } from './lib/types'
  import { autoUpdateDictionaries, setHachidori } from './lib/dictConfig.svelte'
  import {
    authors,
    isCompleted,
    loadShelves,
    migrateShelfOrders,
    sameSource,
    shelfBooks,
    shelves
  } from './lib/shelves.svelte'
  import { series } from './lib/series'
  import { loadSeries, renameSeries, seriesSort, seriesStore, setSeriesSort } from './lib/seriesStore.svelte'
  import { shellConfig, saveShellConfig } from './lib/shellConfig.svelte'
  import { configureSync, network } from './lib/syncConfig.svelte'
  import { setPresence } from './lib/discordPresence'
  import Button from './lib/components/Button.svelte'
  import { ContextMenu, ContextMenuGroup } from './lib/components/contextmenu'
  import Dialog from './lib/components/Dialog.svelte'
  import {
    DropdownMenu,
    DropdownMenuSub,
    DropdownMenuRadioGroup,
    DropdownMenuCheckboxGroup
  } from './lib/components/dropdownmenu'
  import MojiIcon from './lib/MojiIcon.svelte'
  import { ToggleGroup } from './lib/components/toggle'
  import { bookSort, reverseBookSort, setBookSort, sortOption } from './lib/bookSort.svelte'
  import WindowsTitlebar from './lib/WindowsTitlebar.svelte'

  type OpenedBook = {
    id: string
    folder: string
    title: string
    spine: string[]
    toc: TocItem[]
    cover: string | null
    savedHighlights: BookHighlight[]
    bookInfo: BookInfo
    bookmark: Bookmark | null
    completed: boolean
    skipSyncOnOpen: boolean
  }

  let books = $state<BookMetadata[]>([])
  let current = $state<OpenedBook | null>(null)
  let view = $state<AppView>('books')
  let source = $state<ShelfSource>({ kind: 'home' })
  let settingsTab = $state<SettingsTab>('dictionaries')
  let manageShelves = $state<ReturnType<typeof ManageShelves>>()
  let sourceOpen = $state(true)

  const sortFields = [
    ['Recent', Clock],
    ['Title', ALargeSmall],
    ['Author', UserPen],
    ['Progress', Percent],
    ['Time Read', Hourglass],
    ['Characters', MojiIcon],
    ['Custom', GripVertical]
  ] as const

  const showFields = [
    ['Progress Bar', 'bookshelfShowProgressBar'],
    ['Percentage', 'bookshelfShowPercentage'],
    ['Characters', 'bookshelfShowCharacters'],
    ['Title', 'bookshelfShowTitle'],
    ['Author', 'bookshelfShowAuthor']
  ] as const

  const shelfName = $derived(source.kind === 'shelf' ? source.name : null)
  const seriesKey = $derived(source.kind === 'series' ? source.key : null)
  const canCustom = $derived(shelfName !== null || seriesKey !== null)
  const option = $derived(seriesKey !== null ? seriesSort(seriesKey).option : sortOption(shelfName))
  const reversed = $derived(seriesKey !== null ? seriesSort(seriesKey).reversed : bookSort.reversed)
  const SortIcon = $derived(sortFields.find(([label]) => label === option)?.[1] ?? ArrowDownUp)

  function sortBy(next: SortOption) {
    if (seriesKey !== null) setSeriesSort(seriesKey, next)
    else if (option === next && next !== 'Custom') reverseBookSort()
    else setBookSort(next, shelfName)
  }

  const hasSource = $derived(view === 'books' || view === 'settings')
  const bookSeries = $derived(shellConfig.showSeries ? series(books, seriesStore.names) : [])
  const bookAuthors = $derived(shellConfig.showAuthors ? authors(books) : [])
  const bookShelves = $derived(
    shelves.list
      .map(shelf => ({
        name: shelf.name,
        count: shelfBooks(books, { kind: 'shelf', name: shelf.name }).length
      }))
      .filter(shelf => shelf.count > 0)
  )
  const visibleShelves = $derived(bookShelves.filter(shelf => !shellConfig.hiddenShelves.includes(shelf.name)))
  const unshelvedCount = $derived(shelfBooks(books, { kind: 'unshelved' }).length)
  const completedCount = $derived(shellConfig.showCompleted ? shelfBooks(books, { kind: 'completed' }).length : 0)

  $effect(() => {
    if (source.kind === 'completed' && !shellConfig.showCompleted) source = { kind: 'home' }
    if (source.kind === 'shelf' && shellConfig.hiddenShelves.includes(source.name)) source = { kind: 'home' }
    const key = source.kind === 'series' ? source.key : null
    if (key === null) return
    const group = bookSeries.find(entry => entry.key === key)
    if (!group) source = { kind: 'home' }
    else if (source.kind === 'series' && source.name !== group.name) source = { ...source, name: group.name }
  })

  async function refresh() {
    books = await invoke<BookMetadata[]>('list_books')
  }

  let reloadTimer: ReturnType<typeof setTimeout> | undefined

  function scheduleReload() {
    if (reloadTimer) return
    reloadTimer = setTimeout(async () => {
      reloadTimer = undefined
      if (current) return
      await loadShelves()
      await refresh()
    }, 2000)
  }

  async function importPaths(paths: string[]) {
    const errors: string[] = []
    for (const path of paths) {
      try {
        await invoke('import_book', { path })
      } catch (error) {
        errors.push(`${path.split(/[\\/]/).pop()}: ${error}`)
      }
    }
    if (paths.length) await refresh()
    if (errors.length) await message(errors.join('\n'), { title: 'Error', kind: 'error' })
  }

  $effect(() => {
    document.documentElement.dataset.theme = chromeTheme(!!current)
    const scheme = chromeOverride()
    getCurrentWindow().setTheme(scheme)
    invoke('set_menu_theme', { dark: scheme && scheme === 'dark' })
  })

  $effect(() => {
    if (!current) setPresence({ details: 'Browsing library' })
  })

  $effect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent(async event => {
      if (current || view !== 'books' || event.payload.type !== 'drop') return
      await importPaths(event.payload.paths.filter(path => path.toLowerCase().endsWith('.epub')))
    })
    return () => {
      unlisten.then(f => f())
    }
  })

  async function importBook() {
    const result = await open({
      multiple: true,
      filters: [{ name: 'EPUB', extensions: ['epub'] }]
    })
    if (result) await importPaths(result)
  }

  async function enterFullscreen() {
    const win = getCurrentWindow()
    if (await win.isFullscreen()) return
    await new Promise<void>(resolve => {
      let timer = window.setTimeout(done, 1000)
      function done() {
        window.removeEventListener('resize', onResize)
        resolve()
      }
      function onResize() {
        clearTimeout(timer)
        timer = window.setTimeout(done, 150)
      }
      window.addEventListener('resize', onResize)
      win.setFullscreen(true)
    })
  }

  async function openBook(id: string, skipSyncOnOpen = false) {
    const fullscreen = readerConfig.openInFullscreen ? enterFullscreen() : null
    const document = await invoke<BookDocument>('open_book', { id })
    const bookInfo = await invoke<BookInfo>('load_book_info', { id })
    const bookmark = await invoke<Bookmark | null>('load_bookmark', { id })
    const book = books.find(b => b.id === id)!
    const savedHighlights = await invoke<BookHighlight[]>('load_highlights', {
      id
    })
    await fullscreen
    current = {
      id,
      folder: book.folder,
      title: book.renamedTitle ?? document.title,
      spine: document.spine,
      toc: document.toc,
      cover: book.cover ?? null,
      savedHighlights,
      bookInfo,
      bookmark,
      completed: isCompleted(book),
      skipSyncOnOpen
    }
  }

  async function deleteBook(id: string) {
    await invoke('delete_book', { id })
    await loadShelves()
    await refresh()
  }

  async function deleteLocalBook(id: string) {
    await invoke('delete_local_book', { id })
    await refresh()
  }

  async function renameBook(id: string, title: string) {
    await invoke('rename_book', { id, title })
    await refresh()
  }

  async function editBookAuthor(id: string, author: string) {
    await invoke('set_book_author', { id, author })
    await refresh()
  }

  async function editBookSeries(id: string, series: string) {
    await invoke('set_book_series', { id, series })
    await refresh()
  }

  let renameSeriesDialogOpen = $state(false)
  let renameSeriesKey = $state<string | null>(null)
  let renameSeriesText = $state('')

  function saveSeriesName() {
    if (renameSeriesKey !== null) renameSeries(renameSeriesKey, renameSeriesText.trim())
    renameSeriesDialogOpen = false
  }

  $effect(() => {
    const unlisten = [
      listen('hoshi://hidden', () => {
        view = 'books'
        invoke('gdrive_sync_pause')
      }),
      listen('sync://books-changed', scheduleReload),
      getCurrentWindow().onFocusChanged(({ payload: focused }) => {
        invoke(focused ? 'gdrive_sync_resume' : 'gdrive_sync_pause')
      })
    ]
    const online = async () => {
      network.online = true
      await configureSync()
      invoke('gdrive_sync_now')
    }
    const offline = () => {
      network.online = false
      configureSync()
    }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => {
      for (const promise of unlisten) promise.then(fn => fn())
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
    }
  })

  $effect(() => {
    invoke('anki_ping')
    const timer = setInterval(async () => {
      if (!(await invoke<boolean>('anki_reachable'))) invoke('anki_ping')
    }, 15000)
    return () => clearInterval(timer)
  })

  loadSeries()
  Promise.all([refresh(), loadShelves()]).then(() => migrateShelfOrders(books))
  configureSync().then(() => invoke('gdrive_sync_start'))
  setHachidori()
  autoUpdateDictionaries()
</script>

{#snippet sourceRow({ target, label, count }: { target: ShelfSource; label: string; count?: number })}
  <li
    class={[
      'item-hover-transition flex h-8 w-full items-center rounded-lg px-2 py-1 hover:bg-muted',
      sameSource(source, target) && 'bg-muted'
    ]}
  >
    <button class="flex w-full items-center" onclick={() => (source = target)}>
      <span class="truncate text-sm">{label}</span>
      {#if count}
        <span
          class="ml-auto min-h-4 min-w-4 shrink-0 rounded-full bg-muted px-1 text-xs leading-4 text-muted-foreground tabular-nums"
        >
          {count}
        </span>
      {/if}
    </button>
  </li>
{/snippet}

{#snippet secondarySourceRow({
  target,
  label,
  count,
  menuItems
}: {
  target: ShelfSource
  label: string
  count?: number
  menuItems?: { text: string; action: () => void; icon?: LucideIcon }[]
})}
  {#if menuItems}
    <ContextMenu>
      {#snippet trigger({ props })}
        <li
          class={[
            'item-hover-transition flex h-8 w-full items-center rounded-lg px-2 py-1 hover:bg-muted',
            sameSource(source, target) && 'bg-muted'
          ]}
          {...props}
        >
          <button class="flex w-full items-center" onclick={() => (source = target)}>
            <span class="mr-2 h-6 w-1 shrink-0 rounded-xl bg-primary"></span>
            <span class="truncate text-sm">{label}</span>
            {#if count}
              <span
                class="ml-auto min-h-4 min-w-4 shrink-0 rounded-full bg-muted px-1 text-xs leading-4 text-muted-foreground tabular-nums"
              >
                {count}
              </span>
            {/if}
          </button>
        </li>
      {/snippet}
      <ContextMenuGroup class="flex flex-col gap-px" items={menuItems}>
        {#snippet item({ text, action, icon })}
          <Button class="h-7 w-full justify-start px-2 text-sm" variant="glass" onclick={action}>
            {#if icon}
              {@const Icon = icon}
              <Icon class="mr-2 size-4" />
            {/if}
            {text}
          </Button>
        {/snippet}
      </ContextMenuGroup>
    </ContextMenu>
  {:else}
    <li
      class={[
        'item-hover-transition flex h-8 w-full items-center rounded-lg px-2 py-1 hover:bg-muted',
        sameSource(source, target) && 'bg-muted'
      ]}
    >
      <button class="flex w-full items-center" onclick={() => (source = target)}>
        <span class="mr-2 h-6 w-1 shrink-0 rounded-xl bg-primary"></span>
        <span class="truncate text-sm">{label}</span>
        {#if count}
          <span
            class="ml-auto min-h-4 min-w-4 shrink-0 rounded-full bg-muted px-1 text-xs leading-4 text-muted-foreground tabular-nums"
          >
            {count}
          </span>
        {/if}
      </button>
    </li>
  {/if}
{/snippet}

{#if current}
  <Reader
    {...current}
    onClose={() => {
      current = null
      loadShelves()
      refresh()
    }}
  />
{:else}
  <div class="flex h-full">
    <Rail
      {view}
      onImport={importBook}
      onNavigate={v => (view = v)}
      open={sourceOpen}
      onOpenChange={() => (sourceOpen = !sourceOpen)}
    />

    {#if hasSource && sourceOpen}
      <SourceList onClose={() => (sourceOpen = false)}>
        {#if view === 'books'}
          <div class="mb-2 flex px-2">
            <h2 class="font-medium">Books</h2>
          </div>
          <ul class="flex w-full flex-col gap-0.5 px-1">
            {@render sourceRow({
              target: { kind: 'home' },
              label: 'Home'
            })}
            {@render sourceRow({
              target: { kind: 'all' },
              label: 'All Books',
              count: books.length
            })}
            {#if completedCount > 0}
              {@render sourceRow({
                target: { kind: 'completed' },
                label: 'Completed',
                count: completedCount
              })}
            {/if}
            {#if bookShelves.length > 0}
              {@render sourceRow({
                target: { kind: 'unshelved' },
                label: 'Unshelved',
                count: unshelvedCount
              })}
            {/if}
            <li
              class="group flex h-8 items-center border-t pl-1 text-xs font-medium tracking-wider text-muted-foreground uppercase"
            >
              <span>Shelves</span>
              <div class="ml-auto flex">
                <ManageShelves
                  bind:this={manageShelves}
                  onRename={(name, newName) => {
                    if (sameSource(source, { kind: 'shelf', name })) source = { kind: 'shelf', name: newName }
                  }}
                />

                <Button variant="ghost" class="size-6" onclick={() => manageShelves?.openAddShelf()}>
                  <Plus class="size-4" />
                </Button>
              </div>
            </li>
            {#each visibleShelves as shelf (shelf.name)}
              {@render secondarySourceRow({
                target: { kind: 'shelf', name: shelf.name },
                label: shelf.name,
                count: shelf.count,
                menuItems: [
                  {
                    text: 'Rename',
                    action: () => manageShelves?.openRename(shelf.name),
                    icon: Pencil
                  },
                  {
                    text: 'Hide',
                    action: () => manageShelves?.setHidden(shelf.name, true),
                    icon: Eye
                  },
                  {
                    text: 'Delete',
                    action: () => manageShelves?.openRemove(shelf.name),
                    icon: Trash2
                  }
                ]
              })}
            {/each}

            {#if bookSeries.length > 0}
              <li
                class="flex items-center gap-1 px-1 py-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase"
              >
                <Library class="size-4" />
                Series
              </li>
              {#each bookSeries as group (group.key)}
                {@render secondarySourceRow({
                  target: { kind: 'series', name: group.name, key: group.key },
                  label: group.name,
                  count: group.books.length,
                  menuItems: [
                    {
                      text: 'Rename Series',
                      action: () => {
                        renameSeriesKey = group.key
                        renameSeriesText = group.name
                        renameSeriesDialogOpen = true
                      },
                      icon: Pencil
                    }
                  ]
                })}
              {/each}
            {/if}
            {#if bookAuthors.length > 0}
              <li
                class="flex items-center gap-1 px-1 py-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase"
              >
                <UserRound class="size-4" />
                Authors
              </li>
              {#each bookAuthors as author (author.name)}
                {@render secondarySourceRow({
                  target: { kind: 'author', name: author.name },
                  label: author.name,
                  count: author.count
                })}
              {/each}
            {/if}
          </ul>
        {:else}
          <ul class="w-full gap-0.5 p-2">
            {#each settingsTabs as [id, label] (id)}
              <li>
                <button class={settingsTab === id ? 'menu-active' : ''} onclick={() => (settingsTab = id)}>
                  {label}
                </button>
              </li>
            {/each}
          </ul>
        {/if}

        {#snippet footer(width)}
          {#if view === 'books'}
            <DropdownMenu {width} class="min-w-50">
              {#snippet trigger({ props })}
                <Button variant="ghost" class="h-8 w-full gap-2 px-2" {...props}>
                  <SlidersHorizontal class="size-4 shrink-0" />
                  <span class="truncate text-sm">Library Settings</span>
                  <ChevronUp class="ml-auto size-4" />
                </Button>
              {/snippet}
              <div class="mb-2 border-b pb-1">
                <div class="mb-1 px-2 text-xs text-muted-foreground">Sorting</div>
                <DropdownMenuSub class="w-40">
                  {#snippet trigger({ props })}
                    <Button {...props} class="h-7 w-full justify-start px-2 text-sm" variant="glass">
                      <SortIcon class="mr-2 size-4" />
                      {option}
                      <ChevronRight class="ml-auto size-4" />
                    </Button>
                  {/snippet}
                  <DropdownMenuRadioGroup
                    value={option}
                    onValueChange={next => sortBy(next as SortOption)}
                    items={sortFields
                      .filter(([label]) => label !== 'Custom' || canCustom)
                      .map(([label, icon]) => ({ label, icon }))}
                  >
                    {#snippet item({ icon, label }, checked)}
                      <Button class="h-7 w-full justify-start px-2 text-sm select-none" variant="glass">
                        {#if icon}
                          {@const Icon = icon}
                          <Icon class="mr-2 size-4" />
                        {/if}
                        {label}
                        {#if checked}
                          {#if label === 'Custom'}
                            <Check class="ml-auto size-4" />
                          {:else if (label === 'Title' || label === 'Author') !== reversed}
                            <ArrowUp class="ml-auto size-4" />
                          {:else}
                            <ArrowDown class="ml-auto size-4" />
                          {/if}
                        {/if}
                      </Button>
                    {/snippet}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSub>
              </div>
              <div class="mb-2 border-b pb-1">
                <div class="mb-1 px-2 text-xs text-muted-foreground">Layout</div>
                <div class="">
                  <ToggleGroup
                    items={[
                      {
                        label: 'Grid',
                        icon: LayoutGrid
                      },
                      {
                        label: 'List',
                        icon: List
                      }
                    ]}
                    bind:value={
                      () => shellConfig.bookshelfLayout,
                      value => {
                        if (value !== 'Grid' && value !== 'List') return
                        shellConfig.bookshelfLayout = value
                        saveShellConfig()
                      }
                    }
                  >
                    {#snippet item(value)}
                      <value.icon class="size-4 shrink-0" />
                      {value.label}
                    {/snippet}
                  </ToggleGroup>
                </div>
              </div>
              {#if shellConfig.bookshelfLayout === 'Grid'}
                <div class="mb-2 border-b pb-1">
                  <div class="mb-1 px-2 text-xs text-muted-foreground">Show</div>
                  <DropdownMenuCheckboxGroup
                    class="flex flex-col gap-0.5"
                    items={showFields.map(([label]) => ({ label }))}
                    value={showFields.filter(([, key]) => shellConfig[key]).map(([label]) => label)}
                    onValueChange={value => {
                      for (const [label, key] of showFields) {
                        shellConfig[key] = value.includes(label)
                      }
                      saveShellConfig()
                    }}
                  >
                    {#snippet item({ label }, checked)}
                      <Button class="h-7 w-full justify-start px-2 text-sm select-none" variant="glass">
                        {label}
                        {#if checked}
                          <Check class="ml-auto size-4" />
                        {/if}
                      </Button>
                    {/snippet}
                  </DropdownMenuCheckboxGroup>
                </div>
              {/if}
              <div>
                <div class="mb-1 px-2 text-xs text-muted-foreground">Covers</div>
                <ToggleGroup
                  items={[
                    {
                      label: 'Show'
                    },
                    {
                      label: 'Blur'
                    },
                    {
                      label: 'Hide'
                    }
                  ]}
                  bind:value={
                    () => shellConfig.bookshelfCoverMode,
                    value => {
                      if (value !== 'Show' && value !== 'Blur' && value !== 'Hide') return
                      shellConfig.bookshelfCoverMode = value
                      saveShellConfig()
                    }
                  }
                >
                  {#snippet item(value)}
                    {value.label}
                  {/snippet}
                </ToggleGroup>
              </div>
            </DropdownMenu>
          {/if}
        {/snippet}
      </SourceList>
    {/if}

    <main class="relative min-w-0 flex-1">
      {#if view === 'books'}
        <Bookshelf
          books={shelfBooks(books, source)}
          library={books}
          {source}
          onImport={importBook}
          onOpen={openBook}
          onDelete={deleteBook}
          onDeleteLocal={deleteLocalBook}
          onRename={renameBook}
          onEditAuthor={editBookAuthor}
          onEditSeries={editBookSeries}
          onReload={refresh}
          onStatistics={() => (view = 'statistics')}
        />
      {:else if view === 'search'}
        <Bookshelf
          books={shelfBooks(books, source)}
          library={books}
          {source}
          onImport={importBook}
          onOpen={openBook}
          onDelete={deleteBook}
          onDeleteLocal={deleteLocalBook}
          onRename={renameBook}
          onEditAuthor={editBookAuthor}
          onEditSeries={editBookSeries}
          onReload={refresh}
          onStatistics={() => (view = 'statistics')}
        />
      {:else if view === 'statistics'}
        <Statistics />
      {:else if view === 'settings'}
        <Settings
          tab={settingsTab}
          onReload={async () => {
            await loadShelves()
            await refresh()
            source = { kind: 'home' }
          }}
        />
      {/if}
      <div class="absolute inset-0 {view === 'dictionary' ? '' : 'invisible'}" inert={view !== 'dictionary'}>
        <DictionarySearch active={view === 'dictionary'} />
      </div>
    </main>
  </div>

  <Dialog bind:open={renameSeriesDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title()}
      <h3 class="mb-2 text-center">Rename Series</h3>
    {/snippet}
    <div>
      <input
        class="h-9 min-h-8 w-full rounded-xl border px-2"
        placeholder="Shelf name"
        bind:value={renameSeriesText}
        onkeydown={e => {
          if (e.key === 'Enter') saveSeriesName()
        }}
      />
      <div class="mt-2 flex gap-2">
        <Button variant="outline" class="h-7 w-1/2" onclick={() => (renameSeriesDialogOpen = false)}>Cancel</Button>
        <Button class="h-7 w-1/2" onclick={saveSeriesName}>Save</Button>
      </div>
    </div>
  </Dialog>
{/if}

<ChangelogDialog />
<UpdateDialog />
<AttachDialog />
