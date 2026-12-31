<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { ask, open } from '@tauri-apps/plugin-dialog'
  import { defaultFonts, readerConfig, saveReaderConfig } from './readerConfig.svelte'
  import type { ProgressCount } from './readerConfig.svelte'
  import SettingsSection from './SettingsSection.svelte'
  import SettingRow from './SettingRow.svelte'
  import SettingToggle from './SettingToggle.svelte'
  import SettingSlider from './SettingSlider.svelte'
  import type { FontInfo } from './types'
  import { Palette, TextInitial, LayoutDashboard, Eye, AppWindow, Plus, Trash2 } from '@lucide/svelte'
  import ReaderSettingGroup from './ReaderSettingGroup.svelte'
  import { Accordion } from 'bits-ui'
  import SelectInput from './components/SelectInput.svelte'
  import ColorPicker from './components/ColorPicker.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import SliderInput from './components/SliderInput.svelte'
  import Button from './components/Button.svelte'
  import Dialog from './components/Dialog.svelte'
  import NumberInput from './components/NumberInput.svelte'
  import AlertDialog from './components/AlertDialog.svelte'

  let {
    compact = false,
    fonts = $bindable([]),
    onRestyle,
    onReload,
    onPopupResize
  }: {
    compact?: boolean
    fonts?: FontInfo[]
    onRestyle?: () => void
    onReload?: () => void
    onPopupResize?: () => void
  } = $props()

  const screenWidth = screen.width
  const screenHeight = screen.height
  const minWidth = 200 + ((screenWidth - 200) % 50)
  const minHeight = 200 + ((screenHeight - 200) % 50)

  const progressCounts = $derived<ProgressCount[]>(
    readerConfig.continuousMode ? ['Off', 'Characters'] : ['Off', 'Characters', 'Pages']
  )

  function save(update?: () => void) {
    saveReaderConfig()
    update?.()
  }

  function restyleLive() {
    save(readerConfig.continuousMode ? undefined : onRestyle)
  }

  function restyleReleased() {
    if (readerConfig.continuousMode) onRestyle?.()
  }

  async function refreshFonts() {
    fonts = await invoke('list_fonts')
  }

  refreshFonts()

  const fontWeights = $derived(
    invoke<Record<string, string>>('font_weights', {
      name: readerConfig.selectedFont,
      fileName: readerConfig.selectedFontFile
    })
  )

  function regularWeight(weights: number[]) {
    return (
      weights.find(weight => weight >= 400 && weight <= 500) ?? weights.findLast(weight => weight < 400) ?? weights[0]
    )
  }

  function pickFont(name: string) {
    if (readerConfig.selectedFont === name) return
    readerConfig.selectedFont = name
    readerConfig.selectedFontFile = fonts.find(font => font.name === name)?.fileName ?? ''
    save(onReload)
  }

  async function importFont() {
    const path = await open({
      filters: [{ name: 'Font', extensions: ['ttf', 'otf', 'ttc', 'woff', 'woff2'] }]
    })
    if (!path) return
    await invoke('import_fonts', { paths: [path] })
    await refreshFonts()
  }

  const customTheme = $derived(readerConfig.customThemes[readerConfig.customTheme])
  let themeDialogOpen = $state(false)
  let themeName = $state('')
  let deleteFontDialogOpen = $state(false)
  let deleteFontName = $state('')

  function openThemeDialog() {
    themeName = `Theme ${readerConfig.customThemes.length + 1}`
    themeDialogOpen = true
  }

  function openDeleteFontDialog() {
    deleteFontDialogOpen = true
    deleteFontName = readerConfig.selectedFont
  }

  async function deleteSelectedFont() {
    await invoke('delete_font', { fileName: readerConfig.selectedFontFile })
    readerConfig.selectedFont = defaultFonts[0]
    readerConfig.selectedFontFile = ''
    saveReaderConfig()
    await refreshFonts()
    deleteFontDialogOpen = false
  }

  function createTheme(event: SubmitEvent) {
    event.preventDefault()

    readerConfig.customThemes.push({
      ...customTheme,
      name: themeName.trim()
    })

    readerConfig.customTheme = readerConfig.customThemes.length - 1
    saveReaderConfig()

    themeDialogOpen = false
  }

  function deleteCustomTheme() {
    readerConfig.customThemes.splice(readerConfig.customTheme, 1)
    readerConfig.customTheme = Math.min(readerConfig.customTheme, readerConfig.customThemes.length - 1)
    saveReaderConfig()
  }

  const fontOptions = $derived(
    [...new Set([...defaultFonts, ...fonts.map(font => font.name)])].map(name => ({
      label: name,
      value: name
    }))
  )

  const thems = [
    { value: 'System', label: 'System' },
    { value: 'Light', label: 'Light' },
    { value: 'Dark', label: 'Dark' },
    { value: 'Sepia', label: 'Sepia' },
    { value: 'Custom', label: 'Custom' }
  ] as const
