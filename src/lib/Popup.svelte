<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { Check, Pause, Play, RotateCcw, StepForward } from '@lucide/svelte'
  import { ContextMenu, ContextMenuItem } from './components/contextmenu'
  import { prefersReducedMotion } from 'svelte/motion'
  import { scale as popupScale } from 'svelte/transition'
  import type {
    FontInfo,
    KanjiResponse,
    LookupEntry,
    LookupResponse,
    MineContent,
    PopupAnkiConfig,
    SelectionRect
  } from './types'
  import type { DictConfig } from './dictConfig.svelte'
  import { hotkeyConfig, type ClickLookup } from './hotkeyConfig.svelte'
  import type { PopupPlacement } from './popupLayout'
  import { schemeUrl } from './scheme'
  import { chromeTheme, resolvedScheme } from './theme.svelte'
  import { ankiQueue } from './ankiQueue'
  import Button from './components/Button.svelte'

  let {
    entries,
    styles,
    fonts,
    anki,
    dict,
    scale,
    actionBar,
    scanModifier,
    scanDelay,
    clickLookup,
    disableTransparency,
    fill = false,
    hasChild,
    placement,
    zIndex,
    searchText = '',
    searchTextSize = 22,
    sasayaki = null,
    readerHotkeys = [],
    onReaderHotkey,
    onRedirect,
    onKanjiRedirect,
    onSelected,
    onPress,
    onClose,
    onHover,
    onMine,
    onDuplicateCheck,
    onShowNotes
  }: {
    entries: LookupEntry[]
    styles: Record<string, string>
    fonts: FontInfo[]
    anki: PopupAnkiConfig | null
    dict: DictConfig
    scale: number
    actionBar: boolean
    scanModifier: string
    scanDelay: number
    clickLookup: ClickLookup
    disableTransparency: boolean
    fill?: boolean
    hasChild: boolean
    placement?: PopupPlacement
    zIndex?: number
    searchText?: string
    searchTextSize?: number
    sasayaki?: {
      playing: boolean
      onReplay: () => void
      onToggle: () => void
      onResume: () => void
    } | null
    readerHotkeys?: string[]
    onReaderHotkey?: (key: string, repeat: boolean) => void
    onRedirect: (query: string) => Promise<LookupResponse>
    onKanjiRedirect: (character: string) => Promise<KanjiResponse | null>
    onPress: () => void
    onClose: () => void
    onHover: (over: boolean) => void
    onSelected: (
      text: string,
      sentence: string | null,
      clozeOffset: number | null,
      rect: SelectionRect | null
    ) => Promise<number | null>
    onMine: (content: MineContent) => Promise<boolean>
    onDuplicateCheck: (fields: Record<string, string>) => Promise<boolean[]>
    onShowNotes: (fields: Record<string, string>) => void
  } = $props()

  let iframeEl: HTMLIFrameElement
  let channelReady = $state(false)
  const ankiOwner = {}

  function send(msg: unknown) {
    iframeEl?.contentWindow?.postMessage(msg, '*')
  }

  export function entryAction(action: 'mine' | 'audio' | 'previous' | 'next', slotIndex = 0) {
    send({ hoshi: 'entry-action', action, slotIndex })
  }

  function popupConfig() {
    return {
      scale,
      actionBar,
      showClose: !fill,
      colorScheme: resolvedScheme(),
      backdropBlur: !disableTransparency,
      scanModifier,
      scanDelay,
      clickLookup,
      readerHotkeys: [...readerHotkeys],
      entryScrollModifier: hotkeyConfig.entryScrollModifier,
      fonts: fonts.map(font => ({
        name: font.name,
        url: schemeUrl('book', `__hoshi/Fonts/${encodeURIComponent(font.fileName)}`)
      }))
    }
  }

  let menuTrigger = $state<HTMLDivElement | null>(null)
  let menuOpen = $state(false)
  let audioMenu = $state.raw<{ entryIndex: number; names: string[]; selected: number }>()

  function showAudioMenu(menu: NonNullable<typeof audioMenu> & { x: number; y: number }) {
    audioMenu = menu
    const frame = iframeEl.getBoundingClientRect()
    // Forward the iframe's context click to the menu in the parent viewport.
    menuTrigger?.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: frame.left + menu.x,
        clientY: frame.top + menu.y
      })
    )
  }

  function onMessage(e: MessageEvent) {
    if (!iframeEl || e.source !== iframeEl.contentWindow) return
    const m = e.data
    switch (m?.hoshi) {
      case 'reader-hotkey':
        onReaderHotkey?.(m.key, m.repeat)
        break
      case 'popup-ready':
        channelReady = true
        send({ hoshi: 'ack' })
        break
      case 'popup-redirect':
        onRedirect(m.query).then(r =>
          send({
            hoshi: 'redirect-result',
            id: m.id,
            count: r.entries.length,
            entries: r.entries,
            styles: r.styles
          })
        )
        break
      case 'audio-menu':
        showAudioMenu(m)
        break
      case 'popup-kanji':
        onKanjiRedirect(m.character).then(result => send({ hoshi: 'kanji-result', id: m.id, result }))
        break
      case 'popup-selected': {
        const frame = iframeEl.getBoundingClientRect()
        const container = iframeEl.parentElement!.getBoundingClientRect()
        const rect = m.rect && {
          ...m.rect,
          x: m.rect.x + frame.left - container.left,
          y: m.rect.y + frame.top - container.top
        }
        onSelected(m.text, m.sentence, m.clozeOffset, rect).then(count => {
          if (count) send({ hoshi: 'highlight', count })
        })
        break
      }
      case 'mine': {
        const mine = onMine
        ankiQueue
          .enqueue(ankiOwner, () => mine(m.content), true)
          .then(
            result => send({ hoshi: 'mine-result', id: m.id, result }),
            error => send({ hoshi: 'mine-result', id: m.id, error: String(error) })
          )
        break
      }
      case 'dupecheck-reset':
        ankiQueue.cancelChecks(ankiOwner)
        break
      case 'dupecheck':
        ankiQueue
          .enqueue(ankiOwner, () => onDuplicateCheck(m.fields))
          .then(
            result => send({ hoshi: 'dupecheck-result', id: m.id, result }),
            error => send({ hoshi: 'dupecheck-result', id: m.id, error: String(error) })
          )
        break
      case 'show-notes':
        onShowNotes(m.fields)
        break
      case 'open-link':
        invoke('open_external', { url: m.url })
        break
      case 'popup-press':
        onPress()
        break
      case 'popup-close':
        onClose()
        break
    }
  }

  $effect(() => {
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      ankiQueue.cancelChecks(ankiOwner)
    }
  })

  $effect(() => {
    if (!channelReady) return
    send({ hoshi: 'popup-config', popup: popupConfig() })
  })

  let lastShown: LookupEntry[] | null = null
  $effect(() => {
    if (!channelReady || entries === lastShown || (!entries.length && !fill)) return
    menuOpen = false
    lastShown = entries
    send({
      hoshi: 'show',
      entries: $state.snapshot(entries),
      styles: $state.snapshot(styles),
      anki: anki ? $state.snapshot(anki) : null,
      dict: $state.snapshot(dict),
      popup: popupConfig()
    })
  })

  $effect(() => {
    if (!hasChild) send({ hoshi: 'clear-selection' })
  })

  $effect(() => {
    if (!channelReady || !fill) return
    send({ hoshi: 'search-text', text: searchText, size: searchTextSize })
  })
