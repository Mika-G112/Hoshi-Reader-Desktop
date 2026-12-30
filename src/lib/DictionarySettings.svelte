<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { open } from '@tauri-apps/plugin-dialog'
  import { ALargeSmall, BookA, ChevronDown, Check, CircleAlert, Menu, Plus, Trash2, Wrench } from '@lucide/svelte'
  import type { DictionaryInfo, DictionarySettingsState, DictionaryType } from './dictionarySettingsState.svelte'
  import {
    dictConfig,
    dictionaryUpdate,
    dictionaryUpdateIntervals,
    frequencySortDictionary,
    loadCollapsedDictionaries,
    saveCollapsedDictionaries,
    saveDictConfig,
    setHachidori,
    updateDictionaries,
    type CollapseMode
  } from './dictConfig.svelte'
  import { dropdownFlip } from './dropdownFlip'
  import { Sortable } from './sortable.svelte'
  import { defaultFonts } from './readerConfig.svelte'
  import SettingToggle from './SettingToggle.svelte'
  import SettingRow from './SettingRow.svelte'
  import SettingsSection from './SettingsSection.svelte'
  import Button from './components/Button.svelte'
  import Switch from './components/Switch.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import SelectInput from './components/SelectInput.svelte'
  import NumberInput from './components/NumberInput.svelte'
  import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from './components/dropdownmenu'
  import Dialog from './components/Dialog.svelte'
  import AlertDialog from './components/AlertDialog.svelte'
  import ArcLoading from './components/ArcLoading.svelte'

  let {
    dictionaries,
    changeUseHachidori
  }: {
    dictionaries: DictionarySettingsState
    changeUseHachidori: () => Promise<void>
  } = $props()

  type ImportSummary = {
    imported: string[]
    failed: string[]
  }

  let cssEditor = $state<HTMLTextAreaElement>()
  let updateDialogOpen = $state(false)
  let collapsedDialogOpen = $state(false)
  let fontDialogOpen = $state(false)
  let deleteDialogOpen = $state(false)
  let deleteTarget = $state<{ kind: DictionaryType; fileName: string; title: string }>()
  const frequencyTitles = $derived(dictionaries.shown.frequency.filter(dict => dict.isEnabled).map(dict => dict.title))
  const usesFrequencyDictionary = $derived(
    dictConfig.frequencySortOrder === 'Ascending' || dictConfig.frequencySortOrder === 'Descending'
  )

  $effect(() => {
    invoke<{ name: string }[]>('list_fonts').then(fonts => {
      dictionaries.cssFonts = [...defaultFonts, ...fonts.map(font => font.name)]
      dictionaries.hasStrokeOrderFont = fonts.some(font => font.name === 'KanjiStrokeOrders_v4.005')
    })
  })

  async function downloadStrokeOrderFont() {
    fontDialogOpen = false
    dictionaries.downloadingStrokeOrderFont = true
    dictionaries.error = ''
    try {
      await invoke('download_stroke_order_font')
      dictionaries.hasStrokeOrderFont = true
      dictionaries.cssFonts = [...dictionaries.cssFonts, 'KanjiStrokeOrders_v4.005']
    } catch {
      dictionaries.error = 'Failed to download the stroke order font'
    } finally {
      dictionaries.downloadingStrokeOrderFont = false
    }
  }

  function insertCSS(text: string) {
    const editor = cssEditor!
    editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end')
    dictConfig.customCSS = editor.value
    saveDictConfig()
    editor.focus()
  }

  async function connectHachidori() {
    await setHachidori()
    await dictionaries.refreshHachidori()
  }

  function setFrequencySortDictionary(title: string) {
    if (dictConfig.useHachidori) dictConfig.hachidoriFrequencySortDictionary = title
    else dictConfig.frequencySortDictionary = title
  }

  function changeFrequencySortOrder() {
    if (usesFrequencyDictionary && !frequencyTitles.includes(frequencySortDictionary())) {
      setFrequencySortDictionary(frequencyTitles[0] ?? '')
    }
    saveDictConfig()
  }

  const labels: Record<DictionaryType, string> = {
    term: 'Term',
    frequency: 'Frequency',
    pitch: 'Pitch',
    kanji: 'Kanji'
  }

  const visible = $derived(dictionaries.shown[dictionaries.selected])

  const updatableTitles = $derived.by(() => {
    const titles: string[] = []
    for (const kind of Object.keys(labels) as DictionaryType[]) {
      for (const dict of dictionaries.local[kind]) {
        if (dict.isUpdatable && !titles.includes(dict.title)) titles.push(dict.title)
      }
    }
    return titles
  })

  const lastUpdate = $derived(
    dictConfig.lastDictionaryUpdate === null ? 'Never' : new Date(dictConfig.lastDictionaryUpdate).toLocaleString()
  )

  async function runUpdate() {
    updateDialogOpen = false
    dictionaries.error = ''
    try {
      const summary = await updateDictionaries()
      if (summary?.failed.length) dictionaries.error = summary.failed.join('\n')
    } catch (err) {
      dictionaries.error = String(err)
    }
    await dictionaries.refresh()
  }

  const collapseModes: CollapseMode[] = ['Expand All', 'Collapse All', 'Custom']

  function toggleCollapsedDictionary(title: string) {
    const list = dictConfig.collapsedDictionaries
    const at = list.indexOf(title)
    if (at >= 0) list.splice(at, 1)
    else list.push(title)
    saveDictConfig()
    saveCollapsedDictionaries()
  }

  async function importZip() {
    const paths = await open({
      multiple: true,
      filters: [{ name: 'Yomitan Dictionary', extensions: ['zip'] }]
    })
    if (!paths) return
    dictionaries.importing = true
    dictionaries.error = ''
    try {
      const summary = await invoke<ImportSummary>('import_dictionaries', { paths })
      await dictionaries.refresh()
      if (summary.failed.length) dictionaries.error = summary.failed.join('\n')
    } catch (err) {
      dictionaries.error = String(err)
    } finally {
      dictionaries.importing = false
    }
  }

  async function setEnabled(dict: DictionaryInfo, enabled: boolean) {
    dict.isEnabled = enabled
    await invoke('set_dictionary_enabled', {
      kind: dictionaries.selected,
      fileName: dict.fileName,
      enabled
    })
    await dictionaries.refresh()
  }

  function requestDelete(dict: DictionaryInfo) {
    deleteTarget = { kind: dictionaries.selected, fileName: dict.fileName, title: dict.title }
    deleteDialogOpen = true
  }

  async function deleteDictionary() {
    if (!deleteTarget || !deleteDialogOpen) return
    const { kind, fileName } = deleteTarget
    deleteDialogOpen = false
    await invoke('delete_dictionary', { kind, fileName })
    await loadCollapsedDictionaries()
    await dictionaries.refresh()
  }

  async function commitDictOrder() {
    await invoke('reorder_dictionaries', {
      kind: dictionaries.selected,
      fileNames: dictionaries.local[dictionaries.selected].map(d => d.fileName)
    })
    await dictionaries.refresh()
  }

  const dictSort = new Sortable({ list: () => dictionaries.local[dictionaries.selected], commit: commitDictOrder })