</script>

{#snippet themePicker()}
  {#if compact}
    <SelectInput
      label="Theme"
      options={thems}
      value={readerConfig.theme}
      onValueChange={theme => {
        readerConfig.theme = theme
        saveReaderConfig()
      }}
    />
  {:else}
    <ToggleInput
      equalWidth
      aria-label="Theme"
      sliderColor="primary"
      options={thems}
      value={readerConfig.theme}
      onValueChange={theme => {
        readerConfig.theme = theme
        saveReaderConfig()
      }}
    />
  {/if}
{/snippet}

{#snippet themeOptions()}
  {#if readerConfig.theme === 'System'}
    <SettingToggle
      label="Use Sepia as Light Theme"
      {compact}
      bind:checked={readerConfig.systemLightSepia}
      onchange={saveReaderConfig}
    />
  {/if}
  {#if readerConfig.theme === 'Sepia'}
    <SettingToggle
      label="Invert in System Dark Theme"
      {compact}
      bind:checked={readerConfig.sepiaInvertInDark}
      onchange={saveReaderConfig}
    />
  {/if}
  {#if readerConfig.theme === 'Custom'}
    <SettingRow label="Theme" {compact}>
      <div class="flex gap-1">
        <SelectInput
          label={compact ? 'Preset' : undefined}
          options={readerConfig.customThemes.map((theme, index) => ({
            label: theme.name,
            value: String(index)
          }))}
          value={String(readerConfig.customTheme)}
          onValueChange={value => {
            readerConfig.customTheme = Number(value)
            saveReaderConfig()
          }}
        />
        <Button
          variant="ghost"
          class="size-8 shrink-0 bg-muted hover:bg-muted-foreground/20!"
          tip="New Theme"
          tipSide="bottom"
          aria-label="New Theme"
          onclick={openThemeDialog}
        >
          <Plus class="size-4" />
        </Button>
        <Button
          variant="ghost"
          class="size-8 shrink-0 bg-muted hover:text-destructive!"
          tip="Delete Theme"
          tipSide="bottom"
          aria-label="Delete Theme"
          disabled={readerConfig.customThemes.length <= 1}
          onclick={deleteCustomTheme}
        >
          <Trash2 class="size-4" />
        </Button>
      </div>
    </SettingRow>
    <SettingRow label="Interface" {compact}>
      <ToggleInput
        label={compact ? 'Interface' : undefined}
        equalWidth={compact ? false : true}
        value={customTheme.uiTheme}
        options={[
          { label: 'System', value: 'System' },
          { label: 'Light', value: 'Light' },
          { label: 'Dark', value: 'Dark' }
        ]}
        onValueChange={theme => {
          customTheme.uiTheme = theme
          saveReaderConfig()
        }}
      />
    </SettingRow>

    {#each [['Background Color', 'backgroundColor'], ['Text Color', 'textColor'], ['Info Color', 'infoColor']] as const as [label, key] (key)}
      <SettingRow {label} {compact}>
        <ColorPicker
          label={compact ? label : undefined}
          color={customTheme[key]}
          onColorChange={color => {
            customTheme[key] = color
            saveReaderConfig()
          }}
        />
      </SettingRow>
    {/each}
  {/if}
{/snippet}

{#snippet text()}
  <SettingRow label={compact ? 'Orientation' : 'Text Orientation'} {compact}>
    <ToggleInput
      label={compact ? 'Orientation' : undefined}
      sliderColor={compact ? 'muted' : 'primary'}
      options={[
        { label: '縦', value: 'vertical' },
        { label: '横', value: 'horizontal' }
      ]}
      value={readerConfig.verticalWriting ? 'vertical' : 'horizontal'}
      onValueChange={value => {
        readerConfig.verticalWriting = value === 'vertical'
        save(onReload)
      }}
    />
  </SettingRow>
  <SettingRow label="Font" {compact}>
    <div class="flex gap-1">
      <SelectInput
        label={compact ? 'Font' : undefined}
        class=""
        options={fontOptions}
        value={readerConfig.selectedFont}
        onValueChange={pickFont}
      />
      <Button
        class="size-8 shrink-0 bg-muted! text-muted-foreground! hover:bg-muted-foreground-glass!"
        type="button"
        onclick={importFont}
      >
        <Plus class="size-4" />
      </Button>
      {#if !compact && readerConfig.selectedFontFile}
        <Button
          tip="Delete Font"
          variant="ghost"
          class="size-8 shrink-0 bg-muted text-muted-foreground hover:text-destructive!"
          type="button"
          onclick={openDeleteFontDialog}
        >
          <Trash2 class="size-4" />
        </Button>
      {/if}
    </div>
  </SettingRow>
  {#await fontWeights then faces}
    {@const weights = Object.keys(faces).map(Number)}
    {#if weights.length > 1}
      <SettingRow label="Weight" {compact}>
        <SelectInput
          label={compact ? 'Weight' : undefined}
          options={weights.map(weight => ({
            label: faces[weight],
            value: String(weight)
          }))}
          value={String(readerConfig.fontWeights[readerConfig.selectedFont] ?? regularWeight(weights))}
          onValueChange={value => {
            readerConfig.fontWeights[readerConfig.selectedFont] = Number(value)
            save(onReload)
          }}
        />
      </SettingRow>
    {/if}
  {/await}

  <SettingRow label="Font Size" {compact}>
    <NumberInput
      label={compact ? 'Font Size' : undefined}
      min={16}
      max={40}
      step={1}
      value={readerConfig.fontSize}
      formatValue={value => `${value}px`}
      onValueChange={value => {
        readerConfig.fontSize = value
        save(onRestyle)
      }}
    />
  </SettingRow>

  <SettingRow label="Hide Furigana" {compact}>
    <SelectInput
      label={compact ? 'Hide Furigana' : undefined}
      options={(['Off', 'Dimmed', 'Toggle', 'Hidden'] as const).map(mode => ({
        label: mode,
        value: mode
      }))}
      value={readerConfig.furiganaMode}
      onValueChange={value => {
        readerConfig.furiganaMode = value
        save(onReload)
      }}
    />
  </SettingRow>
{/snippet}

{#snippet paragraph()}
  <SettingToggle
    label="Paragraph Mode"
    {compact}
    bind:checked={readerConfig.paragraphMode}
    onchange={() => save(onReload)}
  />
  {#if readerConfig.paragraphMode}
    <SettingSlider
      label="Max Sentences per Page"
      {compact}
      bind:value={readerConfig.maxSentencesPerPage}
      formatValue={value => (value === 0 ? 'Off' : String(value))}
      min={0}
      max={5}
      step={1}
      onchange={() => save(onReload)}
    />

    {#if readerConfig.maxSentencesPerPage > 0}
      <SettingToggle
        label="Split up Dialogue"
        {compact}
        bind:checked={readerConfig.splitDialogue}
        onchange={() => save(onReload)}
      />
    {/if}
    <SettingToggle
      label="Center Text"
      {compact}
      bind:checked={readerConfig.paragraphCenterText}
      onchange={() => save(onRestyle)}
    />
    <SettingToggle label="Animation" {compact} bind:checked={readerConfig.textAnimation} onchange={saveReaderConfig} />
    {#if readerConfig.textAnimation}
      <SettingSlider
        label="Text Speed"
        {compact}
        bind:value={readerConfig.textSpeed}
        formatValue={value => `${value}/s`}
        min={25}
        max={100}
        step={5}
        onchange={saveReaderConfig}
      />
    {/if}
    <SettingToggle
      label="Click to Advance"
      {compact}
      bind:checked={readerConfig.clickToAdvance}
      onchange={saveReaderConfig}
    />
  {/if}
{/snippet}

{#snippet spread()}
  <SettingToggle
    label="Two-Page Spread"
    {compact}
    bind:checked={readerConfig.spreadLayout}
    onchange={saveReaderConfig}
  />
  {#if readerConfig.spreadLayout}
    <SettingToggle
      label="Show Progress at Top"
      {compact}
      bind:checked={readerConfig.spreadTopProgress}
      onchange={saveReaderConfig}
    />
    {#if readerConfig.spreadTopProgress}
      <SettingToggle
        label="Show Chapter Title"
        {compact}
        bind:checked={readerConfig.spreadChapterTitle}
        onchange={saveReaderConfig}
      />
    {/if}
  {/if}
{/snippet}

{#snippet continuous()}
  <SettingRow label="Mode" {compact}>
    <ToggleInput
      label={compact ? 'Mode' : undefined}
      sliderColor={compact ? 'muted' : 'primary'}
      options={[
        { label: 'Paginated', value: 'paginated' },
        { label: 'Continuous', value: 'continuous' }
      ]}
      value={readerConfig.continuousMode ? 'continuous' : 'paginated'}
      onValueChange={value => {
        const continuous = value === 'continuous'
        readerConfig.continuousMode = continuous
        if (continuous) readerConfig.paragraphMode = false
        save(onReload)
      }}
    />
  </SettingRow>
{/snippet}

{#snippet layoutSize()}
  {#if compact}
    <SliderInput
      label="Horizontal Padding"
      bind:value={readerConfig.horizontalPadding}
      min={0}
      max={50}
      step={1}
      formatValue={value => `${value}%`}
      onValueChange={() => save(onRestyle)}
    />
    <SliderInput
      label="Vertical Padding"
      bind:value={readerConfig.verticalPadding}
      min={0}
      max={50}
      step={1}
      formatValue={value => `${value}%`}
      onValueChange={() => save(onRestyle)}
    />
  {:else}
    <SettingRow label="Horizontal Padding" {compact}>
      <NumberInput
        label={compact ? 'Horizontal Padding' : undefined}
        min={0}
        max={50}
        bind:value={readerConfig.horizontalPadding}
        formatValue={value => `${value}%`}
        onValueChange={() => save(onRestyle)}
      />
    </SettingRow>
    <SettingRow label="Vertical Padding" {compact}>
      <NumberInput
        label={compact ? 'Vertical Padding' : undefined}
        min={0}
        max={50}
        bind:value={readerConfig.verticalPadding}
        formatValue={value => `${value}%`}
        onValueChange={() => save(onRestyle)}
      />
    </SettingRow>
  {/if}
  <SettingSlider
    label="Max Width"
    {compact}
    value={readerConfig.maxWidth || screenWidth}
    formatValue={value => `${value}px`}
    min={minWidth}
    max={screenWidth}
    step={50}
    onchange={value => {
      readerConfig.maxWidth = value >= screenWidth ? 0 : value
      restyleLive()
    }}
    onrelease={restyleReleased}
  />
  <SettingSlider
    label="Max Height"
    {compact}
    value={readerConfig.maxHeight || screenHeight}
    formatValue={value => `${value}px`}
    min={minHeight}
    max={screenHeight}
    step={50}
    onchange={value => {
      readerConfig.maxHeight = value >= screenHeight ? 0 : value
      restyleLive()
    }}
    onrelease={restyleReleased}
  />
{/snippet}

{#snippet layoutToggles()}
  {#if !readerConfig.continuousMode}
    <SettingToggle
      label="Avoid Page Break"
      {compact}
      bind:checked={readerConfig.avoidPageBreak}
      onchange={() => save(onRestyle)}
    />
  {/if}
  <SettingToggle
    label="Justify Text"
    {compact}
    bind:checked={readerConfig.justifyText}
    onchange={() => save(onRestyle)}
  />
  <SettingToggle label="Blur Images" {compact} bind:checked={readerConfig.blurImages} onchange={() => save(onReload)} />
  <SettingToggle
    label="Advanced"
    {compact}
    bind:checked={readerConfig.layoutAdvanced}
    onchange={() => save(onRestyle)}
  />
{/snippet}

{#snippet layoutAdvanced()}
  <SettingSlider
    label="Line Height"
    {compact}
    bind:value={readerConfig.lineHeight}
    formatValue={value => value.toFixed(2)}
    min={1}
    max={2.5}
    step={0.05}
    onchange={restyleLive}
    onrelease={restyleReleased}
  />
  <SettingSlider
    label="Character Spacing"
    {compact}
    bind:value={readerConfig.characterSpacing}
    formatValue={value => `${value}%`}
    min={-10}
    max={10}
    step={1}
    onchange={restyleLive}
    onrelease={restyleReleased}
  />
  <SettingSlider
    label="Paragraph Spacing"
    {compact}
    bind:value={readerConfig.paragraphSpacing}
    formatValue={value => `${value.toFixed(1)}em`}
    min={0}
    max={3}
    step={0.1}
    onchange={restyleLive}
    onrelease={restyleReleased}
  />
{/snippet}

{#snippet progress()}
  <SettingToggle label="Show Progress" {compact} bind:checked={readerConfig.showProgress} onchange={saveReaderConfig} />
  <SettingToggle
    label="Show Chapter Progress"
    {compact}
    bind:checked={readerConfig.showChapterProgress}
    onchange={saveReaderConfig}
  />

  {#if readerConfig.showProgress || readerConfig.showChapterProgress || (readerConfig.spreadLayout && readerConfig.spreadTopProgress)}
    <SettingRow label="Count" {compact}>
      <ToggleInput
        sliderColor={compact ? 'muted' : 'primary'}
        label={compact ? 'Count' : undefined}
        options={progressCounts.map(count => ({
          label: count,
          value: count
        }))}
        bind:value={readerConfig.progressCount}
        onValueChange={() => saveReaderConfig()}
      />
    </SettingRow>
  {/if}
  {#if readerConfig.showProgress || readerConfig.showChapterProgress}
    <SettingToggle
      label="Show Percentage"
      {compact}
      bind:checked={readerConfig.showPercentage}
      onchange={saveReaderConfig}
    />
  {/if}
{/snippet}

{#snippet fullscreen()}
  <SettingToggle
    label="Open Reader in Fullscreen"
    {compact}
    bind:checked={readerConfig.openInFullscreen}
    onchange={saveReaderConfig}
  />
{/snippet}

{#snippet display()}
  <SettingToggle
    label="Show Statistics Toggle"
    {compact}
    bind:checked={readerConfig.showStatisticsToggle}
    onchange={saveReaderConfig}
  />
  <SettingToggle
    label="Show Reading Speed"
    {compact}
    bind:checked={readerConfig.showReadingSpeed}
    onchange={saveReaderConfig}
  />
  <SettingToggle
    label="Show Reading Time"
    {compact}
    bind:checked={readerConfig.showReadingTime}
    onchange={saveReaderConfig}
  />
{/snippet}

{#snippet popupSliders()}
  <SettingSlider
    label="Width"
    {compact}
    bind:value={readerConfig.popupWidth}
    formatValue={value => `${value}px`}
    min={100}
    max={1000}
    step={10}
    onchange={() => save(onPopupResize)}
  />
  <SettingSlider
    label="Height"
    {compact}
    bind:value={readerConfig.popupHeight}
    formatValue={value => `${value}px`}
    min={100}
    max={1000}
    step={10}
    onchange={() => save(onPopupResize)}
  />
  <SettingSlider
    label="Scale"
    {compact}
    bind:value={readerConfig.popupScale}
    formatValue={value => value.toFixed(2)}
    min={0.8}
    max={1.5}
    step={0.05}
    onchange={saveReaderConfig}
  />
{/snippet}

{#snippet popupToggles()}
  <SettingToggle
    label="Show Action Bar"
    {compact}
    bind:checked={readerConfig.popupActionBar}
    onchange={saveReaderConfig}
  />
  <SettingToggle
    label="Disable Transparency"
    {compact}
    bind:checked={readerConfig.popupDisableTransparency}
    onchange={saveReaderConfig}
  />
{/snippet}

{#if compact}
  <Accordion.Root type="multiple" class="flex flex-col">
    <ReaderSettingGroup value="theme" label="Theme" icon={Palette}>
      {@render themePicker()}
      {#if readerConfig.theme !== 'Light' && readerConfig.theme !== 'Dark'}
        {@render themeOptions()}
      {/if}
    </ReaderSettingGroup>
    <ReaderSettingGroup value="text" label="Text" icon={TextInitial}>
      {@render text()}
    </ReaderSettingGroup>
    <ReaderSettingGroup value="layout" label="Layout" icon={LayoutDashboard}>
      {@render continuous()}
      {#if !readerConfig.continuousMode}
        {@render paragraph()}
        {@render spread()}
      {/if}
      {@render layoutSize()}
      {@render layoutToggles()}
      {#if readerConfig.layoutAdvanced}
        {@render layoutAdvanced()}
      {/if}
    </ReaderSettingGroup>
    <ReaderSettingGroup value="display" label="Display" icon={Eye}>
      {@render fullscreen()}
      {@render progress()}
      {@render display()}
    </ReaderSettingGroup>
    <ReaderSettingGroup value="popup" label="Popup" icon={AppWindow}>
      {@render popupSliders()}
      {@render popupToggles()}
    </ReaderSettingGroup>
  </Accordion.Root>
{:else}
  <SettingsSection title="Theme">
    {@render themePicker()}
    {@render themeOptions()}
  </SettingsSection>
  <SettingsSection title="Text">{@render text()}</SettingsSection>
  <SettingsSection title="Layout">
    {@render continuous()}
    {#if !readerConfig.continuousMode}
      {@render paragraph()}
    {/if}
    {@render layoutSize()}
    {@render layoutToggles()}
    {#if readerConfig.layoutAdvanced}
      {@render layoutAdvanced()}
    {/if}
  </SettingsSection>
  {#if !readerConfig.continuousMode}
    <SettingsSection title="Two-Page Spread">{@render spread()}</SettingsSection>
  {/if}
  <SettingsSection title="Window">{@render fullscreen()}</SettingsSection>
  <SettingsSection title="Progress">{@render progress()}</SettingsSection>
  <SettingsSection title="Display">{@render display()}</SettingsSection>
  <SettingsSection title="Popup">{@render popupSliders()}{@render popupToggles()}</SettingsSection>
{/if}

<Dialog bind:open={themeDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
  {#snippet title({ props })}
    <span {...props} class="mb-2 block text-center">New Theme</span>
  {/snippet}

  <form onsubmit={createTheme}>
    <input
      class="h-9 w-full rounded-xl border px-3"
      placeholder="Theme name"
      aria-label="Theme name"
      bind:value={themeName}
      required
    />

    <div class="mt-3 flex gap-2">
      <Button type="button" variant="outline" class="h-8 flex-1" onclick={() => (themeDialogOpen = false)}>
        Cancel
      </Button>

      <Button type="submit" class="h-8 flex-1">Create</Button>
    </div>
  </form>
</Dialog>

<AlertDialog title="Delete Font" bind:open={deleteFontDialogOpen} onConfirm={deleteSelectedFont}>
  {#snippet description()}
    <p class="mt-1 text-xs text-muted-foreground">
      Delete "{deleteFontName}"
    </p>
  {/snippet}
</AlertDialog>
