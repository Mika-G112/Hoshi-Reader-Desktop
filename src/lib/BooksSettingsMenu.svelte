<script lang="ts">
  import {
    ALargeSmall,
    ArrowDown,
    ArrowDownUp,
    ArrowUp,
    Check,
    ChevronRight,
    Clock,
    GripVertical,
    Hourglass,
    LayoutGrid,
    List,
    Percent,
    UserPen
  } from '@lucide/svelte'
  import type { ShelfSource, SortOption } from './types'
  import { seriesSort, setSeriesSort } from './seriesStore.svelte'
  import { shellConfig, saveShellConfig } from './shellConfig.svelte'
  import Button from './components/Button.svelte'
  import {
    DropdownMenu,
    DropdownMenuSub,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuCheckboxGroup,
    DropdownMenuCheckboxItem
  } from './components/dropdownmenu'
  import MojiIcon from './MojiIcon.svelte'
  import ToggleInput from './components/ToggleInput.svelte'
  import type { ComponentProps } from 'svelte'
  import { bookSort, reverseBookSort, setBookSort, sortOption } from './bookSort.svelte'

  type MenuProps = ComponentProps<typeof DropdownMenu>
  let {
    source,
    trigger,
    width = 200,
    contentProps
  }: {
    source?: ShelfSource
    trigger: NonNullable<MenuProps['trigger']>
    width?: number | null
    contentProps?: MenuProps['contentProps']
  } = $props()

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

  const shelfName = $derived(source?.kind === 'shelf' ? source.name : null)
  const seriesKey = $derived(source?.kind === 'series' ? source.key : null)
  const canCustom = $derived(shelfName !== null || seriesKey !== null)
  const option = $derived(seriesKey !== null ? seriesSort(seriesKey).option : sortOption(shelfName))
  const reversed = $derived(seriesKey !== null ? seriesSort(seriesKey).reversed : bookSort.reversed)
  const SortIcon = $derived(sortFields.find(([label]) => label === option)?.[1] ?? ArrowDownUp)

  function sortBy(next: SortOption) {
    if (seriesKey !== null) setSeriesSort(seriesKey, next)
    else if (option === next && next !== 'Custom') reverseBookSort()
    else setBookSort(next, shelfName)
  }
</script>

<DropdownMenu {trigger} {width} {contentProps} class="min-w-50">
  <div class="mb-2 border-b border-muted-foreground-glass pb-1">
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
        {#snippet item({ icon, label })}
          <DropdownMenuRadioItem value={label} showCheckIcon={false} closeOnSelect={false}>
            {#snippet children({ checked })}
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
            {/snippet}
          </DropdownMenuRadioItem>
        {/snippet}
      </DropdownMenuRadioGroup>
    </DropdownMenuSub>
  </div>
  <div class="mb-2 border-b border-muted-foreground-glass pb-1">
    <div class="mb-1 px-2 text-xs text-muted-foreground">Layout</div>
    <ToggleInput
      aria-label="Layout"
      equalWidth
      sliderColor="primary"
      options={[
        { label: 'Grid', value: 'Grid', icon: LayoutGrid },
        { label: 'List', value: 'List', icon: List }
      ]}
      bind:value={shellConfig.bookshelfLayout}
      onValueChange={saveShellConfig}
    />
  </div>
  {#if shellConfig.bookshelfLayout === 'Grid'}
    <div class="mb-2 border-b border-muted-foreground-glass pb-1">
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
        {#snippet item({ label })}
          <DropdownMenuCheckboxItem value={label} closeOnSelect={false}>
            {label}
          </DropdownMenuCheckboxItem>
        {/snippet}
      </DropdownMenuCheckboxGroup>
    </div>
  {/if}
  <div>
    <div class="mb-1 px-2 text-xs text-muted-foreground">Covers</div>
    <ToggleInput
      aria-label="Covers"
      equalWidth
      sliderColor="primary"
      options={[
        { label: 'Show', value: 'Show' },
        { label: 'Blur', value: 'Blur' },
        { label: 'Hide', value: 'Hide' }
      ]}
      bind:value={shellConfig.bookshelfCoverMode}
      onValueChange={saveShellConfig}
    />
  </div>
</DropdownMenu>