</script>

{#snippet cssMenu(Icon: typeof BookA, label: string, items: string[], snippet: (item: string) => string)}
  <DropdownMenu
    contentProps={{
      align: 'start',
      sideOffset: 6
    }}
  >
    {#snippet trigger({ props })}
      <Button {...props} variant="ghost" class="h-8 gap-1 px-2 data-[state=open]:bg-muted">
        <div class="flex items-center gap-1 text-sm">
          <Icon class="size-4" />
          {label}
          <ChevronDown class=" size-4" />
        </div>
      </Button>
    {/snippet}
    <DropdownMenuGroup {items} class="max-h-72 w-56 overflow-y-auto">
      {#snippet item(item)}
        <DropdownMenuItem onSelect={() => insertCSS(snippet(item))}>{item}</DropdownMenuItem>
      {/snippet}
    </DropdownMenuGroup>
  </DropdownMenu>
{/snippet}

<div class="rounded-lg border p-4">
  <div class="mb-2 flex items-center justify-between">
    <h2 class="text-base font-medium">Dictionaries</h2>
    {#if !dictConfig.useHachidori}
      <Button class="h-8 gap-1 px-2 text-sm" onclick={importZip} disabled={dictionaries.importing}>
        Import
        <Plus class="size-4" />
      </Button>
    {/if}
  </div>

  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="px-1 text-sm">
        Use
        <button
          class="underline"
          onclick={() => invoke('open_external', { url: 'https://github.com/bee-san/hachidori-anki' })}
        >
          Hachidori Relay
        </button>
      </span>
      <Switch bind:checked={dictConfig.useHachidori} onchange={changeUseHachidori} />
    </div>
    {#if dictConfig.useHachidori}
      <div class="grid gap-1.5">
        <div class="flex items-center justify-between gap-3 px-1">
          <label class="text-sm font-medium" for="hachidori-address">Address</label>
          <span class="text-xs text-muted-foreground">
            {dictionaries.connectingHachidori ? 'Connecting' : dictionaries.hachidori ? 'Connected' : 'Not connected'}
          </span>
        </div>
        <div class="flex w-full">
          <input
            id="hachidori-address"
            type="text"
            class="h-8 w-full rounded-l-lg border-y border-l pl-2 text-sm"
            placeholder="127.0.0.1"
            bind:value={dictConfig.hachidoriAddress}
            onchange={saveDictConfig}
          />
          <Button
            class="rounded-l-none px-2 text-sm"
            onclick={connectHachidori}
            disabled={dictionaries.connectingHachidori}
          >
            Connect
          </Button>
        </div>
      </div>
    {/if}

    {#if dictionaries.shown.kanji.length > 0}
      <Button
        variant="outline"
        class="h-8 max-w-65 min-w-55 text-sm"
        disabled={dictionaries.downloadingStrokeOrderFont || dictionaries.hasStrokeOrderFont}
        onclick={() => (fontDialogOpen = true)}
      >
        {#if dictionaries.downloadingStrokeOrderFont}
          <ArcLoading class="mr-2 size-4" />
          Downloading Stroke Order Font
        {:else}
          Download Stroke Order Font
        {/if}
      </Button>
    {/if}

    <ToggleInput
      options={Object.keys(labels).map(label => ({
        label,
        value: label
      }))}
      onValueChange={value => {
        dictionaries.selected = value as DictionaryType
      }}
      equalWidth
      sliderColor="primary"
    />

    {#if visible.length === 0}
      <div class="flex h-10 items-center justify-center rounded-lg border text-muted-foreground">No Dictionaries</div>
    {:else if dictConfig.useHachidori}
      <ul class="rounded-lg border text-muted-foreground">
        {#each visible as dict (dict.fileName)}
          <li class="list-row items-center">
            <input type="checkbox" class="toggle toggle-primary toggle-sm" checked={dict.isEnabled} disabled />
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{dict.title}</p>
              <p class="truncate text-xs">{dict.revision}</p>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <ul class="rounded-lg border" use:dictSort.container>
        {#each visible as dict, index (dict.fileName)}
          <li
            class={[
              'flex h-15 items-center justify-between border-b px-4',
              dictSort.index === index ? 'scale-95 rounded-lg border opacity-60 transition' : 'last:border-none'
            ]}
          >
            <div class="@container flex w-full items-center gap-2">
              <Switch checked={dict.isEnabled} onCheckedChange={checked => setEnabled(dict, checked)} />
              <div class="min-w-0 @lg:w-8">
                <p class="truncate text-sm font-medium">{dict.title}</p>
                <p class="truncate text-xs text-muted-foreground">
                  {dict.revision || dict.fileName}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-1">
              <Button
                variant="ghost"
                class="ml-auto size-8 hover:text-destructive!"
                aria-label={`Delete ${dict.title}`}
                onclick={() => requestDelete(dict)}
              >
                <Trash2 class="size-4" />
              </Button>
              <span
                role="button"
                tabindex="-1"
                class="cursor-grab touch-none text-muted-foreground"
                onpointerdown={e => dictSort.start(index, e)}
              >
                <Menu class="size-4" />
              </span>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if dictConfig.useHachidori && dictionaries.hachidori}
      <p class="text-xs text-muted-foreground">You can configure your dictionaries in Hachidori.</p>
    {/if}

    {#if dictionaries.error}
      <div class="flex gap-1.5 rounded-lg bg-destructive/50 p-2 text-background">
        <CircleAlert class="size-4.5 shrink-0" />
        <pre class="font-sans text-sm break-all whitespace-pre-wrap select-text">{dictionaries.error}</pre>
      </div>
    {/if}
  </div>
</div>

{#if updatableTitles.length > 0 && !dictConfig.useHachidori}
  <SettingsSection title="Updates">
    <SettingToggle
      label="Update Automatically"
      bind:checked={dictConfig.autoUpdateDictionaries}
      onchange={saveDictConfig}
    />
    {#if dictConfig.autoUpdateDictionaries}
      <SettingRow label="Interval">
        <SelectInput
          options={dictionaryUpdateIntervals.map(interval => ({
            label: interval,
            value: interval
          }))}
          bind:value={dictConfig.dictionaryUpdateInterval}
          onValueChange={saveDictConfig}
        />
      </SettingRow>
    {/if}
    <SettingRow label="Last Update">
      <span class="text-sm text-muted-foreground">{lastUpdate}</span>
    </SettingRow>
    <Button class="h-8 text-sm" onclick={() => (updateDialogOpen = true)} disabled={dictionaryUpdate.running}>
      {#if dictionaryUpdate.running}
        <ArcLoading class="mr-2 size-4" />
        {dictionaryUpdate.status}
      {:else}
        Update
      {/if}
    </Button>
  </SettingsSection>
{/if}

<SettingsSection title="Lookup">
  <SettingToggle
    label="Scan Non-Japanese Text"
    bind:checked={dictConfig.scanNonJapaneseText}
    onchange={saveDictConfig}
  />
  <SettingRow label="Max Results">
    <NumberInput bind:value={dictConfig.maxResults} min={1} max={50} onValueChange={saveDictConfig} />
  </SettingRow>
  <SettingRow label="Scan Length">
    <NumberInput bind:value={dictConfig.scanLength} min={1} max={64} onValueChange={saveDictConfig} />
  </SettingRow>

  <SettingRow label="Frequency Sorting">
    <SelectInput
      class="w-36"
      options={[
        { value: 'Auto', label: 'Auto' },
        { value: 'Ascending', label: 'Ascending' },
        { value: 'Descending', label: 'Descending' },
        { value: 'Disabled', label: 'Disabled' }
      ]}
      bind:value={dictConfig.frequencySortOrder}
      onValueChange={changeFrequencySortOrder}
    />
  </SettingRow>
  {#if usesFrequencyDictionary && frequencyTitles.length > 0}
    <SettingRow label="Frequency Dictionary">
      <select
        class="select select-sm max-w-64"
        bind:value={frequencySortDictionary, setFrequencySortDictionary}
        onchange={saveDictConfig}
      >
        {#each frequencyTitles as title (title)}
          <option value={title}>{title}</option>
        {/each}
      </select>
    </SettingRow>
  {/if}
</SettingsSection>

<SettingsSection title="Dictionary Search">
  <SettingToggle
    label="Automatically Switch to Japanese IME"
    bind:checked={dictConfig.autoSwitchJapaneseIME}
    onchange={() => {
      if (dictConfig.autoSwitchJapaneseIME) dictConfig.convertRomajiToKana = false
      saveDictConfig()
    }}
  />
  <SettingToggle
    label="Convert Romaji to Kana"
    bind:checked={dictConfig.convertRomajiToKana}
    onchange={() => {
      if (dictConfig.convertRomajiToKana) dictConfig.autoSwitchJapaneseIME = false
      saveDictConfig()
    }}
  />
  <SettingRow label="Search Text Font Size">
    <NumberInput bind:value={dictConfig.searchTextSize} min={12} max={48} onValueChange={saveDictConfig} />
  </SettingRow>
</SettingsSection>

<SettingsSection title="Collapse Dictionaries">
  <SettingRow label="Mode">
    <SelectInput
      class="w-36"
      options={collapseModes.map(mode => ({
        label: mode,
        value: mode
      }))}
      bind:value={dictConfig.collapseMode}
      onValueChange={saveDictConfig}
    />
  </SettingRow>
  {#if dictConfig.collapseMode !== 'Expand All'}
    <SettingToggle
      label="Expand First Dictionary"
      bind:checked={dictConfig.expandFirstDictionary}
      onchange={saveDictConfig}
    />
  {/if}
  {#if dictConfig.collapseMode === 'Custom'}
    <SettingRow label="Configure">
      <Button
        variant="outline"
        class="size-8"
        aria-label="Configure collapsed dictionaries"
        onclick={() => (collapsedDialogOpen = true)}
      >
        <Wrench class="size-4" />
      </Button>
    </SettingRow>
  {/if}
</SettingsSection>

<SettingsSection title="Behaviour">
  <SettingToggle label="Two-Column Layout" bind:checked={dictConfig.twoColumnLayout} onchange={saveDictConfig} />
  <SettingToggle label="Compact Glossaries" bind:checked={dictConfig.compactGlossaries} onchange={saveDictConfig} />
  <SettingToggle label="Show Expression Tags" bind:checked={dictConfig.showExpressionTags} onchange={saveDictConfig} />
  <SettingToggle label="Harmonic Frequency" bind:checked={dictConfig.harmonicFrequency} onchange={saveDictConfig} />
  <SettingToggle
    label="Deduplicate Pitch Accents"
    bind:checked={dictConfig.deduplicatePitchAccents}
    onchange={saveDictConfig}
  />
  <SettingToggle
    label="Compact Pitch Accents"
    bind:checked={dictConfig.compactPitchAccents}
    onchange={saveDictConfig}
  />
</SettingsSection>

<div class="rounded-lg border p-4">
  <div>
    <div class="mb-4 flex h-10 items-center justify-between">
      <h2 class="text-base font-medium">Custom CSS</h2>
      <Button
        variant="ghost"
        class="h-8 px-2 text-destructive!"
        onclick={() => {
          dictConfig.customCSS = ''
          saveDictConfig()
        }}
      >
        Reset
      </Button>
    </div>
    <div class="rounded-sm border">
      <div class="flex gap-1 border-b p-1">
        {@render cssMenu(ALargeSmall, 'Font', dictionaries.cssFonts, font => `font-family: "${font}" !important;`)}
        {#if dictionaries.termTitles.length > 0}
          {@render cssMenu(
            BookA,
            'Selector',
            dictionaries.termTitles,
            title => `[data-dictionary="${title}"] {\n    \n}\n`
          )}
        {/if}
      </div>
      <textarea
        bind:this={cssEditor}
        class="h-40 w-full border-0 bg-transparent p-2 font-mono text-xs"
        spellcheck="false"
        bind:value={dictConfig.customCSS}
        onchange={saveDictConfig}></textarea>
    </div>
  </div>
</div>

<Dialog
  bind:open={updateDialogOpen}
  class="flex max-h-[calc(100dvh-2rem)] max-w-100 flex-col p-4 sm:max-w-100!"
  showCloseButton={false}
>
  {#snippet title({ props })}
    <h3 {...props} class="text-center text-base font-semibold">Update Dictionaries</h3>
  {/snippet}
  <p class="mt-2 text-center text-sm text-muted-foreground">
    Check for and install available updates for the following dictionaries?
  </p>
  <ul class="mt-3 max-h-[50vh] min-h-0 divide-y overflow-y-auto overscroll-contain rounded-xl border">
    {#each updatableTitles as title (title)}
      <li class="px-3 py-2 text-sm wrap-anywhere">{title}</li>
    {/each}
  </ul>
  <div class="mt-4 flex shrink-0 gap-2">
    <Button variant="outline" class="h-8 flex-1" onclick={() => (updateDialogOpen = false)}>Cancel</Button>
    <Button class="h-8 flex-1" disabled={dictionaryUpdate.running || !updatableTitles.length} onclick={runUpdate}>
      Update
    </Button>
  </div>
</Dialog>

<Dialog bind:open={fontDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
  {#snippet title({ props })}
    <h3 {...props} class="text-center text-base font-semibold">Download Font</h3>
  {/snippet}
  <p class="mt-2 text-center text-sm text-muted-foreground">
    Download and automatically import the kanji stroke order font (17 MB)?
  </p>
  <div class="mt-4 flex gap-2">
    <Button variant="outline" class="h-8 flex-1" onclick={() => (fontDialogOpen = false)}>Cancel</Button>
    <Button class="h-8 flex-1" onclick={downloadStrokeOrderFont}>Download</Button>
  </div>
</Dialog>

<Dialog bind:open={collapsedDialogOpen} class="flex max-h-[calc(100dvh-2rem)] max-w-100 flex-col p-4 sm:max-w-100!">
  {#snippet title({ props })}
    <h3 {...props} class="px-6 text-center text-base font-semibold">Collapse Dictionaries</h3>
  {/snippet}
  <p class="mt-2 text-center text-sm text-muted-foreground">Select dictionaries to collapse by default.</p>
  <ul class="mt-3 max-h-[50vh] min-h-0 divide-y overflow-y-auto overscroll-contain rounded-xl border">
    {#each dictionaries.termTitles as title (title)}
      {@const collapsed = dictConfig.collapsedDictionaries.includes(title)}
      <li>
        <button
          type="button"
          aria-pressed={collapsed}
          class="item-hover-transition flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted"
          onclick={() => toggleCollapsedDictionary(title)}
        >
          <ChevronDown
            class={['size-4 shrink-0 text-muted-foreground transition-transform', collapsed && '-rotate-90']}
          />
          <span class="min-w-0 flex-1 wrap-anywhere">{title}</span>
          {#if collapsed}
            <Check class="size-4 shrink-0 text-primary" />
          {/if}
        </button>
      </li>
    {:else}
      <li class="py-4 text-center text-sm text-muted-foreground">No Dictionaries</li>
    {/each}
  </ul>
</Dialog>

<AlertDialog bind:open={deleteDialogOpen} title="Delete Dictionary" confirmLabel="Delete" onConfirm={deleteDictionary}>
  {#snippet description()}
    <p class="mt-1 max-h-[40vh] text-xs wrap-anywhere text-muted-foreground">
      Delete “{deleteTarget?.title}”?
    </p>
  {/snippet}
</AlertDialog>
