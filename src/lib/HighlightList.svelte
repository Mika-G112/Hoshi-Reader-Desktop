<script lang="ts">
  import { Highlighter, Trash2 } from '@lucide/svelte'
  import { highlightColors, type BookHighlight } from './highlights'
  import { relativeDate } from './relativeDate'
  import type { BookInfo, TocItem } from './types'
  import Button from './components/Button.svelte'

  let {
    highlights,
    bookInfo,
    toc,
    positionLabel,
    onJump,
    onDelete
  }: {
    highlights: BookHighlight[]
    bookInfo: BookInfo
    toc: TocItem[]
    positionLabel: (character: number) => string
    onJump: (highlight: BookHighlight) => void
    onDelete: (highlight: BookHighlight) => void
  } = $props()

  const sections = $derived.by(() => {
    const labels = new Map<number, string>()
    let label = ''
    for (const item of toc) {
      if (item.indentLevel === 0) label = item.label
      if (!labels.has(item.spineIndex)) labels.set(item.spineIndex, label)
    }
    const groups = new Map<number, BookHighlight[]>()
    for (const highlight of highlights) {
      const character = Math.min(highlight.character, bookInfo.characterCount - 1)
      let spine =
        Object.values(bookInfo.chapterInfo).find(
          chapter => character >= chapter.currentTotal && character < chapter.currentTotal + chapter.chapterCount
        )?.spineIndex ?? -1
      while (spine > 0 && !labels.has(spine)) spine--
      const group = groups.get(spine) ?? []
      group.push(highlight)
      groups.set(spine, group)
    }
    return [...groups]
      .sort(([a], [b]) => a - b)
      .map(([spine, entries]) => ({
        spine,
        label: labels.get(spine) ?? '',
        highlights: entries.sort((a, b) => a.character - b.character)
      }))
  })

  function dateLabel(date: number) {
    const label = relativeDate(date)
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
</script>

<div class="my-2">
  {#if highlights.length === 0}
    <div class="flex h-[80vh] flex-col items-center justify-center gap-2 py-6 text-muted-foreground">
      <Highlighter class="size-4" />
      <span class="text-xs">No Highlights</span>
    </div>
  {:else}
    {#each sections as section (section.spine)}
      <h3 class="my-2 px-2 text-sm font-semibold">{section.label}</h3>
      <ul>
        {#each section.highlights as highlight (highlight.id)}
          <li class="px-1.5">
            <Button
              class="flex w-full flex-col items-start p-2 text-left"
              variant="glass"
              onclick={() => onJump(highlight)}
            >
              <div class="flex w-full">
                <span
                  class="mt-1 mr-1 size-3 shrink-0 rounded-full"
                  style:background-color={`rgba(${highlightColors[highlight.color].join(',')}, 0.35)`}
                >
                </span>
                <span class="text-sm">
                  {(highlight.textFurigana ?? highlight.text).trim()}
                </span>
                <Button
                  variant="glass"
                  class="ml-auto size-6 shrink-0 hover:text-destructive!"
                  title="Delete"
                  onclick={() => onDelete(highlight)}
                >
                  <Trash2 class="size-3.5" />
                </Button>
              </div>
              <div class="mt-1 flex w-full justify-between text-xs text-muted-foreground">
                <span>{dateLabel(highlight.createdAt)}</span>
                <span>{positionLabel(highlight.character)}</span>
              </div>
            </Button>
          </li>
        {/each}
      </ul>
    {/each}
  {/if}
</div>
