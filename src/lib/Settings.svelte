<script module lang="ts">
  export const settingsTabs = [
    ['appearance', 'Appearance'],
    ['dictionaries', 'Dictionaries'],
    ['anki', 'Anki'],
    ['audio', 'Audio'],
    ['syncing', 'Syncing'],
    ['input', 'Input'],
    ['sasayaki', 'Sasayaki'],
    ['presence', 'Discord'],
    ['backup', 'Backup'],
    ['about', 'About']
  ] as const
  export type SettingsTab = (typeof settingsTabs)[number][0]
</script>

<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { open, save } from '@tauri-apps/plugin-dialog'
  import {
    ArrowUpDown,
    ChevronDown,
    ChevronRight,
    CircleAlert,
    CirclePlus,
    CloudDownload,
    CloudUpload,
    Database,
    DiamondPlus,
    Download,
    LoaderCircle,
    Menu,
    Plus,
    RefreshCw,
    SquarePlus,
    Trash2
  } from '@lucide/svelte'
  import type { AnkiCardFormat, AnkiSettings, GoogleDriveSyncStatus, SyncFlow, SyncTransfer } from './types'
  import BookCover from './BookCover.svelte'
  import { schemeUrl } from './scheme'
  import { dictConfig, loadCollapsedDictionaries, saveDictConfig, setHachidori } from './dictConfig.svelte'
  import DictionarySettings from './DictionarySettings.svelte'
  import {
    DictionarySettingsState,
    type DictionaryCategory,
    type DictionaryInfo
  } from './dictionarySettingsState.svelte'
  import { dropdownFlip } from './dropdownFlip'
  import {
    hotkeyConfig,
    hotkeyLabel,
    keyboardHotkey,
    mouseButtonTokens,
    clickLookupTokens,
    normalizeHotkey,
    readerHotkeys,
    saveHotkeyConfig
  } from './hotkeyConfig.svelte'
  import { Sortable } from './sortable.svelte'
  import { sasayakiConfig, saveSasayakiConfig } from './sasayakiConfig.svelte'
  import { discordConfig, saveDiscordConfig } from './discordConfig.svelte'
  import { attachPrompt, configureSync, syncConfig, saveSyncConfig, syncProviders } from './syncConfig.svelte'
  import Appearance from './Appearance.svelte'
  import About from './About.svelte'
  import SasayakiSettings from './SasayakiSettings.svelte'
  import SettingSlider from './SettingSlider.svelte'
  import SettingToggle from './SettingToggle.svelte'
  import SettingRow from './SettingRow.svelte'
  import SettingsSection from './SettingsSection.svelte'
  import PageHeader from './PageHeader.svelte'
  import Switch from './components/Switch.svelte'
  import LabelInput from './components/LabelInput.svelte'
  import Button from './components/Button.svelte'
  import Dialog from './components/Dialog.svelte'
  import AlertDialog from './components/AlertDialog.svelte'
  import Progress from './components/Progress.svelte'
  import SelectInput from './components/SelectInput.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import DropdownMenu from './components/dropdownmenu/DropdownMenu.svelte'
  import { DropdownMenuItem } from './components/dropdownmenu'
  import ArcLoading from './components/ArcLoading.svelte'
  import GoogleIcon from './components/GoogleIcon.svelte'

  let {
    tab,
    onReload
  }: {
    tab: SettingsTab
    onReload: () => Promise<void>
  } = $props()

  const tabLabel = $derived(settingsTabs.find(([id]) => id === tab)![1])

  let syncAuthenticated = $state(false)
  let syncConnecting = $state(false)
  let transfersDialogOpen = $state(false)
  let clearCacheOpen = $state(false)
  let signOutOpen = $state(false)
  let downloadAllOpen = $state(false)
  let syncError = $state('')
  let dismissSyncError = $state<(() => void) | null>(null)

  function showSyncError(error: unknown) {
    syncError = String(error)
    return new Promise<void>(resolve => {
      dismissSyncError = () => {
        dismissSyncError = null
        resolve()
      }
    })
  }

  let driveStatus = $state<GoogleDriveSyncStatus>({
    lastSync: null,
    isSyncing: false,
    errorMessage: null,
    queue: [],
    progress: null,
    attachPending: false,
    missingBooks: 0
  })
  const failedBooks = $derived(driveStatus.queue.filter(item => item.error).length)
  const isChecking = $derived(driveStatus.isSyncing && driveStatus.progress === null)
  const flows = $derived.by(() => {
    const result: { label: string; flow: SyncFlow }[] = []
    if (driveStatus.progress?.upload) result.push({ label: 'Uploading', flow: driveStatus.progress.upload })
    if (driveStatus.progress?.download) result.push({ label: 'Downloading', flow: driveStatus.progress.download })
    return result
  })

  function byteAmount(done: number, total: number) {
    if (total >= 1e6) return `${(done / 1e6).toFixed(1)} of ${(total / 1e6).toFixed(1)} MB`
    return `${Math.round(done / 1e3)} of ${Math.max(1, Math.round(total / 1e3))} KB`
  }

  function byteSize(bytes: number) {
    return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`
  }

  function byteSpeed(bytes: number) {
    return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB/s` : `${Math.round(bytes / 1e3)} KB/s`
  }

  function timeLeft(seconds: number) {
    return seconds < 60 ? 'less than 1 min left' : `about ${Math.ceil(seconds / 60)} min left`
  }

  function transferText(transfer: SyncTransfer) {
    if (transfer.state === 'interrupted') return 'Connection lost'
    return byteAmount(transfer.done, transfer.total)
  }

  const queueSections = $derived.by(() => {
    const current = driveStatus.progress?.current ?? []
    const failed = driveStatus.queue.filter(item => item.error)
    const inProgress = driveStatus.queue.filter(item => !item.error && (item.transfer || current.includes(item.key)))
    const upNext = driveStatus.queue.filter(item => !item.error && !inProgress.includes(item))
    return [
      { label: 'Syncing', items: inProgress, more: 0 },
      { label: 'Waiting', items: upNext.slice(0, 5), more: Math.max(upNext.length - 5, 0) },
      { label: 'Failed', items: failed, more: 0 }
    ].filter(section => section.items.length > 0)
  })

  const lastSyncFormat = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric'
  })

  async function refreshSyncStatus() {
    syncAuthenticated = await invoke<boolean>('sync_authenticated')
  }

  refreshSyncStatus()

  $effect(() => {
    invoke<GoogleDriveSyncStatus>('gdrive_sync_state').then(status => (driveStatus = status))
    const unlisten = listen<GoogleDriveSyncStatus>('sync://status', ({ payload }) => {
      driveStatus = payload
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  async function changeEnableSync() {
    saveSyncConfig()
    await configureSync()
    invoke(syncConfig.enableSync ? 'gdrive_sync_start' : 'gdrive_sync_stop')
  }

  async function connectGoogleDrive() {
    syncConnecting = true
    try {
      await invoke('sync_connect')
      await refreshSyncStatus()
    } catch (e) {
      await showSyncError(e)
    } finally {
      syncConnecting = false
    }
  }

  async function clearSyncCache() {
    clearCacheOpen = false
    try {
      await invoke('sync_clear_cache')
    } catch (e) {
      await showSyncError(e)
    }
  }

  async function downloadAllBooks() {
    downloadAllOpen = false
    try {
      await invoke('gdrive_download_all')
    } catch (e) {
      await showSyncError(e)
    }
  }

  async function signOutSync() {
    signOutOpen = false
    try {
      await invoke('sync_disconnect')
    } catch (e) {
      await showSyncError(e)
    }
    await refreshSyncStatus()
  }

  type BindingKey = 'scanModifier' | 'entryScrollModifier' | (typeof readerHotkeys)[number]['key']
  let bindingKey = $state<BindingKey | null>(null)
  let bindingError = $state('')

  function startBinding(key: BindingKey, button: HTMLButtonElement) {
    button.focus()
    bindingKey = key
    bindingError = ''
  }

  function onBindKeydown(e: KeyboardEvent) {
    if (!bindingKey) return
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat || e.isComposing) return
    const navigation = bindingKey === 'previousEntry' || bindingKey === 'nextEntry'
    const modifier = ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)
    if (navigation && modifier) return
    if (bindingKey === 'entryScrollModifier' && !modifier && e.key !== 'Escape') {
      bindingError = 'Press a modifier key.'
      return
    }
    if (
      !navigation &&
      bindingKey !== 'scanModifier' &&
      bindingKey !== 'entryScrollModifier' &&
      (e.ctrlKey || e.altKey || e.metaKey || modifier)
    ) {
      bindingError = 'Modifier keys are not allowed for this action.'
      return
    }
    const key = e.key === 'Escape' ? '' : navigation ? keyboardHotkey(e) : normalizeHotkey(e.key)
    if (navigation && (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'f') {
      bindingError = 'Reserved for search.'
      return
    }
    if (key === 'F11') {
      bindingError = 'Reserved for fullscreen.'
      return
    }
    const conflict = [
      { key: 'scanModifier' as const, label: 'Scan Modifier' },
      { key: 'entryScrollModifier' as const, label: 'Entry Scroll Modifier' },
      ...readerHotkeys
    ].find(binding => key && binding.key !== bindingKey && hotkeyConfig[binding.key] === key)
    if (conflict) {
      bindingError = `Already used by ${conflict.label}.`
      return
    }
    hotkeyConfig[bindingKey] = key
    saveHotkeyConfig()
    bindingKey = null
    bindingError = ''
  }

  function onBindMouse(e: MouseEvent) {
    if (!bindingKey || bindingKey === 'entryScrollModifier' || e.button === 0) return
    const key = mouseButtonTokens[e.button]
    if (!key) return
    e.preventDefault()
    e.stopPropagation()
    const usedByClickLookup = key === clickLookupTokens[hotkeyConfig.clickLookup]
    if (usedByClickLookup && bindingKey !== 'scanModifier') {
      bindingError = 'Already used by Scan on Click.'
      return
    }
    const conflict = [{ key: 'scanModifier' as const, label: 'Scan Modifier' }, ...readerHotkeys].find(
      binding => binding.key !== bindingKey && hotkeyConfig[binding.key] === key
    )
    if (conflict) {
      bindingError = `Already used by ${conflict.label}.`
      return
    }
    if (usedByClickLookup) hotkeyConfig.clickLookup = 'off'
    hotkeyConfig[bindingKey] = key
    saveHotkeyConfig()
    bindingKey = null
    bindingError = ''
  }

  function onClickLookupChange() {
    if (hotkeyConfig.scanModifier === clickLookupTokens[hotkeyConfig.clickLookup]) hotkeyConfig.scanModifier = 'Shift'
    saveHotkeyConfig()
  }

  const dictionaries = new DictionarySettingsState()

  $effect(() => {
    if (tab && dictConfig.useHachidori) dictionaries.refreshHachidori()
  })

  $effect(() => {
    const unlisten = listen('hachidori://changed', () => {
      if (dictConfig.useHachidori) dictionaries.refreshHachidori()
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  async function changeUseHachidori() {
    saveDictConfig()
    await setHachidori()
    if (ankiReachable) await refreshAnkiData()
  }

  let anki = $state<AnkiSettings | null>(null)
  let ankiUrl = $state('')
  let ankiApiKey = $state('')
  let connecting = $state(false)
  let ankiReachable = $state(false)
  let ankiError = $state('')
  let backupBusy = $state<BackupFolder | null>(null)
  let backupError = $state('')
  let audioNameInput = $state('')
  let audioUrlInput = $state('')
  const localAudioName = $derived(anki?.localAudioPath?.split(/[\\/]/).pop() || 'database')
  const localAudioUrl = 'local-audio://get/?term={term}&reading={reading}'
  const localAudioAddonUrl = 'http://127.0.0.1:5050/?term={term}&reading={reading}'
  const localAudioType = $derived(
    anki?.audioSources.some(source => source.url === localAudioAddonUrl)
      ? 'anki'
      : anki?.audioSources.some(source => source.url === localAudioUrl)
        ? 'database'
        : 'none'
  )

  const maxFormats = 3

  const handlebars: { name: string; advanced?: boolean }[] = [
    { name: '{expression}' },
    { name: '{reading}' },
    { name: '{furigana}', advanced: true },
    { name: '{furigana-plain}' },
    { name: '{audio}' },
    { name: '{glossary}' },
    { name: '{glossary-brief}', advanced: true },
    { name: '{glossary-no-dictionary}', advanced: true },
    { name: '{glossary-first}' },
    { name: '{glossary-first-brief}', advanced: true },
    { name: '{glossary-first-no-dictionary}', advanced: true },
    { name: '{monolingual-definition}', advanced: true },
    { name: '{monolingual-definition-brief}', advanced: true },
    { name: '{monolingual-definition-no-dictionary}', advanced: true },
    { name: '{bilingual-definition}', advanced: true },
    { name: '{bilingual-definition-brief}', advanced: true },
    { name: '{bilingual-definition-no-dictionary}', advanced: true },
    { name: '{monolingual-definition-fallback}', advanced: true },
    { name: '{monolingual-definition-fallback-brief}', advanced: true },
    { name: '{monolingual-definition-fallback-no-dictionary}', advanced: true },
    { name: '{bilingual-definition-fallback}', advanced: true },
    { name: '{bilingual-definition-fallback-brief}', advanced: true },
    { name: '{bilingual-definition-fallback-no-dictionary}', advanced: true },
    { name: '{selected-glossary}' },
    { name: '{selected-glossary-brief}', advanced: true },
    { name: '{selected-glossary-no-dictionary}', advanced: true },
    { name: '{popup-selection-text}' },
    { name: '{sentence}' },
    { name: '{cloze-prefix}', advanced: true },
    { name: '{cloze-body}', advanced: true },
    { name: '{cloze-suffix}', advanced: true },
    { name: '{frequencies}' },
    { name: '{frequency-harmonic-rank}' },
    { name: '{pitch-accent-positions}' },
    { name: '{pitch-accent-categories}' },
    { name: '{pitch-accent-graphs}' },
    { name: '{pitch-accent-graphs-first}', advanced: true },
    { name: '{document-title}' },
    { name: '{book-cover}' },
    { name: '{sasayaki-cue}' },
    { name: '{sasayaki-cue-audio}' },
    { name: '{sasayaki-cue-prefix}', advanced: true },
    { name: '{sasayaki-cue-body}', advanced: true },
    { name: '{sasayaki-cue-suffix}', advanced: true },
    { name: '{sasayaki-audio}' }
  ]

  const fallbackOptions = [
    '{glossary-first}',
    '{monolingual-definition}',
    '{bilingual-definition}',
    '{monolingual-definition-fallback}',
    '{bilingual-definition-fallback}'
  ]

  const availableHandlebars = $derived.by(() => {
    const showAll = anki?.showAllHandlebars ?? false
    const options = handlebars.filter(h => showAll || !h.advanced).map(h => h.name)
    for (const title of dictionaries.termTitles) {
      options.push(`{single-glossary-${title}}`)
      if (showAll) {
        options.push(`{single-glossary-${title}-brief}`)
        options.push(`{single-glossary-${title}-no-dictionary}`)
      }
    }
    return options
  })

  type BackupFolder = 'Books' | 'Dictionaries'

  function backupFileName(folder: BackupFolder) {
    const date = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${folder}_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}.hoshi`
  }

  async function backupStorage(folder: BackupFolder) {
    const destination = await save({
      defaultPath: backupFileName(folder),
      filters: [{ name: 'Hoshi Backup', extensions: ['hoshi'] }]
    })
    if (!destination) return
    backupBusy = folder
    backupError = ''
    try {
      await invoke('backup_folder', { folder, destination })
    } catch (error) {
      backupError = String(error)
    } finally {
      backupBusy = null
    }
  }

  async function restoreStorage(folder: BackupFolder) {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'Hoshi Backup', extensions: ['hoshi'] }]
    })
    if (!selected) return
    backupBusy = folder
    backupError = ''
    try {
      await invoke('restore_folder', { folder, path: selected })
      if (folder === 'Books') {
        invoke('gdrive_sync_start')
        await onReload()
      } else {
        await dictionaries.refresh()
        await loadCollapsedDictionaries()
      }
    } catch (error) {
      if (folder === 'Books') {
        syncConfig.enableSync = false
        saveSyncConfig()
        await configureSync()
        invoke('gdrive_sync_start')
      }
      backupError = String(error)
    } finally {
      backupBusy = null
    }
  }

  async function loadAnki() {
    anki = await invoke<AnkiSettings>('anki_get_settings')
    ankiUrl = anki.url ?? ''
    ankiApiKey = anki.apiKey ?? ''
    if (anki.disabled) return
    ankiReachable = await invoke<boolean>('anki_reachable')
    if (!ankiReachable) ankiReachable = await invoke<boolean>('anki_ping')
    if (ankiReachable) await refreshAnkiData()
  }

  async function refreshAnkiData() {
    try {
      anki = await invoke<AnkiSettings>('anki_fetch')
      ankiReachable = true
      ankiError = ''
    } catch (err) {
      ankiReachable = false
      ankiError = String(err)
    }
  }

  async function saveAnki() {
    if (!anki) return
    anki.url = ankiUrl.trim() || null
    anki.apiKey = ankiApiKey.trim() || null
    await invoke('anki_save_settings', { config: $state.snapshot(anki) })
  }

  async function changeAnkiDisabled() {
    await saveAnki()
    ankiReachable = await invoke<boolean>('anki_ping')
    if (ankiReachable) await refreshAnkiData()
  }

  async function connectAnki() {
    if (!anki) return
    connecting = true
    ankiError = ''
    try {
      await saveAnki()
      ankiReachable = await invoke<boolean>('anki_ping')
      if (ankiReachable) await refreshAnkiData()
      else ankiError = 'Could not connect to AnkiConnect'
    } catch (err) {
      ankiError = String(err)
    } finally {
      connecting = false
    }
  }

  function noteTypeFields(format: AnkiCardFormat): string[] {
    return anki?.availableNoteTypes.find(n => n.name === format.selectedNoteType)?.fields ?? []
  }

  let selectedFormatId = $state<string | null>(null)
  const cardFormats = $derived((dictConfig.useHachidori ? anki?.hachidoriCardFormats : anki?.cardFormats) ?? [])
  const activeFormat = $derived(cardFormats.find(f => f.id === selectedFormatId) ?? cardFormats[0] ?? null)

  const duplicateBehaviorLabels = {
    prevent: 'Prevent',
    add: 'Add',
    overwrite: 'Overwrite'
  } as const

  const duplicateScopeLabels = {
    collection: 'Collection',
    deck: 'Deck',
    deckroot: 'Deck Root'
  } as const

  const formatIcons = [
    'plus-square',
    'plus-square-small',
    'plus-circle',
    'plus-circle-small',
    'plus-diamond',
    'plus-diamond-small'
  ]

  async function addCardFormat() {
    if (!anki) return
    const id = crypto.randomUUID()
    cardFormats.push({
      id,
      name: `Format ${cardFormats.length + 1}`,
      selectedDeck: anki.availableDecks.find(d => d.toLowerCase() !== 'default') ?? anki.availableDecks[0] ?? null,
      selectedNoteType: anki.availableNoteTypes[0]?.name ?? null,
      fieldMappings: {},
      tags: 'hoshi',
      icon: 'plus-square'
    })
    selectedFormatId = id
    await saveAnki()
    anki = await invoke<AnkiSettings>('anki_autofill_fields', { formatId: id })
  }

  let deleteFormatOpen = $state(false)
  let formatToDelete = $state<AnkiCardFormat>()

  function requestDeleteFormat(format: AnkiCardFormat) {
    formatToDelete = format
    deleteFormatOpen = true
  }

  function deleteCardFormat() {
    deleteFormatOpen = false
    const format = formatToDelete
    if (!anki || !format || cardFormats.length <= 1) return
    const index = cardFormats.findIndex(f => f.id === format.id)
    if (index < 0) return
    cardFormats.splice(index, 1)
    if (selectedFormatId === format.id) selectedFormatId = null
    saveAnki()
  }

  async function modelChanged(format: AnkiCardFormat) {
    format.fieldMappings = {}
    await saveAnki()
    anki = await invoke<AnkiSettings>('anki_autofill_fields', { formatId: format.id })
  }

  function setMapping(format: AnkiCardFormat, field: string, value: string) {
    const trimmed = value.trim()
    if (trimmed) format.fieldMappings[field] = value
    else delete format.fieldMappings[field]
    saveAnki()
  }

  function pickHandlebar(
    format: AnkiCardFormat,
    field: string,
    value: string,
    e: MouseEvent & { currentTarget: HTMLElement }
  ) {
    setMapping(format, field, value)
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  type FallbackKey = 'selectedGlossaryFallback' | 'popupSelectionTextFallback'

  function pickFallback(key: FallbackKey, value: string) {
    if (!anki) return
    anki[key] = value
    saveAnki()
  }

  const categoryLabels: Record<DictionaryCategory, string> = {
    none: 'None',
    monolingual: 'Monolingual',
    bilingual: 'Bilingual',
    exclude: 'Exclude'
  }
  const dictionaryCategories = (Object.keys(categoryLabels) as DictionaryCategory[]).map(value => ({
    value,
    label: categoryLabels[value]
  }))

  async function setDictionaryCategory(dict: DictionaryInfo, category: DictionaryCategory) {
    if (dict.category === category) return
    dict.category = category
    await invoke('set_dictionary_category', {
      fileName: dict.fileName,
      title: dict.title,
      category
    })
  }

  let categorizeDialogOpen = $state(false)

  function addAudioSource() {
    if (!anki) return
    const url = audioUrlInput.trim()
    const name = audioNameInput.trim()
    if (!url || !name || anki.audioSources.some(s => s.url === url)) return
    anki.audioSources.push({ name, url, isEnabled: true })
    audioNameInput = ''
    audioUrlInput = ''
    saveAnki()
  }

  function deleteAudioSource(url: string) {
    if (!anki) return
    anki.audioSources = anki.audioSources.filter(s => s.url !== url)
    saveAnki()
  }

  async function changeLocalAudioType(type: string) {
    const config = anki!
    const index = config.audioSources.findIndex(
      source => source.url === localAudioUrl || source.url === localAudioAddonUrl
    )
    const isEnabled = config.audioSources[index]?.isEnabled ?? true
    config.audioSources = config.audioSources.filter(
      source => source.url !== localAudioUrl && source.url !== localAudioAddonUrl
    )
    config.enableLocalAudio = type !== 'none'
    if (config.enableLocalAudio) {
      config.audioSources.splice(Math.max(index, 0), 0, {
        name: 'Local',
        url: type === 'anki' ? localAudioAddonUrl : localAudioUrl,
        isEnabled
      })
    }
    await saveAnki()
  }

  async function selectLocalAudio() {
    if (!anki) return
    const result = await open({
      filters: [{ name: 'Audio Database', extensions: ['db'] }]
    })
    if (!result) return
    anki.localAudioPath = result
    await changeLocalAudioType('database')
  }

  async function removeLocalAudio() {
    if (!anki) return
    anki.localAudioPath = null
    anki.enableLocalAudio = false
    anki.audioSources = anki.audioSources.filter(s => s.url !== localAudioUrl)
    await saveAnki()
  }

  const audioSort = new Sortable({ list: () => anki?.audioSources ?? [], commit: saveAnki })

  $effect(() => {
    const timer = setInterval(async () => {
      if (tab !== 'anki' || !anki || anki.disabled || ankiReachable) return
      if (await invoke<boolean>('anki_ping')) await refreshAnkiData()
    }, 15000)
    return () => clearInterval(timer)
  })

  dictionaries.refresh()
  loadAnki()
</script>

{#snippet fallbackField(label: string, key: FallbackKey)}
  {#if anki}
    <div class="relative flex w-full gap-1">
      <LabelInput class="w-full flex-1" label={`${label} Fallback`} value={anki[key]} onchange={saveAnki} />
      <DropdownMenu
        contentProps={{
          align: 'end'
        }}
      >
        {#snippet trigger({ props })}
          <Button
            {...props}
            variant="outline"
            class="absolute right-0 size-8 shrink-0 rounded-l-none data-[state=open]:bg-muted"
          >
            <ChevronDown class="size-4" />
          </Button>
        {/snippet}
        <div class="max-h-72 min-w-56 scroll-fade-y scrollbar-none overflow-y-auto">
          <DropdownMenuItem class="px-3 text-sm" onSelect={() => pickFallback(key, '')}>None</DropdownMenuItem>
          <div class="my-1 h-px bg-muted-foreground-glass"></div>
          {#each fallbackOptions as option (option)}
            <DropdownMenuItem class="py-1 font-mono text-xs" onSelect={() => pickFallback(key, option)}>
              {option}
            </DropdownMenuItem>
          {/each}
        </div>
      </DropdownMenu>
    </div>
  {/if}
{/snippet}

<svelte:window
  onkeydowncapture={onBindKeydown}
  onmousedowncapture={onBindMouse}
  oncontextmenucapture={e => bindingKey && e.preventDefault()}
/>

<div class="flex h-full flex-col bg-background">
  <PageHeader title={tabLabel} />

  <main class="min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      {#if tab === 'appearance'}
        <Appearance />
      {:else if tab === 'about'}
        <About />
      {:else if tab === 'dictionaries'}
        <DictionarySettings {dictionaries} {changeUseHachidori} />
      {:else if tab === 'audio' && anki}
        <SettingsSection title="Sources">
          <ul class="@container overflow-hidden rounded-sm border" use:audioSort.container>
            {#each anki.audioSources as source, index (source.url)}
              <li
                class={[
                  'flex h-15 items-center justify-between border-b px-4',
                  audioSort.index === index ? 'scale-95 rounded-lg border opacity-60 transition' : 'last:border-none'
                ]}
              >
                <div class="flex w-full items-center gap-2">
                  <Switch bind:checked={source.isEnabled} onchange={saveAnki} />
                  <div class="w-20 @xs:w-50 @md:w-full">
                    <p class="truncate text-sm font-medium">
                      {source.url === localAudioAddonUrl ? 'Local' : source.name}
                    </p>
                    {#if source.url !== localAudioUrl}
                      <p class="truncate text-xs text-muted-foreground">{source.url}</p>
                    {/if}
                  </div>
                </div>
                <div class="ml-auto flex items-center gap-1">
                  <Button
                    variant="ghost"
                    class="size-8 hover:text-destructive!"
                    onclick={() => deleteAudioSource(source.url)}
                    disabled={source.url === localAudioUrl || source.url === localAudioAddonUrl}
                  >
                    <Trash2 class="size-4" />
                  </Button>
                  <span
                    role="button"
                    tabindex="-1"
                    class="cursor-grab touch-none text-muted-foreground"
                    onpointerdown={e => audioSort.start(index, e)}
                  >
                    <Menu class="size-4" />
                  </span>
                </div>
              </li>
            {/each}
          </ul>

          <div class="flex items-center gap-1">
            <input class="h-8 w-1/2 rounded-lg border pl-2" bind:value={audioNameInput} placeholder="Name" />
            <input class="h-8 w-1/2 rounded-lg border pl-2" bind:value={audioUrlInput} placeholder="URL" />
            <Button
              variant="outline"
              class="size-8 shrink-0"
              onclick={addAudioSource}
              disabled={!audioNameInput.trim() || !audioUrlInput.trim()}
            >
              <Plus class="size-4" />
            </Button>
          </div>

          <div class="flex flex-col gap-2 border-t pt-3">
            <SettingRow label="Local Audio">
              <SelectInput
                class="w-40"
                options={[
                  {
                    value: 'none',
                    label: 'None'
                  },
                  {
                    value: 'anki',
                    label: 'Anki Addon'
                  },
                  {
                    value: 'database',
                    label: 'Database'
                  }
                ]}
                value={localAudioType}
                onValueChange={value => changeLocalAudioType(value)}
              />
            </SettingRow>
            {#if localAudioType === 'database'}
              <div class="flex items-center gap-2">
                <Button variant="outline" class="h-8 p-2 text-sm" onclick={selectLocalAudio}>
                  <Database class="mr-1 size-4" />
                  Select Database
                </Button>
                {#if anki.localAudioPath}
                  <Button variant="outline" class="h-8 p-2 text-sm hover:text-destructive!" onclick={removeLocalAudio}>
                    <Trash2 class="mr-1 size-4" />
                    Remove {localAudioName}
                  </Button>
                {/if}
              </div>
              {#if anki.localAudioPath}
                <p class="truncate text-xs text-muted-foreground">{anki.localAudioPath}</p>
              {/if}
            {/if}
          </div>
        </SettingsSection>

        <div class="flex flex-col gap-2 rounded-lg border p-4">
          <SettingToggle label="Auto-play on Lookup" bind:checked={anki.audioEnableAutoplay} onchange={saveAnki} />
          <SettingSlider
            label="Volume"
            bind:value={anki.audioVolume}
            formatValue={value => `${Math.round(value * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            onchange={saveAnki}
          />
        </div>
      {:else if tab === 'syncing'}
        <SettingsSection title="Syncing">
          <SettingToggle label="Enable" bind:checked={syncConfig.enableSync} onchange={changeEnableSync} />
          <SettingRow label="Provider">
            <SelectInput
              class="w-42"
              options={syncProviders.map(provider => ({
                label: provider.label,
                value: provider.id,
                icon: GoogleIcon
              }))}
              bind:value={syncConfig.syncProvider}
              onValueChange={saveSyncConfig}
            />
          </SettingRow>
          <p class="text-xs text-muted-foreground">Sync your library between Hoshi Reader devices.</p>
        </SettingsSection>

        {#if syncConfig.enableSync}
          <div class="rounded-lg border p-4">
            <div class="mb-4 flex items-center justify-between">
              <h2 class="text-base font-medium">Status</h2>
              <span class="text-sm text-muted-foreground">
                {syncAuthenticated ? (driveStatus.attachPending ? 'Choice needed' : 'Connected') : 'Not connected'}
              </span>
            </div>
            <div class="flex flex-col gap-2">
              {#if syncAuthenticated}
                <div class="flex items-center gap-2">
                  <Button variant="destructive" class="h-8 px-3" onclick={() => (clearCacheOpen = true)}>
                    Clear Cache
                  </Button>
                  <Button variant="destructive" class="h-8 px-3" onclick={() => (signOutOpen = true)}>Sign Out</Button>
                </div>
              {:else}
                <div class="flex items-center gap-2">
                  <Button
                    variant="outline"
                    class="h-8 gap-2 px-2 text-sm"
                    onclick={connectGoogleDrive}
                    disabled={syncConnecting}
                  >
                    {#if syncConnecting}
                      <ArcLoading class="size-4" />
                    {/if}
                    Connect Google Drive
                    <GoogleIcon variant="drive" />
                  </Button>
                </div>
              {/if}
            </div>
          </div>

          {#if syncAuthenticated}
            <div class="flex flex-col gap-4 rounded-lg border p-4">
              {#if driveStatus.lastSync !== null}
                <div class="flex flex-wrap items-center justify-between gap-x-2">
                  <h2 class="text-base font-medium">Last Sync</h2>
                  <span class="text-sm text-muted-foreground tabular-nums">
                    {lastSyncFormat.format(new Date(driveStatus.lastSync))}
                  </span>
                </div>
              {/if}
              {#if driveStatus.progress || driveStatus.queue.length > 0}
                <button
                  class="item-hover-transition -mx-2 -my-1.5 flex flex-col gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted-foreground-glass"
                  aria-haspopup="dialog"
                  onclick={() => (transfersDialogOpen = true)}
                >
                  <span class="flex items-center justify-between text-sm">
                    Queue
                    <span class="flex items-center gap-1 text-muted-foreground tabular-nums">
                      {#if driveStatus.progress}
                        {driveStatus.progress.done} / {driveStatus.progress.total}
                      {:else if failedBooks > 0}
                        <span class="text-destructive">{failedBooks} failed</span>
                      {:else}
                        {driveStatus.queue.length}
                      {/if}
                      <ChevronRight class="size-4" />
                    </span>
                  </span>
                  {#if driveStatus.progress && flows.length === 0}
                    <Progress
                      aria-label="Sync progress"
                      class="bg-muted!"
                      value={(driveStatus.progress.done / Math.max(1, driveStatus.progress.total)) * 100}
                    />
                  {/if}
                  {#each flows as { label, flow } (label)}
                    <div class="flex flex-col gap-1.5 text-xs text-muted-foreground tabular-nums">
                      <div class="flex items-center justify-between gap-2">
                        <span class="flex items-center gap-1 font-medium text-foreground">
                          {#if label === 'Uploading'}
                            <CloudUpload class="size-4" />
                          {:else}
                            <CloudDownload class="size-4" />
                          {/if}
                          {label}
                        </span>
                        {byteSpeed(flow.speed)}
                      </div>
                      <Progress
                        aria-label={label}
                        class="bg-muted!"
                        value={(flow.done / Math.max(1, flow.total)) * 100}
                      />
                      <div class="flex flex-wrap justify-between gap-x-2">
                        <span>{byteAmount(flow.done, flow.total)}</span>
                        {#if flow.remaining !== null}
                          <span>{timeLeft(flow.remaining)}</span>
                        {/if}
                      </div>
                    </div>
                  {/each}
                </button>
              {/if}
              {#if driveStatus.errorMessage}
                <p class="text-xs wrap-anywhere whitespace-pre-line text-destructive select-text">
                  {driveStatus.errorMessage}
                </p>
              {/if}
              <div class="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  class="h-8 gap-2 px-3 text-sm"
                  disabled={driveStatus.isSyncing}
                  onclick={() => {
                    attachPrompt.dismissed = false
                    invoke('gdrive_sync_now')
                  }}
                >
                  {#if isChecking}
                    <ArcLoading class="size-4" />
                  {:else}
                    <RefreshCw class="size-4" />
                  {/if}
                  Sync Now
                </Button>
                <Button
                  variant="outline"
                  class="h-8 gap-2 px-3 text-sm"
                  disabled={driveStatus.missingBooks === 0}
                  onclick={() => (downloadAllOpen = true)}
                >
                  <Download class="size-4" />
                  Download All Books
                </Button>
              </div>
            </div>
          {/if}
        {/if}
      {:else if tab === 'sasayaki'}
        <SettingsSection title="Sasayaki (Audiobooks)">
          <SettingToggle label="Enable" bind:checked={sasayakiConfig.enableSasayaki} onchange={saveSasayakiConfig} />
        </SettingsSection>
        {#if sasayakiConfig.enableSasayaki}
          <SasayakiSettings />
        {/if}
      {:else if tab === 'presence'}
        <SettingsSection title="Rich Presence">
          <SettingToggle label="Enable" bind:checked={discordConfig.richPresence} onchange={saveDiscordConfig} />
        </SettingsSection>

        {#if discordConfig.richPresence}
          <SettingsSection title="Display">
            <SettingToggle
              label="Show Book Title"
              bind:checked={discordConfig.showTitle}
              onchange={saveDiscordConfig}
            />
          </SettingsSection>

          <SettingsSection title="Statistics">
            <SettingToggle
              label="Show Characters Read"
              bind:checked={discordConfig.showCharacters}
              onchange={saveDiscordConfig}
            />
            <SettingToggle
              label="Show Reading Speed"
              bind:checked={discordConfig.showReadingSpeed}
              onchange={saveDiscordConfig}
            />
          </SettingsSection>

          <SettingsSection title="Sasayaki">
            <SettingToggle
              label="Show Playback Progress"
              bind:checked={discordConfig.showPlaybackProgress}
              onchange={saveDiscordConfig}
            />
          </SettingsSection>
        {/if}
      {:else if tab === 'backup'}
        {#each ['Books', 'Dictionaries'] as const as folder (folder)}
          <SettingsSection title={folder}>
            <div class="flex gap-2">
              <Button
                variant="outline"
                class="h-8 w-1/2 px-2 text-sm"
                onclick={() => backupStorage(folder)}
                disabled={backupBusy !== null}
              >
                Backup
              </Button>
              <Button
                variant="outline"
                class="h-8 w-1/2 px-2 text-sm"
                onclick={() => restoreStorage(folder)}
                disabled={backupBusy !== null}
              >
                Restore
              </Button>
            </div>
            {#if folder === 'Dictionaries'}
              <p class="text-xs text-muted-foreground">Restoring will overwrite the current collection.</p>
            {/if}
          </SettingsSection>
        {/each}

        {#if backupError}
          <div class="alert alert-error">
            <CircleAlert class="size-4" />
            <pre class="font-sans text-sm whitespace-pre-wrap select-text">{backupError}</pre>
          </div>
        {/if}
      {:else if tab === 'input'}
        <SettingsSection title="Scanning">
          <SettingRow label="Scan Modifier">
            <button
              class={[
                'flex h-8 w-22 items-center justify-center rounded-lg bg-muted px-2 text-sm',
                bindingKey === 'scanModifier' ? 'ring ring-primary' : ''
              ]}
              onclick={e => startBinding('scanModifier', e.currentTarget)}
              onblur={() => (bindingKey = null)}
            >
              {bindingKey === 'scanModifier' ? '…' : hotkeyLabel(hotkeyConfig.scanModifier)}
            </button>
          </SettingRow>
          <p class="text-xs text-muted-foreground">Unbind using Esc to scan on hover.</p>
          {#if hotkeyConfig.scanModifier === ''}
            <SettingSlider
              label="Scan Delay"
              bind:value={hotkeyConfig.scanDelay}
              formatValue={value => `${value} ms`}
              min={0}
              max={500}
              step={10}
              onchange={saveHotkeyConfig}
            />
          {/if}
          <SettingRow label="Scan on Click">
            <SelectInput
              class="w-38"
              options={[
                { label: 'Off', value: 'off' },
                { label: 'Left Click', value: 'left' },
                { label: 'Right Click', value: 'right' },
                { label: 'Middle Click', value: 'middle' },
                { label: 'Back Button', value: 'back' },
                { label: 'Forward Button', value: 'forward' }
              ]}
              bind:value={hotkeyConfig.clickLookup}
              onValueChange={onClickLookupChange}
            />
          </SettingRow>
          <SettingToggle
            label="Hide Popup on Cursor Exit"
            bind:checked={hotkeyConfig.hidePopupOnCursorExit}
            onchange={saveHotkeyConfig}
          />
          {#if hotkeyConfig.hidePopupOnCursorExit}
            <SettingSlider
              label="Hide Delay"
              bind:value={hotkeyConfig.hidePopupOnCursorExitDelay}
              formatValue={value => `${value} ms`}
              min={0}
              max={1000}
              step={50}
              onchange={saveHotkeyConfig}
            />
          {/if}
        </SettingsSection>
        {#each ['Sasayaki', 'Reader', 'Popup'] as section}
          <SettingsSection title={section}>
            {#if section === 'Reader'}
              <SettingToggle
                label="Disable Mouse Wheel"
                bind:checked={hotkeyConfig.disableReaderWheel}
                onchange={saveHotkeyConfig}
              />
            {/if}
            {#each readerHotkeys.filter(binding => binding.section === section) as binding (binding.key)}
              <SettingRow label={binding.label}>
                <button
                  class={[
                    'flex h-8 w-24 items-center justify-center rounded-lg bg-muted px-2 text-sm',
                    bindingKey === binding.key ? 'ring ring-primary' : ''
                  ]}
                  onclick={e => startBinding(binding.key, e.currentTarget)}
                  onblur={() => (bindingKey = null)}
                >
                  {bindingKey === binding.key ? '…' : hotkeyLabel(hotkeyConfig[binding.key])}
                </button>
              </SettingRow>
              {#if binding.key === 'nextEntry'}
                <SettingRow label="Entry Scroll Modifier">
                  <button
                    class={[
                      'flex h-8 w-24 items-center justify-center rounded-lg bg-muted px-2 text-sm',
                      bindingKey === 'entryScrollModifier' ? 'ring ring-primary' : ''
                    ]}
                    onclick={e => startBinding('entryScrollModifier', e.currentTarget)}
                    onblur={() => (bindingKey = null)}
                  >
                    {bindingKey === 'entryScrollModifier' ? '…' : hotkeyLabel(hotkeyConfig.entryScrollModifier)}
                  </button>
                </SettingRow>
              {/if}
            {/each}
            {#if section === 'Reader'}
              <SettingSlider
                label="Page Turn Zones"
                bind:value={hotkeyConfig.pageClickZone}
                formatValue={value => (value ? `${value}%` : 'Off')}
                min={0}
                max={50}
                step={5}
                onchange={saveHotkeyConfig}
              />
              <SettingToggle
                label="Reverse Direction in Vertical"
                bind:checked={hotkeyConfig.reversePageVertical}
                onchange={saveHotkeyConfig}
              />
            {/if}
          </SettingsSection>
        {/each}
        {#if bindingError}
          <p class="text-error text-sm select-text">{bindingError}</p>
        {/if}
      {:else if anki}
        <SettingsSection title="Anki">
          <SettingRow label="Enable">
            <Switch
              checked={!anki.disabled}
              onCheckedChange={checked => {
                anki!.disabled = !checked
                changeAnkiDisabled()
              }}
            />
          </SettingRow>
        </SettingsSection>

        {#if !anki.disabled}
          <div class="rounded-lg border p-4">
            <div class="mb-4 flex items-center justify-between">
              <h2 class="text-base font-medium">AnkiConnect</h2>
              <span class="text-xs text-muted-foreground">
                {ankiReachable ? 'Connected' : 'Not connected'}
              </span>
            </div>
            <div class="flex flex-col gap-2">
              <div class="grid gap-2">
                <label class="text-sm font-medium" for="anki-address">Server URL</label>
                <div class="flex h-8 items-center rounded-lg border pl-2">
                  <input
                    id="anki-address"
                    type="text"
                    class="w-full text-sm"
                    bind:value={ankiUrl}
                    onchange={saveAnki}
                  />
                  <button
                    class="h-8 shrink-0 rounded-r-lg bg-primary px-2 text-sm text-primary-foreground"
                    onclick={connectAnki}
                    disabled={connecting}
                  >
                    Connect
                  </button>
                </div>
              </div>

              <div class="grid gap-2">
                <label class="text-sm font-medium" for="anki-key">API Key (optional)</label>
                <input
                  id="anki-key"
                  type="password"
                  class="h-8 w-full rounded-lg border pl-2 text-sm"
                  bind:value={ankiApiKey}
                  onchange={saveAnki}
                />
              </div>

              {#if ankiReachable}
                <SettingToggle label="Force Sync on Adding Card" bind:checked={anki.forceSync} onchange={saveAnki} />
              {/if}

              {#if ankiError}
                <p class="text-sm text-destructive select-text">{ankiError}</p>
              {/if}
            </div>
          </div>

          {#if ankiReachable && anki.availableDecks.length}
            <div class="rounded-lg border p-4">
              <div class="mb-2 flex items-center justify-between">
                <h2 class="text-base font-medium">Formats</h2>
                <Button class="h-8 px-2 text-sm" onclick={addCardFormat} disabled={cardFormats.length >= maxFormats}>
                  <Plus class="mr-1 size-4" />
                  Add Format
                </Button>
              </div>
              <div class="flex flex-col gap-2">
                <div class="flex gap-2">
                  {#each cardFormats as format (format.id)}
                    {@const active = activeFormat?.id === format.id}
                    <button
                      class={['relative w-24 p-2', active ? 'text-primary' : '']}
                      onclick={() => (selectedFormatId = format.id)}
                    >
                      {format.name || 'Format'}
                      {#if active}
                        <div class="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"></div>
                      {/if}
                    </button>
                  {/each}
                </div>

                {#if activeFormat}
                  {@const format = activeFormat}
                  <div class="flex items-center gap-1">
                    <input
                      type="text"
                      class="h-8 flex-1 rounded-lg border pl-2 text-sm"
                      bind:value={format.name}
                      onchange={saveAnki}
                      placeholder="Name"
                    />
                    <Button
                      variant="outline"
                      class="size-8 hover:text-destructive!"
                      aria-label="Delete card format"
                      onclick={() => requestDeleteFormat(format)}
                      disabled={cardFormats.length <= 1}
                    >
                      <Trash2 class="size-4" />
                    </Button>
                  </div>

                  <div class="grid grid-cols-2 gap-2">
                    <SelectInput
                      label="Deck"
                      class="h-8"
                      options={anki.availableDecks.map(deck => ({
                        label: deck,
                        value: deck
                      }))}
                      value={format.selectedDeck ?? ''}
                      onValueChange={value => {
                        format.selectedDeck = value
                        saveAnki()
                      }}
                    />
                    <SelectInput
                      label="Model"
                      class="h-8"
                      options={anki.availableNoteTypes.map(noteType => ({
                        label: noteType.name,
                        value: noteType.name
                      }))}
                      value={format.selectedNoteType ?? ''}
                      onValueChange={value => {
                        format.selectedNoteType = value
                        modelChanged(format)
                      }}
                    />
                  </div>

                  <SettingRow label="Icon">
                    <ToggleInput
                      equalWidth
                      sliderColor="primary"
                      options={[
                        { value: 'plus-square', icon: SquarePlus },
                        { value: 'plus-square-small', icon: SquarePlus, iconSize: 'sm' },
                        { value: 'plus-circle', icon: CirclePlus },
                        { value: 'plus-circle-small', icon: CirclePlus, iconSize: 'sm' },
                        { value: 'plus-diamond', icon: DiamondPlus },
                        { value: 'plus-diamond-small', icon: DiamondPlus, iconSize: 'sm' }
                      ]}
                      bind:value={format.icon}
                      onValueChange={() => saveAnki()}
                    />
                  </SettingRow>

                  <div class="grid gap-2.5">
                    <h4 class="text-sm font-medium">Fields</h4>
                    {#each noteTypeFields(format) as field (format.selectedNoteType + field)}
                      <div class="relative flex w-full gap-1">
                        <LabelInput
                          class="w-full flex-1"
                          label={field}
                          value={format.fieldMappings[field] ?? ''}
                          onchange={e => setMapping(format, field, e.currentTarget.value)}
                        />
                        <DropdownMenu
                          contentProps={{
                            align: 'end'
                          }}
                        >
                          {#snippet trigger({ props })}
                            <Button
                              {...props}
                              variant="outline"
                              class="absolute right-0 size-8 shrink-0 rounded-l-none data-[state=open]:bg-muted"
                            >
                              <ChevronDown class="size-4" />
                            </Button>
                          {/snippet}
                          <div class="max-h-72 min-w-56 scroll-fade-y scrollbar-none overflow-y-auto">
                            <DropdownMenuItem onSelect={() => setMapping(format, field, '')} class="px-3">
                              -
                            </DropdownMenuItem>
                            <div class="my-1 h-px bg-muted-foreground-glass"></div>
                            {#each availableHandlebars as handlebar (handlebar)}
                              <DropdownMenuItem
                                class="py-1 font-mono text-xs"
                                onSelect={() => setMapping(format, field, handlebar)}
                              >
                                {handlebar}
                              </DropdownMenuItem>
                            {/each}
                          </div>
                        </DropdownMenu>
                      </div>
                    {/each}
                    <LabelInput class="w-full flex-1" label="Tags" bind:value={format.tags} onchange={saveAnki} />
                  </div>
                {/if}
              </div>
            </div>

            <SettingsSection title="Duplicates">
              <SettingRow label="Duplicate Scope">
                <SelectInput
                  class="w-36"
                  bind:value={anki.duplicateScope}
                  onValueChange={saveAnki}
                  options={Object.entries(duplicateScopeLabels).map(([value, label]) => ({
                    label,
                    value
                  }))}
                />
              </SettingRow>
              <SettingToggle label="Check All Models" bind:checked={anki.checkAllModels} onchange={saveAnki} />
              <SettingRow label="Duplicate Behavior">
                <SelectInput
                  class="w-36"
                  bind:value={anki.duplicateBehavior}
                  onValueChange={saveAnki}
                  options={Object.entries(duplicateBehaviorLabels).map(([value, label]) => ({
                    label,
                    value
                  }))}
                />
              </SettingRow>
              <SettingToggle
                label="Disable Show Notes Button"
                bind:checked={anki.disableShowNotes}
                onchange={saveAnki}
              />
            </SettingsSection>

            <SettingsSection title="Advanced">
              <SettingToggle label="Compact Glossaries" bind:checked={anki.compactGlossaries} onchange={saveAnki} />
              <SettingToggle label="Show All Handlebars" bind:checked={anki.showAllHandlebars} onchange={saveAnki} />
              {@render fallbackField('{selected-glossary}', 'selectedGlossaryFallback')}
              {@render fallbackField('{popup-selection-text}', 'popupSelectionTextFallback')}
              <Button
                variant="outline"
                class="h-8 text-sm text-muted-foreground"
                onclick={() => (categorizeDialogOpen = true)}
              >
                Categorize Dictionaries
                <ChevronRight class="ml-1 size-4" />
              </Button>
            </SettingsSection>
          {/if}
        {/if}
      {/if}
    </div>
  </main>

  <Dialog bind:open={transfersDialogOpen} class="flex max-h-[calc(100dvh-2rem)] max-w-md! flex-col p-4">
    {#snippet title({ props })}
      <h3 {...props} class="mb-3 px-6 text-center text-base font-semibold">Sync Queue</h3>
    {/snippet}
    <div class="flex max-h-[65vh] min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain">
      {#each queueSections as section (section.label)}
        <section>
          <h4 class="mb-1.5 px-1 text-xs font-medium text-muted-foreground">{section.label}</h4>
          <ul class="divide-y rounded-xl border">
            {#each section.items as item (item.key)}
              {@const direction =
                item.transfer?.state === 'interrupted' ? item.direction : (item.transfer?.direction ?? item.direction)}
              <li class="flex items-center gap-3 px-3 py-2">
                <div class="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-sm">
                  <BookCover
                    title={item.title}
                    src={item.cover && item.bookId ? schemeUrl('cover', item.bookId) + '?w=128' : null}
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 text-sm font-medium">
                    {#if direction === 'upload'}
                      <CloudUpload class="size-4 shrink-0 text-muted-foreground" aria-label="Upload" />
                    {:else if direction === 'download'}
                      <CloudDownload class="size-4 shrink-0 text-muted-foreground" aria-label="Download" />
                    {:else if direction === 'both'}
                      <ArrowUpDown class="size-3.5 shrink-0 text-muted-foreground" aria-label="Upload and download" />
                    {/if}
                    <span class="truncate" title={item.title}>{item.title}</span>
                  </div>
                  {#if !item.transfer && !item.error && item.size !== null}
                    <div class="text-xs text-muted-foreground tabular-nums">{byteSize(item.size)}</div>
                  {/if}
                  {#if item.transfer}
                    {@const percent = (item.transfer.done / Math.max(item.transfer.total, 1)) * 100}
                    <Progress
                      aria-label={item.title}
                      class="my-1.5 bg-muted! {item.transfer.state === 'interrupted'
                        ? '[&>div]:bg-muted-foreground'
                        : ''}"
                      value={percent}
                    />
                    <div class="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground tabular-nums">
                      <span>{transferText(item.transfer)}</span>
                      <span>{Math.floor(percent)}%</span>
                    </div>
                  {/if}
                  {#if item.error}
                    <div class="text-xs wrap-anywhere whitespace-pre-line text-destructive select-text">
                      {item.error}
                    </div>
                  {/if}
                </div>
                {#if !item.transfer && driveStatus.progress?.current.includes(item.key)}
                  <LoaderCircle class="size-4 shrink-0 text-muted-foreground motion-safe:animate-spin" />
                {/if}
              </li>
            {/each}
            {#if section.more > 0}
              <li class="py-2 text-center text-xs text-muted-foreground">{section.more} more</li>
            {/if}
          </ul>
        </section>
      {:else}
        <div class="flex h-12 items-center justify-center gap-2 rounded-xl border text-sm text-muted-foreground">
          {#if isChecking}
            <LoaderCircle class="size-4 motion-safe:animate-spin" />
            Checking for Changes
          {:else}
            All Books Synced
          {/if}
        </div>
      {/each}
    </div>
  </Dialog>

  <Dialog bind:open={categorizeDialogOpen} class="flex max-h-[calc(100dvh-2rem)] max-w-md! flex-col p-4">
    {#snippet title({ props })}
      <h3 {...props} class="mb-3 px-6 text-center text-base font-semibold">Categorize Dictionaries</h3>
    {/snippet}
    <ul class="@container max-h-[60vh] min-h-0 divide-y overflow-y-auto overscroll-contain rounded-xl border">
      {#each dictionaries.shown.term as dict (dict.fileName)}
        <li class="flex flex-col gap-2 px-3 py-2.5 @[20rem]:flex-row @[20rem]:items-center">
          <span class="min-w-0 flex-1 text-sm wrap-anywhere">{dict.title}</span>
          <SelectInput
            aria-label={`Category for ${dict.title}`}
            class="shrink-0 @[20rem]:w-36"
            options={dictionaryCategories}
            value={dict.category}
            onValueChange={category => setDictionaryCategory(dict, category)}
          />
        </li>
      {:else}
        <li class="py-4 text-center text-sm text-muted-foreground">No Dictionaries</li>
      {/each}
    </ul>
  </Dialog>

  <AlertDialog
    bind:open={clearCacheOpen}
    title="Clear Cache?"
    description="This will clear cached folder IDs and book covers."
    confirmLabel="Clear"
    onConfirm={clearSyncCache}
  />

  <AlertDialog
    bind:open={signOutOpen}
    title="Sign Out?"
    description="Signing out will clear authorization tokens, cached folder IDs and book covers."
    confirmLabel="Sign Out"
    onConfirm={signOutSync}
  />

  <AlertDialog
    bind:open={deleteFormatOpen}
    title="Delete Card Format"
    confirmLabel="Delete"
    onConfirm={deleteCardFormat}
  >
    {#snippet description()}
      <p class="mt-1 max-h-[40vh] overflow-y-auto text-xs wrap-anywhere text-muted-foreground">
        {#if formatToDelete?.name}
          Delete “<span class="font-semibold text-foreground">{formatToDelete.name}</span>”?
        {:else}
          Delete this card format?
        {/if}
      </p>
    {/snippet}
  </AlertDialog>

  <Dialog bind:open={downloadAllOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
    {#snippet title({ props })}
      <h3 {...props} class="text-center text-base font-semibold">Download All Books?</h3>
    {/snippet}
    <p class="mt-2 text-center text-sm text-muted-foreground">
      This will download {driveStatus.missingBooks}
      {driveStatus.missingBooks === 1 ? 'book' : 'books'} from Google Drive.
    </p>
    <div class="mt-4 flex gap-2">
      <Button variant="outline" class="h-8 flex-1" onclick={() => (downloadAllOpen = false)}>Cancel</Button>
      <Button class="h-8 flex-1" disabled={!driveStatus.missingBooks} onclick={downloadAllBooks}>Download</Button>
    </div>
  </Dialog>

  <Dialog
    bind:open={() => dismissSyncError !== null, open => !open && dismissSyncError?.()}
    class="flex max-h-[calc(100dvh-2rem)] max-w-85! flex-col p-4"
    showCloseButton={false}
  >
    {#snippet title({ props })}
      <h3 {...props} class="text-center text-base font-semibold">Sync Error</h3>
    {/snippet}
    <p
      class="mt-2 min-h-0 overflow-y-auto overscroll-contain text-sm wrap-anywhere whitespace-pre-line text-muted-foreground select-text"
    >
      {syncError}
    </p>
    <Button class="mt-4 h-8 shrink-0" onclick={() => dismissSyncError?.()}>OK</Button>
  </Dialog>
</div>
