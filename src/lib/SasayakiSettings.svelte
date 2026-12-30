<script lang="ts">
  import type { Snippet } from 'svelte'
  import { AudioLines, Spotlight } from '@lucide/svelte'
  import { sasayakiConfig, saveSasayakiConfig } from './sasayakiConfig.svelte'
  import SettingsSection from './SettingsSection.svelte'
  import SettingRow from './SettingRow.svelte'
  import SettingToggle from './SettingToggle.svelte'
  import SettingSlider from './SettingSlider.svelte'
  import SelectInput from './components/SelectInput.svelte'
  import { Accordion } from 'bits-ui'
  import ReaderSettingGroup from './ReaderSettingGroup.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import ColorPicker from './components/ColorPicker.svelte'

  let { compact = false, children }: { compact?: boolean; children?: Snippet } = $props()

  const themes = [
    ['Light Theme', 'sasayakiTextColor', 'sasayakiBackgroundColor', 'sasayakiUnderlineColor'],
    ['Dark Theme', 'sasayakiDarkTextColor', 'sasayakiDarkBackgroundColor', 'sasayakiDarkUnderlineColor']
  ] as const

  type Theme = (typeof themes)[number]

  const underline = $derived(sasayakiConfig.sasayakiHighlightStyle === 'Underline')

  function colorRows([, text, background, line]: Theme): [string, Theme[1 | 2 | 3]][] {
    return [['Text Color', text], underline ? ['Underline Color', line] : ['Background Color', background]]
  }
</script>

{#snippet settings()}
  <SettingToggle
    label="Auto-Scroll"
    {compact}
    bind:checked={sasayakiConfig.sasayakiAutoScroll}
    onchange={saveSasayakiConfig}
  />
  <SettingToggle
    label="Auto-Pause on Lookup"
    {compact}
    bind:checked={sasayakiConfig.sasayakiAutoPause}
    onchange={saveSasayakiConfig}
  />
  <SettingToggle
    label="Pause on Images"
    {compact}
    bind:checked={sasayakiConfig.sasayakiImagePause}
    onchange={saveSasayakiConfig}
  />
  {#if sasayakiConfig.sasayakiImagePause}
    <SettingSlider
      label="Pause Duration"
      {compact}
      bind:value={sasayakiConfig.sasayakiImagePauseDuration}
      min={1}
      max={30}
      step={1}
      formatValue={value => `${value}s`}
      onchange={saveSasayakiConfig}
    />
  {/if}
  <SettingToggle
    label="Track Statistics in Background"
    {compact}
    bind:checked={sasayakiConfig.sasayakiBackgroundStatistics}
    onchange={saveSasayakiConfig}
  />
{/snippet}

{#snippet paragraphMode()}
  <SettingToggle
    label="Advance on Page Turn"
    {compact}
    bind:checked={sasayakiConfig.sasayakiPageAdvance}
    onchange={saveSasayakiConfig}
  />
{/snippet}

{#snippet controlBar()}
  <SettingToggle
    label="Show Control Bar"
    {compact}
    bind:checked={sasayakiConfig.sasayakiShowControlBar}
    onchange={saveSasayakiConfig}
  />
{/snippet}

{#snippet highlightStyle()}
  <SettingRow label="Highlight Style" {compact}>
    <ToggleInput
      label={compact ? 'Highlight Style' : undefined}
      aria-label="Highlight Style"
      sliderColor={compact ? 'muted' : 'primary'}
      options={[
        { label: 'Background', value: 'Background' },
        { label: 'Underline', value: 'Underline' }
      ] as const}
      bind:value={sasayakiConfig.sasayakiHighlightStyle}
      onValueChange={saveSasayakiConfig}
    />
  </SettingRow>
  {#if underline}
    <SettingSlider
      label="Thickness"
      {compact}
      bind:value={sasayakiConfig.sasayakiUnderlineThickness}
      formatValue={value => `${value}px`}
      min={0.5}
      max={2.5}
      step={0.25}
      onchange={saveSasayakiConfig}
    />
  {/if}
{/snippet}

{#snippet colors(theme: Theme)}
  {#each colorRows(theme) as [label, key] (key)}
    <SettingRow {label} {compact}>
      <ColorPicker
        {label}
        showLabel={compact}
        class={compact ? undefined : 'w-fit!'}
        alpha
        bind:color={sasayakiConfig[key]}
        onColorPreview={color => (sasayakiConfig[key] = color)}
        onColorChange={saveSasayakiConfig}
      />
    </SettingRow>
  {/each}
{/snippet}

{#if compact}
  <Accordion.Root type="multiple" class="flex flex-col">
    <ReaderSettingGroup value="theme" label="Settings" icon={AudioLines}>
      {@render children?.()}
      {@render settings()}
      {@render controlBar()}
      <span class="px-2 text-xs font-medium text-muted-foreground">Paragraph Mode</span>
      {@render paragraphMode()}
    </ReaderSettingGroup>
    <ReaderSettingGroup value="Highlight" label="Highlight" icon={Spotlight}>
      {@render highlightStyle()}
      {#each themes as theme (theme[0])}
        <span class="px-2 text-xs font-medium text-muted-foreground">{theme[0]}</span>
        {@render colors(theme)}
      {/each}
    </ReaderSettingGroup>
  </Accordion.Root>
{:else}
  <SettingsSection title="Settings">{@render settings()}</SettingsSection>
  <SettingsSection title="Paragraph Mode">{@render paragraphMode()}</SettingsSection>
  <SettingsSection title="Control Bar">{@render controlBar()}</SettingsSection>
  <SettingsSection title="Anki">
    <SettingRow label="Audio Format">
      <SelectInput
        aria-label="Audio Format"
        class="w-28"
        options={[
          { label: 'MP3', value: 'mp3' },
          { label: 'Opus', value: 'opus' }
        ] as const}
        bind:value={sasayakiConfig.sasayakiAudioFormat}
        onValueChange={saveSasayakiConfig}
      />
    </SettingRow>
  </SettingsSection>
  <SettingsSection title="Highlight">{@render highlightStyle()}</SettingsSection>
  {#each themes as theme (theme[0])}
    <SettingsSection title={theme[0]}>{@render colors(theme)}</SettingsSection>
  {/each}
{/if}