</script>

<div
  transition:popupScale|global={{ start: 0.9, duration: fill || prefersReducedMotion.current ? 0 : 180 }}
  data-theme={chromeTheme(false)}
  role="presentation"
  onmouseenter={() => onHover(true)}
  onmouseleave={() => menuOpen || onHover(false)}
  class={[
    fill
      ? 'flex h-full w-full flex-col overflow-hidden'
      : 'fixed flex flex-col overflow-hidden rounded-xl border border-border text-popover-foreground shadow',
    disableTransparency ? 'bg-background' : 'bg-glass backdrop-blur-sm'
  ]}
  style={fill
    ? ''
    : `left:${placement?.left}px; top:${placement?.top}px; width:${placement?.width}px; height:${placement?.height}px; z-index:${zIndex}`}
>
  {#if sasayaki}
    <div class="flex shrink-0 items-center justify-center gap-2 border-b border-muted-foreground-glass py-1">
      <Button variant="glass" class="size-7" onclick={sasayaki.onReplay}>
        <RotateCcw class="size-4" />
      </Button>
      <Button variant="glass" class="size-7" onclick={sasayaki.onToggle}>
        {#if sasayaki.playing}
          <Pause class="size-4" />
        {:else}
          <Play class="size-4" />
        {/if}
      </Button>
      <Button variant="glass" class="size-7" onclick={sasayaki.onResume}>
        <StepForward class="size-4" />
      </Button>
    </div>
  {/if}
  <iframe
    bind:this={iframeEl}
    src="/popup/popup.html"
    title=""
    class={['min-h-0 w-full flex-1 border-0 bg-transparent', { invisible: !channelReady }]}
  ></iframe>
</div>

{#if menuOpen}
  <div class="fixed inset-0 z-59" aria-hidden="true"></div>
{/if}

<ContextMenu
  bind:open={menuOpen}
  class="z-60 flex max-h-[min(20rem,var(--bits-context-menu-content-available-height))] max-w-(--bits-context-menu-content-available-width) min-w-48 origin-(--bits-context-menu-content-transform-origin) flex-col overflow-clip outline-none select-none data-[state=closed]:pointer-events-none sm:max-h-[min(30rem,var(--bits-context-menu-content-available-height))]"
  contentProps={{
    'data-theme': chromeTheme(false),
    collisionPadding: 8,
    onkeydown: event => {
      event.stopPropagation()
      if (event.key === 'Escape') menuOpen = false
    }
  }}
>
  {#snippet trigger({ props })}
    <div {...props} bind:this={menuTrigger} hidden></div>
  {/snippet}

  {#if audioMenu}
    {@const { entryIndex, names, selected } = audioMenu}
    <div class="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain">
      {#each names as name, index (index)}
        <ContextMenuItem
          class="min-h-8 gap-2 outline-none data-highlighted:bg-muted-foreground/20"
          onSelect={() => send({ hoshi: 'play-audio', entryIndex, sourceIndex: index })}
        >
          <span tabindex="-1" class="min-w-0 flex-1 truncate">{name}</span>
          {#if selected === index}
            <Check class="size-4 shrink-0" aria-label="Current recording" />
          {/if}
        </ContextMenuItem>
      {/each}
    </div>
  {/if}
</ContextMenu>
