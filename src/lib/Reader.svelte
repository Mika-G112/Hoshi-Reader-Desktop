<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { open } from '@tauri-apps/plugin-dialog'
  import {
    ArrowRightToLine,
    AudioLines,
    Bolt,
    Captions,
    ChartLine,
    ChevronLeft,
    ChevronRight,
    Copy,
    FastForward,
    Highlighter,
    Images,
    List,
    Maximize,
    Minimize,
    Pause,
    Play,
    Redo2,
    Rewind,
    RotateCcw,
    RotateCw,
    Search,
    Settings2,
    Timer,
    TimerOff,
    Undo2,
    Upload,
    Volume1,
    Volume2,
    VolumeX
  } from '@lucide/svelte'
  import Popup from './Popup.svelte'
  import WindowsTitlebar from './WindowsTitlebar.svelte'
  import GalleryDialog from './GalleryDialog.svelte'
  import StatsDialog from './StatsDialog.svelte'
  import BookSearch from './BookSearch.svelte'
  import HighlightList from './HighlightList.svelte'
  import { highlightColors, type BookHighlight } from './highlights'
  import { isChromium, isMac } from './platform'
  import { schemeUrl } from './scheme'
  import { readerConfig } from './readerConfig.svelte'
  import Appearance from './Appearance.svelte'
  import SasayakiSettings from './SasayakiSettings.svelte'
  import { infoColor, readerBackground, readerTextColor, resolvedScheme } from './theme.svelte'
  import { sasayakiConfig } from './sasayakiConfig.svelte'
  import { SasayakiPlayer } from './sasayakiPlayer.svelte'
  import MatchDialog from './MatchDialog.svelte'
  import { dictConfig, frequencySortDictionary } from './dictConfig.svelte'
  import { hotkeyConfig, keyboardHotkey, readerHotkeys } from './hotkeyConfig.svelte'
  import { statsConfig } from './statsConfig.svelte'
  import { syncConfig } from './syncConfig.svelte'
  import { StatsTracker } from './statsTracker.svelte'
  import { formatNumber, readingSpeed } from './statsModel.svelte'
  import { setPresence } from './discordPresence'
  import { discordConfig } from './discordConfig.svelte'
  import { calculatePopupLayout, type PopupPlacement } from './popupLayout'
  import { cursorExitHider } from './popupHover'
  import type {
    BookInfo,
    BookMetadata,
    Bookmark,
    BookSearchResult,
    FontInfo,
    ImagePage,
    KanjiResponse,
    LookupEntry,
    LookupResponse,
    MineContent,
    PopupAnkiConfig,
    SasayakiMatch,
    SyncBook,
    SelectionRect,
    TocItem
  } from './types'
  import Button from './components/Button.svelte'
  import Slider from './components/Slider.svelte'
  import SliderInput from './components/SliderInput.svelte'
  import { Collapsible } from 'bits-ui'
  import TypingLoading from './components/TypingLoading.svelte'
  import Popover from './components/Popover.svelte'
  import Tooltip from './components/Tooltip.svelte'
  import { ContextMenu, ContextMenuItem, ContextMenuSub } from './components/contextmenu'

  let {
    id,
    folder,
    title,
    spine,
    toc,
    cover,
    savedHighlights,
    bookInfo,
    bookmark,
    completed,
    skipSyncOnOpen,
    onClose
  }: {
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
    onClose: () => void
  } = $props()

  type ReaderPanel = 'Chapters' | 'Search' | 'Highlights' | 'Appearance' | 'Sasayaki'

  const syncKey = $derived(folder.normalize('NFC'))
  const vertical = $derived(readerConfig.verticalWriting)
  const continuous = $derived(readerConfig.continuousMode)
  const readerBg = $derived(readerBackground())
  const readerText = $derived(readerTextColor())
  const readerInfo = $derived(infoColor())
  const sasayakiTextColor = $derived(
    resolvedScheme() === 'dark' ? sasayakiConfig.sasayakiDarkTextColor : sasayakiConfig.sasayakiTextColor
  )
  const sasayakiBackgroundColor = $derived(
    sasayakiConfig.sasayakiHighlightStyle !== 'Background'
      ? '#00000000'
      : resolvedScheme() === 'dark'
        ? sasayakiConfig.sasayakiDarkBackgroundColor
        : sasayakiConfig.sasayakiBackgroundColor
  )
  const sasayakiUnderlineColor = $derived(
    sasayakiConfig.sasayakiHighlightStyle !== 'Underline'
      ? '#00000000'
      : resolvedScheme() === 'dark'
        ? sasayakiConfig.sasayakiDarkUnderlineColor
        : sasayakiConfig.sasayakiUnderlineColor
  )

  let index = $state((() => bookmark?.chapterIndex ?? 0)())
  let progress = $state((() => bookmark?.progress ?? 0)())

  let loading = $state(true)
  let initialized = $state(false)
  let bookDeleted = false
  let applyingBookmark = false
  let fullscreen = $state(false)

  const readerPanels = [
    { value: 'Chapters', icon: List },
    { value: 'Appearance', icon: Settings2 },
    { value: 'Search', icon: Search },
    { value: 'Highlights', icon: Highlighter },
    { value: 'Sasayaki', icon: AudioLines }
  ] as const
  let readerPanel = $state<ReaderPanel | null>(null)
  const visibleReaderPanels = $derived(readerPanels.filter(({ value }) => value !== 'Sasayaki' || sasayaki))
  let displayedPanel = $state<ReaderPanel | null>(null)
  const leaving = $derived(displayedPanel !== null && displayedPanel !== readerPanel)

  let wasPaused = $state(false)
  let pressHeld = false
  let pressLookup: Promise<void> | null = null
  let showBar = $state(true)
  let showSasayakiSettings = $state(false)
  let rateOpen = $state(false)
  let volumeOpen = $state(false)

  let contentHeight = $state(0)
  let jumpPanel = $state<ReaderPanel | null>(null)
  let jumpHeight = $derived(jumpPanel !== null && jumpPanel === readerPanel)
  const panelHeights = {
    Chapters: '90vh',
    Search: '90vh',
    Highlights: '90vh'
  }

  function measurePanel(root: HTMLDivElement) {
    const panel = displayedPanel
    if (panel !== 'Appearance' && panel !== 'Sasayaki') return
    const node = root.querySelector<HTMLElement>(`[data-panel="${panel}"] > [data-measure]`)
    if (!node) return

    let previousHeight = node.offsetHeight
    contentHeight = previousHeight
    jumpPanel = null

    const observer = new ResizeObserver(() => {
      const height = node.offsetHeight
      if (height === previousHeight) return
      previousHeight = height
      jumpPanel = panel
      contentHeight = height
    })

    observer.observe(node, { box: 'border-box' })
    return () => {
      observer.disconnect()
      jumpPanel = null
    }
  }

  const menuVisible = $derived(initialized && (showBar || readerPanel !== null))

  $effect(() => {
    if (!menuVisible || !transportVisible) {
      rateOpen = false
      volumeOpen = false
    }
  })

  const menuHeight = $derived.by(() => {
    const panel = displayedPanel

    if (!readerPanel || !panel) return '44px'
    if (panel === 'Sasayaki' && !sasayaki) return '44px'
    if (panel === 'Appearance' || panel === 'Sasayaki') {
      return `min(${44.5 + contentHeight}px, calc(100vh - 2rem))`
    }

    return panelHeights[panel]
  })

  let contentEl: HTMLDivElement
  let pendingFragment: string | null = null
  let frameWidth = $state(0)
  let frameHeight = $state(0)
  const spreadGap = 48
  const spreadMode = $derived(
    readerConfig.spreadLayout && !readerConfig.paragraphMode && !continuous && frameWidth > frameHeight
  )

  const imagePages = $derived(
    new Map(Object.entries(bookInfo.imagePages ?? {}).map(([spineIndex, page]) => [Number(spineIndex), page]))
  )
  const secondSides = $derived(secondSidePages(imagePages, spine.length))
  const pairedSpines = $derived(
    new Set(
      [...secondSides].filter(
        spineIndex =>
          spineIndex > 0 && imagePages.get(spineIndex - 1)?.wide === false && !secondSides.has(spineIndex - 1)
      )
    )
  )

  function spreadSides(pages: Map<number, ImagePage>, count: number, insideCover: boolean) {
    const second = new Set<number>()
    let emptySides = 0
    let isSecond = true
    for (let spineIndex = 0; spineIndex < count; spineIndex++) {
      const page = pages.get(spineIndex)
      if (!page) break
      if (spineIndex === 1 && insideCover) isSecond = false
      if (page.wide && isSecond && spineIndex > 0) emptySides += 1
      if (!page.wide && isSecond) second.add(spineIndex)
      isSecond = spineIndex === 0 || (!page.wide && !isSecond)
    }
    return { second, emptySides }
  }

  function secondSidePages(pages: Map<number, ImagePage>, count: number) {
    const pageOne = spreadSides(pages, count, false)
    const insideCover = spreadSides(pages, count, true)
    return pages.get(1)?.blank || insideCover.emptySides < pageOne.emptySides ? insideCover.second : pageOne.second
  }

  function spineAfter(spineIndex: number) {
    return spineIndex + (spreadMode && pairedSpines.has(spineIndex + 1) ? 2 : 1)
  }

  function spineBefore(spineIndex: number) {
    return spineIndex - (spreadMode && pairedSpines.has(spineIndex - 1) ? 2 : 1)
  }

  function imageQuery(spineIndex: number) {
    const pair = pairedSpines.has(spineIndex + 1) ? imagePages.get(spineIndex + 1)?.path : null
    return (
      `&is2=${secondSides.has(spineIndex) ? 1 : 0}` +
      (pair ? `&pair=${encodeURIComponent(schemeUrl('book', `${id}/${encodeURI(pair)}`))}` : '')
    )
  }

  function spreadAt(spineIndex: number) {
    return spreadMode && (bookInfo.chapterInfo[spine[spineIndex]]?.chapterCount !== 0 || imagePages.has(spineIndex))
  }

  function spreadInset(spread: boolean) {
    if (!spread) return 0
    const padding = (frameWidth * readerConfig.horizontalPadding) / 200
    const maxWidthInset = readerConfig.maxWidth ? (frameWidth - spreadGap) / 2 - readerConfig.maxWidth : 0
    return Math.round(Math.max(padding, maxWidthInset)) - spreadGap / 2
  }

  function frameStyle(inset: number) {
    return `left: ${inset}px; width: calc(100% - ${2 * inset}px); height: ${vertical && !isChromium && !continuous ? `calc(100% + ${readerConfig.fontSize}px)` : '100%'}`
  }

  const spread = $derived(spreadAt(index))
  const frameInset = $derived(spreadInset(spread))

  function layoutQuery(spread: boolean) {
    const mode = vertical ? 'vertical' : 'horizontal'
    return (
      `mode=${mode}&fs=${readerConfig.fontSize}&hp=${readerConfig.horizontalPadding}&vp=${readerConfig.verticalPadding}&mw=${readerConfig.maxWidth}&mh=${readerConfig.maxHeight}` +
      `&j=${readerConfig.justifyText ? 1 : 0}&apb=${readerConfig.avoidPageBreak ? 1 : 0}` +
      `&adv=${readerConfig.layoutAdvanced ? 1 : 0}&lh=${readerConfig.lineHeight}` +
      `&cs=${readerConfig.characterSpacing}&ps=${readerConfig.paragraphSpacing}` +
      `&fm=${readerConfig.furiganaMode}&bi=${readerConfig.blurImages ? 1 : 0}` +
      `&pm=${readerConfig.paragraphMode ? 1 : 0}&spp=${readerConfig.maxSentencesPerPage}&sd=${readerConfig.splitDialogue ? 1 : 0}&ct=${readerConfig.paragraphCenterText ? 1 : 0}` +
      `&font=${encodeURIComponent(readerConfig.selectedFont)}&fw=${readerConfig.fontWeights[readerConfig.selectedFont] ?? ''}` +
      `&ffile=${encodeURIComponent(readerConfig.selectedFontFile)}&sp=${spread ? spreadGap : 0}`
    )
  }

  function frameSrc() {
    const href = continuous ? '__continuous.html' : encodeURI(spine[index])
    return schemeUrl(
      'book',
      `${id}/${href}?${layoutQuery(spread)}${continuous ? '' : imageQuery(index)}` +
        `&dw=${hotkeyConfig.disableReaderWheel ? 1 : 0}` +
        `&ta=${readerConfig.textAnimation ? 1 : 0}&ts=${readerConfig.textSpeed}&ca=${readerConfig.clickToAdvance ? 1 : 0}` +
        `&sl=${dictConfig.scanLength}&snj=${dictConfig.scanNonJapaneseText ? 1 : 0}` +
        `&mod=${encodeURIComponent(hotkeyConfig.scanModifier)}&cl=${hotkeyConfig.clickLookup}` +
        `&sdl=${hotkeyConfig.scanDelay}&cz=${hotkeyConfig.pageClickZone}` +
        `&tc=${readerText ? readerText.slice(1) : ''}` +
        `&stc=${encodeURIComponent(sasayakiTextColor)}&sbc=${encodeURIComponent(sasayakiBackgroundColor)}` +
        `&suc=${encodeURIComponent(sasayakiUnderlineColor)}&sut=${sasayakiConfig.sasayakiUnderlineThickness}`
    )
  }

  const sasayaki = (() =>
    sasayakiConfig.enableSasayaki
      ? new SasayakiPlayer(
          id,
          {
            highlightCue: (cueId, reveal) => postToFrame({ hoshi: 'sasayaki-highlight', id: cueId, reveal }),
            clearCue: () => postToFrame({ hoshi: 'sasayaki-clear' }),
            scrollToImage: (chapterIndex, imageIndex) =>
              postToFrame({ hoshi: 'sasayaki-image', spine: chapterIndex, index: imageIndex })
          },
          chapterIndex => navigateTo(chapterIndex, sasayakiCueProgress(chapterIndex) ?? 0),
          chapterIndex => continuous || chapterIndex === index,
          {
            title,
            cover: cover ? schemeUrl('cover', id) : null,
            chapter: cue => {
              const character = (bookInfo.chapterInfo[spine[cue.chapterIndex]]?.currentTotal ?? 0) + cue.start
              return toc.findLast(item => (chapterChars(item) ?? Infinity) <= character)?.label ?? null
            }
          }
        )
      : null)()

  let matchDialogOpen = $state(false)

  async function onMatched() {
    if (!sasayaki) return
    sasayaki.teardown()
    await sasayaki.load()
    pushFrame()
  }

  function sasayakiCueProgress(chapterIndex: number): number | null {
    const cue = sasayaki?.pendingCue
    if (!cue || cue.chapterIndex !== chapterIndex) return null
    const info = bookInfo.chapterInfo[spine[chapterIndex]]
    if (!info || info.chapterCount <= 0) return null
    return cue.start / info.chapterCount
  }

  function formatTime(seconds: number): string {
    const total = Math.floor(seconds)
    return [total / 3600, (total % 3600) / 60, total % 60]
      .map(part => String(Math.floor(part)).padStart(2, '0'))
      .join(':')
  }

  async function loadSasayakiAudio() {
    const result = await open({
      filters: [{ name: 'Audio', extensions: ['mp3', 'm4b', 'mp4'] }]
    })
    if (!result || !sasayaki) return
    await sasayaki.importAudio(result)
  }

  const syncOnOpen = syncConfig.enableSync

  const blankSrc = 'about:blank'

  let frameSeq = 0
  let frames = $state<{ key: number; src: string }[]>([{ key: 0, src: syncOnOpen || sasayaki ? blankSrc : frameSrc() }])
  const frameEls = new Map<number, HTMLIFrameElement>()
  const frameWheelAt = new Map<number, number>()
  let frameCleanupTimer = 0
  let frameHovered = $state(false)

  $effect(() => {
    invoke('set_sideways_wheel', {
      enable: frameHovered && continuous && vertical && !hotkeyConfig.disableReaderWheel
    })
  })

  function frameRef(el: HTMLIFrameElement, key: number) {
    frameEls.set(key, el)
    return {
      destroy() {
        frameEls.delete(key)
        frameWheelAt.delete(key)
      }
    }
  }

  function activeEl() {
    const frame = frames[frames.length - 1]
    return frame ? frameEls.get(frame.key) : undefined
  }

  function cleanupFrames() {
    const now = performance.now()
    const keep = frames.filter((frame, i) => i === frames.length - 1 || now - (frameWheelAt.get(frame.key) ?? 0) < 600)
    if (keep.length !== frames.length) frames = keep
    if (frames.length > 1) scheduleFrameCleanup()
  }

  function scheduleFrameCleanup() {
    clearTimeout(frameCleanupTimer)
    frameCleanupTimer = window.setTimeout(cleanupFrames, 700)
  }

  function pushFrame() {
    currentPage = null
    sasayaki?.prepareTransition()
    loading = true
    frames = [...frames, { key: ++frameSeq, src: frameSrc() }]
    scheduleFrameCleanup()
  }

  let frozen = $state<{ w: number; h: number } | null>(null)
  let resizing = $state(false)
  let settleTimer = 0

  let pagesFrame = $state<HTMLIFrameElement>()
  let pagesSrc = $state<string | null>(null)
  let pagesSpread = $state(false)
  let pagesRun = 0
  let measuredStarts: number[][] = []
  let pageStarts = $state.raw<number[]>([])
  let spineFirstPages = $state.raw<number[]>([])
  let currentPage = $state<number | null>(null)

  const showPages = $derived(!continuous && readerConfig.progressCount === 'Pages')
  const topProgress = $derived(spreadMode && readerConfig.spreadTopProgress)
  const measuresPages = $derived(showPages || (topProgress && readerConfig.progressCount === 'Characters'))
  const layout = $derived(`${layoutQuery(spreadMode)}&w=${frameWidth}&h=${frameHeight}&ip=2`)

  function updatePages(starts: number[][]) {
    const all: number[] = []
    const firstPages: number[] = []
    starts.forEach((spineStarts, spineIndex) => {
      firstPages.push(all.length)
      const spineStart = bookInfo.chapterInfo[spine[spineIndex]]?.currentTotal ?? 0
      for (const start of spineStarts) all.push(spineStart + start)
    })
    spineFirstPages = firstPages
    pageStarts = all
  }

  function measureSpine() {
    const spineIndex = measuredStarts.length
    if (spreadMode && pairedSpines.has(spineIndex)) {
      onSpineMeasured([])
      return
    }
    pagesSpread = spreadAt(spineIndex)
    pagesSrc = schemeUrl(
      'book',
      `${id}/${encodeURI(spine[spineIndex])}?${layoutQuery(pagesSpread)}${imageQuery(spineIndex)}&pages=${++pagesRun}`
    )
  }

  function onSpineMeasured(starts: number[]) {
    measuredStarts.push(starts)
    if (measuredStarts.length < spine.length) {
      measureSpine()
      return
    }
    invoke('save_pages', { id, pages: { layout, pageStarts: measuredStarts } })
    updatePages(measuredStarts)
    pagesSrc = null
  }

  $effect(() => {
    if (!measuresPages || resizing || !frameWidth || !frameHeight) return
    const key = layout
    let cancelled = false
    invoke<{ layout: unknown; pageStarts: number[][] } | null>('load_pages', { id }).then(cache => {
      if (cancelled) return
      if (cache?.layout === key) {
        updatePages(cache.pageStarts)
      } else {
        measuredStarts = []
        measureSpine()
      }
    })
    return () => {
      cancelled = true
      pagesRun++
      pagesSrc = null
      updatePages([])
    }
  })

  function pageAt(character: number, spineIndex: number) {
    const firstPage = spineFirstPages[spineIndex]
    const endPage = spineFirstPages[spineIndex + 1] ?? pageStarts.length
    for (let page = endPage - 1; page > firstPage; page--) {
      if (pageStarts[page] <= character) return page
    }
    return firstPage
  }

  function positionLabel(character: number, spineIndex?: number) {
    spineIndex ??= resolveCharacterPosition(character)?.spineIndex
    if (!showPages || !pageStarts.length || spineIndex === undefined) return String(character)
    return String(pageAt(character, spineIndex) + 1)
  }

  type PopupInstance = {
    id: string
    entries: LookupEntry[]
    styles: Record<string, string>
    placement: PopupPlacement
    anchor: SelectionRect | null
    anchorVertical: boolean
    sasayakiCue: SasayakiMatch | null
    sasayakiCueOffset: number | null
    sentence: string
    clozeOffset: number | null
  }

  let lookupSeq = 0
  let popups = $state<PopupInstance[]>([])
  let popupViews = $state<Popup[]>([])
  let popupAnki = $state<PopupAnkiConfig | null>(null)
  const hider = cursorExitHider(closePopups)

  function postToFrame(message: unknown) {
    activeEl()?.contentWindow?.postMessage(message, '*')
  }

  function toggleFullscreen() {
    fullscreen = !fullscreen
    getCurrentWindow().setFullscreen(fullscreen)
  }

  function resumeAfterPopups() {
    if (popups.length || pressHeld) return
    if (wasPaused && sasayaki && !sasayaki.isPlaying) sasayaki.togglePlayback()
    wasPaused = false
  }

  async function releasePress() {
    const lookup = pressLookup
    await lookup
    if (pressLookup !== lookup) return
    pressHeld = false
    resumeAfterPopups()
  }

  function toggleSasayakiPlayback() {
    if (wasPaused) wasPaused = false
    else sasayaki?.togglePlayback()
  }

  function closePopups(keep = 0, clearSelection = true) {
    lookupSeq++
    if (popups.length <= keep) return
    popups = popups.slice(0, keep)
    if (!popups.length && clearSelection) postToFrame({ hoshi: 'clear-selection' })
    resumeAfterPopups()
  }

  function relayoutPopups() {
    if (!popups.length) return
    popups = popups.map(p => (p.anchor ? { ...p, placement: placePopup(p.anchor, p.anchorVertical) } : p))
  }

  function placePopup(rect: SelectionRect, popupVertical: boolean): PopupPlacement {
    const area = contentEl.getBoundingClientRect()
    const left = area.left + chromeInsetX
    const top = area.top + chromeInset
    const placement = calculatePopupLayout(
      { ...rect, x: rect.x - left, y: rect.y - top },
      { width: area.width - 2 * chromeInsetX, height: area.height - 2 * chromeInset },
      readerConfig.popupWidth,
      readerConfig.popupHeight,
      popupVertical
    )
    return { ...placement, left: placement.left + left, top: placement.top + top }
  }

  async function openLookup(
    text: string,
    rect: SelectionRect | null,
    normalizedOffset: number | null = null,
    sentence: string = '',
    offset: number | null = null,
    chapterIndex: number = index
  ) {
    hider.cancel()
    const seq = ++lookupSeq
    const response = await lookup(text)
    if (seq !== lookupSeq || !response.entries.length) return
    popupAnki = await invoke<PopupAnkiConfig>('anki_config')
    if (seq !== lookupSeq) return
    let placement = popups[0]?.placement ?? { left: 0, top: 0, width: 0, height: 0 }
    let anchor = popups[0]?.anchor ?? null
    let anchorVertical = popups[0]?.anchorVertical ?? vertical
    const el = activeEl()
    if (rect && el) {
      el.focus()
      const frame = el.getBoundingClientRect()
      anchor = {
        x: frame.left + rect.x,
        y: frame.top + rect.y,
        width: rect.width,
        height: rect.height
      }
      anchorVertical = vertical
      placement = placePopup(anchor, anchorVertical)
    }
    const cue =
      sasayaki?.hasAudio && normalizedOffset !== null ? sasayaki.findCue(chapterIndex, normalizedOffset) : null
    popups = [
      {
        id: popups[0]?.id ?? crypto.randomUUID(),
        entries: response.entries,
        styles: response.styles,
        placement,
        anchor,
        anchorVertical,
        sasayakiCue: cue,
        sasayakiCueOffset: cue && normalizedOffset !== null ? normalizedOffset - cue.start : null,
        sentence,
        clozeOffset: offset
      }
    ]
    if (sasayaki?.isPlaying) {
      if (sasayakiConfig.sasayakiAutoPause) {
        sasayaki.togglePlayback()
        wasPaused = true
      } else {
        wasPaused = false
      }
    }
    const matched = response.entries[0].matched
    postToFrame({ hoshi: 'highlight', count: [...matched].length })
  }

  async function popupLookup(
    index: number,
    text: string,
    sentence: string | null,
    offset: number | null,
    rect: SelectionRect | null
  ): Promise<number | null> {
    hider.cancel()
    const seq = ++lookupSeq
    const response = await lookup(text)
    if (seq !== lookupSeq || !response.entries.length) return null
    popupAnki = await invoke<PopupAnkiConfig>('anki_config')
    if (seq !== lookupSeq) return null
    const base = popups[index].placement
    const screenRect = rect
      ? { x: base.left + rect.x, y: base.top + rect.y, width: rect.width, height: rect.height }
      : { x: base.left, y: base.top, width: base.width, height: 0 }
    const placement = placePopup(screenRect, false)
    popups = [
      ...popups.slice(0, index + 1),
      {
        id: popups[index + 1]?.id ?? crypto.randomUUID(),
        entries: response.entries,
        styles: response.styles,
        placement,
        anchor: screenRect,
        anchorVertical: false,
        sasayakiCue: null,
        sasayakiCueOffset: null,
        sentence: sentence ?? popups[index].sentence,
        clozeOffset: sentence !== null ? offset : popups[index].clozeOffset
      }
    ]
    return [...response.entries[0].matched].length
  }

  function lookup(text: string): Promise<LookupResponse> {
    return invoke<LookupResponse>('lookup', {
      text,
      maxResults: dictConfig.maxResults,
      scanLength: dictConfig.scanLength,
      frequencySortOrder: dictConfig.frequencySortOrder,
      frequencySortDictionary: frequencySortDictionary()
    })
  }

  function redirectKanji(character: string): Promise<KanjiResponse | null> {
    return invoke<KanjiResponse | null>('lookup_kanji', { character })
  }

  function mineEntry(content: MineContent, popup: PopupInstance): Promise<boolean> {
    return invoke<boolean>('anki_mine', {
      content,
      context: {
        sentence: popup.sentence,
        clozeOffset: popup.clozeOffset,
        documentTitle: title,
        bookId: id,
        sasayakiCue: popup.sasayakiCue?.id ?? null,
        sasayakiCueText: popup.sasayakiCue?.text ?? null,
        sasayakiCueOffset: popup.sasayakiCueOffset,
        sasayakiAudioFormat: sasayakiConfig.sasayakiAudioFormat
      },
      slotIndex: Number(content.slotIndex) || 0
    })
  }

  function checkDuplicates(fields: Record<string, string>): Promise<boolean[]> {
    return invoke<boolean[]>('anki_check_duplicates', { fields })
  }

  function showNotes(fields: Record<string, string>) {
    invoke('anki_show_notes', { fields, slotIndex: Number(fields.slotIndex) || 0 })
  }

  const chromeInset = 28
  const chromeInsetX = 25
  const speedPresets = [0.75, 1, 1.25, 1.5, 1.75, 2]

  const iframeStyle = $derived(
    frozen ? `left: ${frameInset}px; width: ${frozen.w}px; height: ${frozen.h}px` : frameStyle(frameInset)
  )

  function calculateCharacterProgress(chapterIndex: number, p: number) {
    const ci = bookInfo.chapterInfo[spine[chapterIndex]]
    return ci ? Math.round(ci.currentTotal + ci.chapterCount * p) : 0
  }
  const currentChar = $derived(calculateCharacterProgress(index, progress))

  const pageProgress = $derived.by(() => {
    if (!pageStarts.length) return null
    let page =
      currentPage !== null
        ? spineFirstPages[index] + currentPage
        : progress === 0
          ? spineFirstPages[index]
          : pageAt(currentChar, index)
    if (spread) page -= (page - spineFirstPages[index]) % 2
    const nextPage = spread && page + 1 < (spineFirstPages[index + 1] ?? pageStarts.length) ? page + 2 : null
    const chapterEnd = chapterRange.start + chapterRange.total
    let chapterFirstPage = pageStarts.indexOf(chapterRange.start)
    if (chapterFirstPage < 0)
      chapterFirstPage = Math.max(
        pageStarts.findLastIndex(start => start < chapterRange.start),
        0
      )
    let chapterLastPage =
      chapterEnd === bookInfo.characterCount
        ? pageStarts.length - 1
        : pageStarts.findLastIndex(start => start < chapterEnd)
    if (chapterLastPage < 0) chapterLastPage = chapterFirstPage
    const chapterTotal = chapterLastPage - chapterFirstPage + 1
    const chapterPage = Math.min(Math.max(page - chapterFirstPage + 1, 1), chapterTotal)
    return { page: page + 1, nextPage, total: pageStarts.length, chapterPage, chapterTotal }
  })

  function progressLine(current: number, total: number, pages: [number, number] | null): string {
    const parts: string[] = []
    if (showPages) parts.push(pages ? `${pages[0]} of ${pages[1]}` : '…')
    else if (readerConfig.progressCount !== 'Off') parts.push(`${current} / ${total}`)
    if (readerConfig.showPercentage) {
      const percent = total > 0 ? ((current / total) * 100).toFixed(2) : '0'
      parts.push(`${percent}%`)
    }
    return parts.join(' ')
  }
  const progressText = $derived.by(() => {
    if (topProgress) return ''
    const lines: string[] = []
    if (readerConfig.showProgress) {
      const line = progressLine(
        currentChar,
        bookInfo.characterCount,
        pageProgress && [pageProgress.page, pageProgress.total]
      )
      if (line) lines.push(line)
    }
    if (readerConfig.showChapterProgress) {
      const line = progressLine(
        chapterRange.character,
        chapterRange.total,
        pageProgress && [pageProgress.chapterPage, pageProgress.chapterTotal]
      )
      if (line) lines.push(`(${line})`)
    }
    return lines.join(' ')
  })
  const spreadCorners = $derived.by(() => {
    if (!topProgress) return null
    let corners = ['', '']
    if (readerConfig.progressCount !== 'Off') {
      const label = (page: number) => String(showPages ? page : pageStarts[page - 1])
      corners = pageProgress
        ? [label(pageProgress.page), pageProgress.nextPage ? label(pageProgress.nextPage) : '']
        : ['…', '']
    }
    if (vertical) corners.reverse()
    return {
      left: corners[0],
      right: corners[1],
      title: readerConfig.spreadChapterTitle ? (toc[currentTocIndex]?.label ?? '') : ''
    }
  })

  let playbackPreview = $state<number | null>(null)
  const stats = (() =>
    new StatsTracker(
      folder,
      () => Math.round(statsConfig.statisticsResetTime * 60),
      () => calculateCharacterProgress(index, progress),
      () => applyingBookmark
    ))()
  const transportVisible = $derived(
    sasayakiConfig.enableSasayaki && sasayakiConfig.sasayakiShowControlBar && (sasayaki?.hasAudio ?? false)
  )

  let statsDialogOpen = $state(false)
  let galleryDialogOpen = $state(false)
  let galleryImageUrl = $state<string>()

  stats.loadSessions()
  if (statsConfig.statisticsAutostartMode === 'On' && !(() => completed)()) stats.startTracking()

  async function loadReader(closed: () => boolean) {
    if (syncOnOpen) {
      const book = skipSyncOnOpen
        ? (await invoke<BookMetadata[]>('list_books')).find(book => book.id === id)
        : await invoke<BookMetadata | null>('gdrive_sync_book', { id })
      if (closed() || bookDeleted) return
      if (!book?.epub) {
        closeDeletedBook()
        return
      }
    }
    if (sasayaki) await sasayaki.load()
    if (closed() || bookDeleted) return
    frames = [{ key: 0, src: frameSrc() }]
    stats.resetTrackingBaseline()
  }

  function closeDeletedBook() {
    stats.stopTracking()
    sasayaki?.teardown()
    bookDeleted = true
    onClose()
  }

  function resolveCharacterPosition(characterCount: number) {
    const clamped = Math.min(characterCount, Math.max(bookInfo.characterCount - 1, 0))
    for (const info of Object.values(bookInfo.chapterInfo)) {
      if (info.spineIndex === null || info.chapterCount === 0) continue
      const start = info.currentTotal
      if (clamped >= start && clamped < start + info.chapterCount) {
        return { spineIndex: info.spineIndex, progress: (clamped - start) / info.chapterCount }
      }
    }
    return null
  }

  async function applySyncedState(book: SyncBook, bookmarkChanged: boolean) {
    if (bookmarkChanged) {
      const position = resolveCharacterPosition(book.bookmark!.value.characterCount)
      if (position) {
        applyingBookmark = true
        index = position.spineIndex
        progress = position.progress
        stats.resetTrackingBaseline()
        if (frames[frames.length - 1].src !== blankSrc) {
          closePopups()
          pushFrame()
        }
      }
    }

    const saved = await invoke<BookHighlight[]>('load_highlights', { id })
    if (JSON.stringify(saved) !== JSON.stringify($state.snapshot(highlights))) highlights = saved

    if (book.audiobook && sasayaki) {
      const value = book.audiobook.value
      const playback = sasayaki.playback
      if (
        playback.lastPosition !== value.lastPosition ||
        playback.delay !== value.delay ||
        Math.fround(playback.rate) !== value.rate
      ) {
        await sasayaki.reloadPlayback()
      }
    }

    stats.applySessions(book.sessions)
  }

  async function reloadSyncedMatch() {
    if (!sasayaki) return
    await sasayaki.reloadMatch()
    postToFrame({ hoshi: 'sasayaki-cues', cues: frameCues(sasayaki) })
  }

  function frameCues(player: SasayakiPlayer) {
    if (continuous) {
      return spine.map((_, spineIndex) => player.cues(spineIndex))
    }
    return player.cues(index)
  }

  function frameHighlights() {
    if (continuous) {
      return spine.map((_, spineIndex) => $state.snapshot(chapterHighlights(spineIndex)))
    }
    return $state.snapshot(chapterHighlights())
  }

  $effect(() => {
    const unlisten = [
      listen<{ key: string; book: SyncBook; bookmarkChanged: boolean }>('sync://book-applied', ({ payload }) => {
        if (payload.key === syncKey && !bookDeleted) applySyncedState(payload.book, payload.bookmarkChanged)
      }),
      listen<{ key: string }>('sync://book-replaced', ({ payload }) => {
        if (payload.key === syncKey && !bookDeleted) closeDeletedBook()
      }),
      listen<{ key: string }>('sync://match-changed', ({ payload }) => {
        if (payload.key === syncKey) reloadSyncedMatch()
      })
    ]
    let closed = false
    void Promise.all(unlisten).then(() => {
      if (!closed) return loadReader(() => closed)
    })
    return () => {
      closed = true
      for (const promise of unlisten) promise.then(fn => fn())
    }
  })

  let windowFocused = $state(true)
  let idle = $state(false)
  let lastActivity = Date.now()
  const statsActive = $derived(
    !idle &&
      (windowFocused ||
        !statsConfig.statisticsPauseInBackground ||
        (sasayakiConfig.sasayakiBackgroundStatistics && !!sasayaki?.isPlaying))
  )

  $effect(() => {
    const active = statsActive
    untrack(() => {
      if (active) stats.resume()
      else stats.pause(idle ? lastActivity : undefined)
    })
  })

  $effect(() => {
    const listening = discordConfig.showPlaybackProgress && !!sasayaki?.isPlaying
    const info: string[] = []
    if (stats.isTracking) {
      if (discordConfig.showCharacters) info.push(`${formatNumber(stats.currentSession.charactersRead)}文字`)
      if (discordConfig.showReadingSpeed) info.push(`${formatNumber(readingSpeed(stats.currentSession))}/時`)
    }
    const now = Date.now() / 1000
    const playback = listening && {
      startedAt: Math.round(now - sasayaki!.currentTime / sasayaki!.rate),
      endsAt: sasayaki!.duration
        ? Math.round(now + (sasayaki!.duration - sasayaki!.currentTime) / sasayaki!.rate)
        : undefined
    }
    setPresence({
      details: listening
        ? discordConfig.showTitle
          ? title
          : 'Audiobook'
        : discordConfig.showTitle
          ? `Reading ${title}`
          : 'Reading',
      state: info.join(' · ') || undefined,
      listening,
      ...playback
    })
  })

  function markActivity() {
    lastActivity = Date.now()
    idle = false
  }

  const activityMessages = new Set([
    'mouse-activity',
    'wheel',
    'selected',
    'press',
    'reader-hotkey',
    'scroll',
    'progress',
    'boundary'
  ])
  function isActivity(m: { hoshi?: string; jump?: boolean }) {
    return statsConfig.statisticsPauseWhenIdle && activityMessages.has(m?.hoshi ?? '') && !m.jump
  }

  function onWindowActivity(e: Event) {
    if (e.type !== 'mousemove' || windowFocused) markActivity()
  }

  const trackMouse = $derived(statsConfig.statisticsPauseWhenIdle && windowFocused)

  $effect(() => {
    postToFrame({ hoshi: 'track-mouse', enabled: trackMouse })
  })

  $effect(() => {
    if (!statsConfig.statisticsPauseWhenIdle) return
    markActivity()
    const types = ['keydown', 'pointerdown', 'wheel', 'mousemove']
    for (const type of types) window.addEventListener(type, onWindowActivity, true)
    return () => {
      for (const type of types) window.removeEventListener(type, onWindowActivity, true)
      idle = false
    }
  })

  $effect(() => {
    const unlisten = getCurrentWindow().onFocusChanged(async ({ payload: focused }) => {
      windowFocused = focused
      if (focused) markActivity()
      await tick()
      if (focused) {
        invoke('gdrive_sync_book', { id })
      } else {
        await stats.flushStats()
        invoke('gdrive_sync_now')
      }
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  let trackingStoppedManually = false
  function toggleTracking() {
    if (stats.isTracking) stats.stopTracking()
    else stats.startTracking()
    trackingStoppedManually = !stats.isTracking
  }

  function formatHourMinute(seconds: number): string {
    const total = Math.round(seconds / 60)
    const h = Math.trunc(total / 60)
    const m = total % 60
    return `${h}:${String(m).padStart(2, '0')}`
  }

  const currentChapterCount = $derived.by(() => {
    const ci = bookInfo.chapterInfo[spine[index]]
    return ci ? ci.currentTotal + ci.chapterCount : 0
  })
  const chapterStarts = $derived.by(() => {
    const starts = new Set<number>([0])
    for (const item of toc) {
      const chars = chapterChars(item)
      if (chars !== null) starts.add(chars)
    }
    return [...starts].sort((a, b) => a - b)
  })
  const chapterRange = $derived.by(() => {
    const position = currentChar
    const xhtmlEnd = currentChapterCount
    const at = xhtmlEnd > 0 ? Math.min(position, xhtmlEnd - 1) : position
    let next = chapterStarts.findIndex(s => s > at)
    if (next < 0) next = chapterStarts.length
    const start = chapterStarts[next - 1]
    const end = next < chapterStarts.length ? chapterStarts[next] : bookInfo.characterCount
    return { start, character: position - start, total: end - start }
  })
  const timeToFinishBook = $derived(
    readingSpeed(stats.allTimeTotal) > 0
      ? (bookInfo.characterCount - currentChar) / (readingSpeed(stats.allTimeTotal) / 3600)
      : 0
  )
  const timeToFinishChapter = $derived(
    readingSpeed(stats.allTimeTotal) > 0
      ? (chapterRange.total - chapterRange.character) / (readingSpeed(stats.allTimeTotal) / 3600)
      : 0
  )
  const statsString = $derived.by(() => {
    const parts: string[] = []
    if (readerConfig.showReadingSpeed) parts.push(`${readingSpeed(stats.currentSession)} / h`)
    if (readerConfig.showReadingTime) parts.push(formatHourMinute(stats.currentSession.readingTime))
    return parts.join(' ')
  })

  $effect(() => {
    const timer = setInterval(() => {
      if (statsConfig.statisticsPauseWhenIdle) {
        if (sasayaki?.isPlaying) markActivity()
        else if (Date.now() - lastActivity > statsConfig.statisticsIdleTime * 60_000) idle = true
      }
      if (stats.isTracking && !stats.isPaused) stats.updateStats()
    }, 1000)
    return () => clearInterval(timer)
  })

  function saveBookmark() {
    return invoke('save_bookmark', {
      id,
      chapterIndex: index,
      progress,
      characterCount: calculateCharacterProgress(index, progress)
    })
  }

  $effect(() => {
    const unlisten = getCurrentWindow().onCloseRequested(async event => {
      if (isMac) {
        event.preventDefault()
        onClose()
      } else {
        await stats.stopTracking()
      }
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  function navigateTo(spineIndex: number, p: number, fragment: string | null = null) {
    stats.flushStats()
    if (continuous || (spineIndex === index && !fragment)) {
      index = spineIndex
      progress = p
      saveBookmark()
      postToFrame(
        fragment
          ? { hoshi: 'fragment', spine: spineIndex, fragment }
          : { hoshi: 'restore', spine: spineIndex, progress: p }
      )
      stats.resetTrackingBaseline()
      return
    }
    index = spineIndex
    progress = p
    pendingFragment = fragment
    saveBookmark()
    pushFrame()
    stats.resetTrackingBaseline()
  }

  let backHistory = $state<{ index: number; progress: number }[]>([])
  let forwardHistory = $state<{ index: number; progress: number }[]>([])

  function historyTarget(position?: { index: number; progress: number }) {
    return position
      ? positionLabel(calculateCharacterProgress(position.index, position.progress), position.index)
      : null
  }
  const backTarget = $derived(historyTarget(backHistory.at(-1)))
  const forwardTarget = $derived(historyTarget(forwardHistory.at(-1)))

  function recordPosition() {
    backHistory.push({ index, progress })
    forwardHistory = []
  }

  function navigateBackwards() {
    const target = backHistory.pop()!
    forwardHistory.push({ index, progress })
    closePopups()
    navigateTo(target.index, target.progress)
  }

  function navigateForwards() {
    const target = forwardHistory.pop()!
    backHistory.push({ index, progress })
    closePopups()
    navigateTo(target.index, target.progress)
  }

  function clearForwardHistory() {
    forwardHistory = []
  }

  let highlights = $state<BookHighlight[]>((() => savedHighlights)())

  function chapterHighlights(chapterIndex = index) {
    const chapter = bookInfo.chapterInfo[spine[chapterIndex]]
    return chapter
      ? highlights.filter(
          highlight =>
            highlight.character >= chapter.currentTotal &&
            highlight.character < chapter.currentTotal + chapter.chapterCount
        )
      : []
  }

  function saveHighlights() {
    return invoke('save_highlights', { id, highlights: $state.snapshot(highlights) })
  }

  let selectionMenuOpen = $state(false)
  let selectionTrigger: HTMLDivElement
  let selectionFrame: HTMLIFrameElement | undefined
  let selectionText = $state('')

  function showSelectionMenu(frame: HTMLIFrameElement, x: number, y: number, text: string) {
    selectionFrame = frame
    selectionText = text

    const rect = frame.getBoundingClientRect()

    selectionTrigger?.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: rect.left + x,
        clientY: rect.top + y
      })
    )
  }

  async function copySelection() {
    await navigator.clipboard.writeText(selectionText)
  }

  function highlightSelection(color: string) {
    if (!selectionFrame || selectionFrame !== activeEl()) return

    selectionFrame.contentWindow?.postMessage(
      {
        hoshi: 'create-highlight',
        id: crypto.randomUUID().toUpperCase(),
        color
      },
      '*'
    )
  }

  function removeHighlight(highlight: BookHighlight) {
    highlights = highlights.filter(entry => entry.id !== highlight.id)
    saveHighlights()
    postToFrame({ hoshi: 'remove-highlight', id: highlight.id })
  }

  let pendingSearchHighlight: { character: number; length: number } | null = null

  function jumpToSearchResult(result: BookSearchResult) {
    pendingSearchHighlight = { character: result.character, length: result.length }
    closePopups()
    jumpToCharacter(result.character)
  }

  function jumpToCharacter(characterCount: number) {
    const position = resolveCharacterPosition(characterCount)
    if (!position) return
    recordPosition()
    navigateTo(position.spineIndex, position.progress)
  }

  function jumpToLink(spineIndex: number, fragment: string | null) {
    recordPosition()
    if (spineIndex === index && fragment) {
      stats.flushStats()
      postToFrame({ hoshi: 'fragment', spine: spineIndex, fragment })
      return
    }
    navigateTo(spineIndex, 0, fragment)
  }

  function handleLink(href: string) {
    let url: URL
    try {
      url = new URL(href)
    } catch {
      return
    }
    const base = new URL(schemeUrl('book'))
    if (url.protocol !== base.protocol || url.host !== base.host) return
    const path = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    if (!path.startsWith(`${id}/`)) return
    const target = path.slice(id.length + 1)
    const spineIndex = spine.indexOf(target)
    if (spineIndex < 0) return
    const fragment = url.hash ? decodeURIComponent(url.hash.slice(1)) : null
    closePopups()
    jumpToLink(spineIndex, fragment)
  }

  let jumpToOpen = $state(false)
  let jumpToInput = $state('')
  let jumpToInvalid = $state(false)

  let chapterList = $state<HTMLUListElement>()
  let bookSearch = $state<ReturnType<typeof BookSearch>>()!

  function openReaderPanel(panel: ReaderPanel | null) {
    readerPanel = panel
    closePopups()

    if (!panel) return

    jumpToOpen = false
    jumpToInput = ''
    jumpToInvalid = false
    showBar = true

    if (!leaving) {
      displayRequestedPanel()
    }
  }

  async function displayRequestedPanel() {
    const panel = readerPanel
    displayedPanel = panel

    if (panel === 'Chapters') {
      await scrollToCurrentChapter()
    }

    if (panel === 'Search') {
      await tick()
      if (readerPanel === panel && displayedPanel === panel) {
        bookSearch?.focus()
      }
    }
  }

  function waitForExit(node: HTMLDivElement) {
    if (!leaving || node.dataset.panel !== displayedPanel) return
    let cancelled = false
    const animations = node
      .getAnimations()
      .filter(
        animation =>
          animation instanceof CSSTransition &&
          (animation.transitionProperty === 'opacity' || animation.transitionProperty === 'transform')
      )
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (!cancelled && leaving) {
        displayRequestedPanel()
      }
    })
    return () => {
      cancelled = true
    }
  }

  function toggleReaderPanel(panel: ReaderPanel) {
    openReaderPanel(readerPanel === panel ? null : panel)
  }

  async function scrollToCurrentChapter() {
    await tick()
    if (readerPanel !== 'Chapters') return

    const item = chapterList?.querySelector<HTMLElement>(`[data-chapter="${currentTocIndex}"]`)
    const body = item?.offsetParent

    if (!item || !(body instanceof HTMLElement)) return

    body.scrollTop = item.offsetTop - (body.clientHeight - item.offsetHeight) / 2
  }

  function openGalleryImage(url?: string) {
    galleryImageUrl = url
    closePopups()
    galleryDialogOpen = true
  }

  function confirmJumpTo() {
    if (/^\d+$/.test(jumpToInput.trim())) {
      jumpToCharacter(Number(jumpToInput.trim()))
      jumpToOpen = false
      closePopups()
    } else {
      jumpToInvalid = true
    }
  }

  const bookPercent = $derived(
    bookInfo.characterCount > 0 ? ((currentChar / bookInfo.characterCount) * 100).toFixed(1) : '0.0'
  )

  function chapterChars(item: TocItem): number | null {
    const info = bookInfo.chapterInfo[spine[item.spineIndex]]
    if (!info) return null
    const offset = item.fragment ? (info.fragmentOffsets?.[item.fragment] ?? 0) : 0
    return info.currentTotal + offset
  }

  const currentTocIndex = $derived(toc.findLastIndex(item => (chapterChars(item) ?? Infinity) <= currentChar))

  const pageAdvance = $derived(readerConfig.paragraphMode && sasayakiConfig.sasayakiPageAdvance && !!sasayaki)
  let pendingPagePlayback: boolean | null = null
  let pressDismissed = false

  function postTurn(dir: 'forward' | 'backward') {
    if (loading) return
    if (pageAdvance) sasayaki?.handlePageChanged([], false)
    postToFrame({ hoshi: 'turn', dir })
  }

  let lastWheel = 0

  function onWheelInput(dx: number, dy: number) {
    if (hotkeyConfig.disableReaderWheel) return
    if (continuous) {
      postToFrame({ hoshi: 'wheel', dx, dy })
      return
    }
    const now = performance.now()
    if (now - lastWheel < 50) return
    lastWheel = now
    const forward = dx ? dx > 0 !== vertical : dy > 0
    postTurn(forward ? 'forward' : 'backward')
  }

  function pageDirection(key: string): 'forward' | 'backward' | null {
    if (!key) return null
    const reverse = vertical && hotkeyConfig.reversePageVertical
    if (key === hotkeyConfig.nextPage) return reverse ? 'backward' : 'forward'
    if (key === hotkeyConfig.previousPage) return reverse ? 'forward' : 'backward'
    return null
  }

  const readerShortcutKeys = $derived(
    readerHotkeys
      .filter(
        binding =>
          binding.key === 'toggleTracking' ||
          binding.key === 'exitReader' ||
          (binding.key === 'manualBookmark' && !continuous) ||
          (binding.section === 'Sasayaki' && sasayaki?.hasAudio) ||
          (binding.section === 'Popup' && popups.length > 0)
      )
      .map(binding => hotkeyConfig[binding.key])
      .filter(Boolean)
      .concat('F11')
  )

  const frameHotkeys = $derived(
    [...readerShortcutKeys, hotkeyConfig.previousPage, hotkeyConfig.nextPage].filter(Boolean)
  )

  function onReaderHotkey(key: string, repeat = false) {
    if (galleryDialogOpen || statsDialogOpen || matchDialogOpen || document.querySelector('dialog[open]')) return
    const dir = pageDirection(key)
    if (dir) {
      postTurn(dir)
      return
    }
    if (!readerShortcutKeys.includes(key)) return
    if (key === hotkeyConfig.previousEntry || key === hotkeyConfig.nextEntry) {
      popupViews[popups.length - 1]?.entryAction(key === hotkeyConfig.previousEntry ? 'previous' : 'next')
      return
    }
    if (repeat) return
    if (key === 'F11') toggleFullscreen()
    else if (key === hotkeyConfig.toggleTracking) toggleTracking()
    else if (key === hotkeyConfig.manualBookmark) postToFrame({ hoshi: 'bookmark-mode' })
    else if (key === hotkeyConfig.exitReader) {
      onClose()
    } else if (key === hotkeyConfig.sasayakiPlayback) toggleSasayakiPlayback()
    else if (key === hotkeyConfig.sasayakiPreviousCue) sasayaki?.prevCue()
    else if (key === hotkeyConfig.sasayakiNextCue) sasayaki?.nextCue()
    else if (key === hotkeyConfig.sasayakiRepeatCue) sasayaki?.repeatCue()
    else if (key === hotkeyConfig.mineEntry1) popupViews[popups.length - 1]?.entryAction('mine', 0)
    else if (key === hotkeyConfig.mineEntry2) popupViews[popups.length - 1]?.entryAction('mine', 1)
    else if (key === hotkeyConfig.mineEntry3) popupViews[popups.length - 1]?.entryAction('mine', 2)
    else if (key === hotkeyConfig.playEntryAudio) popupViews[popups.length - 1]?.entryAction('audio')
  }

  function onMessage(e: MessageEvent) {
    if (pagesFrame && e.source === pagesFrame.contentWindow) {
      if (e.data?.hoshi === 'pages' && e.data.run === String(pagesRun)) onSpineMeasured(e.data.starts)
      return
    }
    let sourceKey: number | null = null
    for (const [key, el] of frameEls) {
      if (el.contentWindow === e.source) {
        sourceKey = key
        break
      }
    }
    if (sourceKey === null) return
    const m = e.data
    if (isActivity(m)) markActivity()
    if (m?.hoshi === 'wheel') {
      frameWheelAt.set(sourceKey, performance.now())
      onWheelInput(m.dx, m.dy)
      return
    }
    if (sourceKey !== frames[frames.length - 1]?.key) return
    switch (m?.hoshi) {
      case 'selected':
        pressLookup = openLookup(m.text, m.rect, m.normalizedOffset, m.sentence, m.clozeOffset, m.spine ?? index)
        break
      case 'lookup-miss':
        closePopups()

        if (pressDismissed || m.dismissed) break

        if (m.edge) {
          postTurn((m.edge === 'right') !== (vertical && hotkeyConfig.reversePageVertical) ? 'forward' : 'backward')
        } else if (readerConfig.paragraphMode && readerConfig.clickToAdvance) {
          postTurn('forward')
        } else if (m.blank) {
          showBar = true
        }
        break
      case 'press':
        pressDismissed = popups.length > 0 || readerPanel !== null || showBar
        readerPanel = null
        showBar = false
        pressHeld = true
        pressLookup = null
        closePopups(0, false)
        break
      case 'release':
        releasePress()
        break
      case 'reader-hotkey':
        onReaderHotkey(m.key, m.repeat)
        break
      case 'selection-menu':
        const frame = frameEls.get(sourceKey)
        if (frame) {
          showSelectionMenu(frame, m.x, m.y, m.text)
        }
        break
      case 'highlight-created': {
        const result = m.result
        if (result.id) {
          const existing = highlights.find(highlight => highlight.id === result.id)!
          if (existing.color === m.color) {
            highlights = highlights.filter(highlight => highlight.id !== result.id)
          } else {
            highlights = highlights.map(highlight =>
              highlight.id === result.id ? { ...highlight, color: m.color } : highlight
            )
          }
        } else {
          highlights = [
            ...highlights,
            {
              id: m.id,
              character: bookInfo.chapterInfo[spine[result.spine ?? index]].currentTotal + result.start,
              offset: result.offset,
              text: result.text,
              textFurigana: result.textFurigana,
              color: m.color,
              createdAt: Date.now() / 1000 - 978307200
            }
          ]
        }
        saveHighlights()
        break
      }
      case 'escape':
        handleEscape()
        break
      case 'search':
        openReaderPanel('Search')
        break
      case 'open-image':
        openGalleryImage(m.url)
        break
      case 'link':
        if (typeof m.href === 'string') handleLink(m.href)
        break
      case 'ready': {
        if (spread) postRestyle()
        postToFrame({ hoshi: 'reader-hotkeys', keys: [...frameHotkeys] })
        postToFrame({ hoshi: 'track-mouse', enabled: trackMouse })
        const cues = sasayaki?.hasMatch ? frameCues(sasayaki) : null
        const saved = frameHighlights()
        if (pendingFragment) {
          postToFrame({ hoshi: 'fragment', spine: index, fragment: pendingFragment, cues, highlights: saved })
          pendingFragment = null
        } else {
          postToFrame({ hoshi: 'restore', spine: index, progress, cues, highlights: saved })
        }
        break
      }
      case 'page-cues':
        sasayaki?.handlePageChanged(m.ids, m.play)
        break
      case 'sasayaki-image-result':
        sasayaki?.handleImageResult(m.paused)
        break
      case 'positioned': {
        loading = false
        initialized = true
        applyingBookmark = false
        if (pendingSearchHighlight) {
          const chapter = bookInfo.chapterInfo[spine[index]]
          postToFrame({
            hoshi: 'search-highlight',
            spine: index,
            offset: pendingSearchHighlight.character - chapter.currentTotal,
            length: pendingSearchHighlight.length
          })
          pendingSearchHighlight = null
        }
        sasayaki?.handleRestoreCompleted(index)
        if (pageAdvance) postToFrame({ hoshi: 'page-cues', play: pendingPagePlayback })
        pendingPagePlayback = null
        stats.resetTrackingBaseline()
        const focused = document.activeElement
        if (
          focused instanceof HTMLIFrameElement &&
          focused !== activeEl() &&
          [...frameEls.values()].includes(focused)
        ) {
          activeEl()?.focus()
        }
        break
      }
      case 'page':
        currentPage = m.page
        break
      case 'scroll':
        if (applyingBookmark || bookDeleted) break
        index = m.spine
        progress = m.frac
        clearForwardHistory()
        closePopups()
        break
      case 'progress':
        if (applyingBookmark || bookDeleted) break
        if (continuous) index = m.spine
        progress = m.frac
        saveBookmark()
        if (pageAdvance) postToFrame({ hoshi: 'page-cues', play: m.dir ? m.dir === 'forward' : null })
        if (m.jump) {
          stats.resetTrackingBaseline()
        } else {
          clearForwardHistory()
          stats.flushStats()
          if (
            statsConfig.statisticsAutostartMode !== 'Off' &&
            !completed &&
            !stats.isTracking &&
            !trackingStoppedManually
          ) {
            stats.startTracking()
          }
        }
        break
      case 'boundary':
        clearForwardHistory()
        if (m.dir === 'forward' && spineAfter(index) < spine.length) {
          pendingPagePlayback = true
          progress = 0
          index = spineAfter(index)
          saveBookmark()
          pushFrame()
          stats.flushStats()
        } else if (m.dir === 'backward' && spineBefore(index) >= 0) {
          pendingPagePlayback = false
          progress = 1
          index = spineBefore(index)
          saveBookmark()
          pushFrame()
          stats.flushStats()
        }
        break
    }
  }

  function onWheel(e: WheelEvent) {
    if (galleryDialogOpen || statsDialogOpen) return
    const t = e.target as Node | null
    if (!(t && contentEl?.contains(t))) return
    e.preventDefault()
    onWheelInput(e.deltaX, e.deltaY)
  }

  function handleEscape(): boolean {
    if (galleryDialogOpen) {
      galleryDialogOpen = false
      return true
    }
    if (statsDialogOpen) {
      statsDialogOpen = false
      return true
    }
    if (matchDialogOpen || document.querySelector('dialog[open]')) return false
    if (popups.length) {
      closePopups(popups.length - 1)
      return true
    }
    if (readerPanel) {
      openReaderPanel(null)
      return true
    }
    if (!showBar) showBar = true
    else if (fullscreen) toggleFullscreen()
    else showBar = false
    return true
  }

  function onKey(e: KeyboardEvent) {
    if (selectionMenuOpen) {
      if ((isMac ? e.metaKey : e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        copySelection()
        selectionMenuOpen = false
      }
      return
    }
    if (galleryDialogOpen || statsDialogOpen) return
    if (matchDialogOpen || (e.target instanceof Element && e.target.closest('[role="dialog"]'))) return
    if (
      (isMac ? e.metaKey : e.ctrlKey) &&
      !e.altKey &&
      e.key.toLowerCase() === 'f' &&
      !document.querySelector('dialog[open]')
    ) {
      e.preventDefault()
      openReaderPanel('Search')
      return
    }
    if (e.key === 'Escape') {
      if (handleEscape()) e.preventDefault()
      return
    }
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
    if (!e.defaultPrevented && !e.isComposing && !document.querySelector('dialog[open]')) {
      const key = keyboardHotkey(e, frameHotkeys)
      const control = (e.target as HTMLElement).closest("button, a, [role='button'], summary")
      const page = pageDirection(key) && !(e.target as HTMLElement).closest('[data-panel]')
      if ((page || readerShortcutKeys.includes(key)) && !(control && [' ', 'Enter', 'Tab'].includes(e.key))) {
        e.preventDefault()
        onReaderHotkey(key, e.repeat)
      }
    }
  }

  function settle() {
    frozen = null
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!frozen) resizing = false
      })
    )
  }

  function onResize() {
    const el = activeEl()
    if (!frozen && el) {
      const rect = el.getBoundingClientRect()
      frozen = { w: rect.width, h: rect.height }
    }
    resizing = true
    clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, 150)
  }

  $effect(() => {
    window.addEventListener('message', onMessage)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('wheel', onWheel)
      invoke('set_sideways_wheel', { enable: false })
      const saved = stats.stopTracking()
      clearTimeout(settleTimer)
      clearTimeout(frameCleanupTimer)
      sasayaki?.dispose()
      if (syncConfig.enableSync) void saved.then(() => invoke('gdrive_sync_now'))
      if (fullscreen) getCurrentWindow().setFullscreen(false)
    }
  })

  $effect(() => {
    postToFrame({ hoshi: 'reader-hotkeys', keys: [...frameHotkeys] })
  })

  $effect(() => {
    postToFrame({
      hoshi: 'sasayaki-colors',
      text: sasayakiTextColor,
      background: sasayakiBackgroundColor,
      underline: sasayakiUnderlineColor,
      thickness: sasayakiConfig.sasayakiUnderlineThickness
    })
  })

  $effect(() => {
    postToFrame({ hoshi: 'textcolor', tc: readerText })
  })

  $effect(() => {
    postToFrame({ hoshi: 'text-animation', speed: readerConfig.textAnimation ? readerConfig.textSpeed : 0 })
  })

  $effect(() => {
    postToFrame({ hoshi: 'click-advance', enabled: readerConfig.clickToAdvance })
  })

  function postRestyle() {
    postToFrame({
      hoshi: 'restyle',
      fs: readerConfig.fontSize,
      hp: readerConfig.horizontalPadding,
      vp: readerConfig.verticalPadding,
      mw: readerConfig.maxWidth,
      mh: readerConfig.maxHeight,
      j: readerConfig.justifyText,
      apb: readerConfig.avoidPageBreak,
      adv: readerConfig.layoutAdvanced,
      lh: readerConfig.lineHeight,
      cs: readerConfig.characterSpacing,
      ps: readerConfig.paragraphSpacing,
      ct: readerConfig.paragraphCenterText,
      sp: spread ? spreadGap : 0
    })
  }

  $effect(() => {
    if (!topProgress || !readerConfig.selectedFontFile) return
    const face = new FontFace(
      readerConfig.selectedFont,
      `url("${schemeUrl('book', `__hoshi/Fonts/${encodeURIComponent(readerConfig.selectedFontFile)}`)}")`
    )
    document.fonts.add(face)
    return () => {
      document.fonts.delete(face)
    }
  })

  let lastSpread: boolean | null = null
  $effect(() => {
    const current = spreadMode
    if (lastSpread !== null && current !== lastSpread) postRestyle()
    lastSpread = current
  })

  let importedFonts = $state<FontInfo[]>([])
  invoke<FontInfo[]>('list_fonts').then(fonts => (importedFonts = fonts))
</script>

<WindowsTitlebar bind:fullscreen onTitleClick={() => (showBar = !showBar)} />

<div class="relative h-full w-full select-none">
  <div bind:this={contentEl} class="relative h-full w-full overflow-hidden" style="background-color: {readerBg}">
    <div
      class="absolute inset-0"
      role="presentation"
      onmouseenter={() => (frameHovered = true)}
      onmouseleave={() => (frameHovered = false)}
      bind:clientWidth={frameWidth}
      bind:clientHeight={frameHeight}
    >
      {#key pagesSrc}
        {#if pagesSrc}
          <iframe
            bind:this={pagesFrame}
            src={pagesSrc}
            title=""
            style={frameStyle(spreadInset(pagesSpread))}
            class="pointer-events-none invisible absolute inset-x-0 top-0 border-0"
          ></iframe>
        {/if}
      {/key}
      {#each frames as frame, i (frame.key)}
        <iframe
          use:frameRef={frame.key}
          src={frame.src}
          title=""
          style="{iframeStyle}; background-color: {readerBg}"
          class:opacity-0={i < frames.length - 1 || resizing}
          class:pointer-events-none={i < frames.length - 1 || loading}
          class="absolute inset-x-0 top-0 border-0 transition-opacity duration-200"
        ></iframe>
      {/each}
      {#if loading}
        <div
          class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
          style="background-color: {readerBg}"
        >
          <TypingLoading class="w-8 text-muted-foreground" />
        </div>
      {/if}
    </div>

    {#each popups as popup, i (popup.id)}
      <Popup
        bind:this={popupViews[i]}
        entries={popup.entries}
        styles={popup.styles}
        fonts={importedFonts}
        anki={popupAnki}
        dict={dictConfig}
        scale={readerConfig.popupScale}
        actionBar={readerConfig.popupActionBar}
        scanModifier={hotkeyConfig.scanModifier}
        scanDelay={hotkeyConfig.scanDelay}
        clickLookup={hotkeyConfig.clickLookup}
        readerHotkeys={readerShortcutKeys}
        {onReaderHotkey}
        disableTransparency={readerConfig.popupDisableTransparency}
        hasChild={i < popups.length - 1}
        placement={popup.placement}
        zIndex={30 + i}
        sasayaki={popup.sasayakiCue && sasayaki?.hasAudio
          ? {
              playing: sasayaki.isPlaying || wasPaused,
              onReplay: () => sasayaki.playCue(popup.sasayakiCue!, true),
              onToggle: toggleSasayakiPlayback,
              onResume: () => {
                sasayaki.playCue(popup.sasayakiCue!, false)
                wasPaused = false
                closePopups()
              }
            }
          : null}
        onRedirect={lookup}
        onKanjiRedirect={redirectKanji}
        onSelected={(text, sentence, offset, rect) => popupLookup(i, text, sentence, offset, rect)}
        onPress={() => closePopups(i + 1)}
        onClose={() => closePopups(i)}
        onHover={over => hider.hover(over ? i : -1)}
        onMine={content => mineEntry(content, popup)}
        onDuplicateCheck={checkDuplicates}
        onShowNotes={showNotes}
      />
    {/each}
  </div>

  <div
    class={[
      'reader-toolbar absolute left-4 z-50 flex max-h-[90vh] w-80 flex-col overflow-hidden rounded-xl bg-glass shadow backdrop-blur-md',
      fullscreen ? 'top-4' : 'top-8'
    ]}
    style:height={menuHeight}
    style:--height-duration={jumpHeight ? '0ms' : '500ms'}
    inert={!menuVisible}
  >
    <div class="flex h-11 shrink-0 items-center px-1.5">
      <Button tip="Bookshelf" tipSide="bottom" variant="glass" class="size-8" onclick={onClose}>
        <ChevronLeft class="size-4" />
      </Button>

      <Tooltip tip={title} side="bottom">
        {#snippet trigger({ props })}
          <h3 {...props} class="mx-1.5 min-w-0 flex-1 truncate text-sm font-medium text-foreground select-none">
            {title}
          </h3>
        {/snippet}
      </Tooltip>

      {#each visibleReaderPanels as { value, icon: Icon } (value)}
        <Button
          tip={value}
          tipSide="bottom"
          variant="glass"
          class={['size-8', readerPanel === value && 'bg-muted-foreground-glass']}
          onclick={() => toggleReaderPanel(value)}
        >
          <Icon class="size-4" />
        </Button>
      {/each}
    </div>

    <div class="h-[0.5px] w-full shrink-0 bg-muted-foreground-glass"></div>

    <div class="relative min-h-0 flex-1" {@attach measurePanel}>
      <div
        data-panel="Search"
        inert={displayedPanel !== 'Search' || leaving}
        {@attach waitForExit}
        class={[
          'panel-content absolute inset-0 min-h-0 flex-col overflow-hidden',
          displayedPanel === 'Search' ? 'flex' : 'hidden'
        ]}
      >
        <BookSearch {id} {positionLabel} onJump={jumpToSearchResult} bind:this={bookSearch} />
      </div>

      {#if displayedPanel && displayedPanel !== 'Search'}
        {#key displayedPanel}
          {@const panel = displayedPanel}
          <div
            data-panel={panel}
            inert={leaving}
            {@attach waitForExit}
            style:height={panel === 'Chapters' ? `calc(${panelHeights.Chapters} - 44.5px)` : undefined}
            class={[
              'panel-content absolute inset-x-0 top-0 min-h-0',
              'scroll-fade-b-4 scroll-fade-t-4 scroll-fade-y scrollbar-none overflow-y-auto',
              panel !== 'Chapters' && 'bottom-0'
            ]}
          >
            {#if panel === 'Chapters'}
              <div class="flex flex-col p-2">
                <div class="grid shrink-0 grid-cols-2 gap-2">
                  {#if cover}
                    <img src={schemeUrl('cover', id)} alt="" class="w-38 shrink-0 rounded-lg object-cover" />
                  {:else}
                    <div class="flex h-53 w-38 shrink-0 items-center justify-center rounded-lg border">No Cover</div>
                  {/if}
                  <div class="flex flex-col">
                    <span class="font-medium">{title}</span>

                    <div class="mt-auto flex flex-col gap-2 text-sm">
                      {#if pageProgress}
                        <span class="text-muted-foreground">Pages</span>
                      {/if}

                      <div class="flex items-end">
                        <div class="flex flex-col text-xs">
                          <span>Book</span>
                          <span class="text-muted-foreground">{currentChar} / {bookInfo.characterCount}</span>
                        </div>
                        {#if pageProgress}
                          <span>{pageProgress.page} / {pageProgress.total}</span>
                        {/if}
                        <span class="ml-auto">{bookPercent}%</span>
                      </div>

                      <div class="flex items-end">
                        <div class="flex flex-col text-xs">
                          <span>Chapter</span>
                          <span class="text-muted-foreground">{chapterRange.character} / {chapterRange.total}</span>
                        </div>

                        {#if pageProgress}
                          <span>{pageProgress.chapterPage} / {pageProgress.chapterTotal}</span>
                        {/if}
                        <span class="ml-auto">
                          {(chapterRange.total > 0 ? (chapterRange.character / chapterRange.total) * 100 : 0).toFixed(
                            1
                          )}%
                        </span>
                      </div>

                      <div class="flex items-center">
                        <span class="text-xs">Characters</span>
                        <Button
                          variant="ghost"
                          class="ml-auto size-6"
                          tip="Jump to"
                          onclick={() => (jumpToOpen = !jumpToOpen)}
                        >
                          <ArrowRightToLine class="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
                {#if jumpToOpen}
                  <div class="flex flex-col gap-1 border-b py-2">
                    <div class="mb-1 flex justify-between">
                      <span class="text-sm font-semibold">Jump to</span>
                      <Button
                        variant="ghost"
                        class="px-1 text-sm"
                        onclick={() => {
                          jumpToOpen = false
                          jumpToInput = ''
                          jumpToInvalid = false
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                    <div class="flex gap-1">
                      <input
                        class="h-8 w-full rounded-sm border bg-muted/50 px-2 text-muted-foreground"
                        placeholder="Character count"
                        bind:value={jumpToInput}
                        onkeydown={e => e.key === 'Enter' && confirmJumpTo()}
                      />

                      <Button class="h-8 w-1/6 rounded-sm! px-2" onclick={confirmJumpTo}>Go</Button>
                    </div>
                    {#if jumpToInvalid}
                      <span class="text-xs text-destructive">Please enter a valid character count</span>
                    {/if}
                  </div>
                {/if}
                <ul class="mt-2 flex flex-col gap-0.5" bind:this={chapterList}>
                  {#each toc as item, i (i)}
                    <li data-chapter={i}>
                      <Button
                        variant="glass"
                        class={[
                          'relative h-8 w-full overflow-hidden rounded-lg! px-2 text-left',
                          i === currentTocIndex ? 'bg-muted-foreground-glass' : '',
                          i < currentTocIndex ? 'text-muted-foreground' : ''
                        ]}
                        tip={item.label}
                        onclick={() => {
                          closePopups()
                          recordPosition()
                          navigateTo(item.spineIndex, 0, item.fragment)
                        }}
                      >
                        {#if i === currentTocIndex && chapterRange.total > 0}
                          <span
                            class="absolute inset-y-0 left-0 -z-10 rounded-xl bg-muted"
                            style:width="{(chapterRange.character / chapterRange.total) * 100}%"
                          ></span>
                        {/if}
                        <span class={['min-w-0 flex-1 truncate', item.indentLevel > 0 ? 'text-[12px]' : 'text-sm']}>
                          {item.label}
                        </span>
                        {#if chapterChars(item) !== null}
                          <span class="ml-4 shrink-0 text-xs text-muted-foreground tabular-nums">
                            {positionLabel(chapterChars(item)!, item.spineIndex)}
                          </span>
                        {/if}
                      </Button>
                    </li>
                  {/each}
                </ul>
              </div>
            {:else if panel === 'Appearance'}
              <div class="flex flex-col" data-measure>
                <Appearance
                  compact
                  bind:fonts={importedFonts}
                  onRestyle={postRestyle}
                  onReload={pushFrame}
                  onPopupResize={relayoutPopups}
                />
              </div>
            {:else if panel === 'Highlights'}
              <HighlightList
                {highlights}
                {bookInfo}
                {toc}
                {positionLabel}
                onDelete={removeHighlight}
                onJump={highlight => {
                  closePopups()
                  jumpToCharacter(highlight.character)
                }}
              />
            {:else if panel === 'Sasayaki' && sasayaki}
              <div class="flex flex-col" data-measure>
                <div class="flex gap-2 p-2">
                  {#if sasayaki.cover}
                    <img src={sasayaki.cover} alt="" class="size-28 shrink-0 rounded object-cover" />
                  {/if}
                  <div class="flex w-full flex-col">
                    <div class="flex items-center">
                      {#if sasayaki.playback.audioPath}
                        <span class="truncate text-sm font-medium">
                          {sasayaki.playback.audioPath.split(/[\\/]/).pop()}
                        </span>
                        <Button
                          variant="ghost"
                          class="ml-auto size-6"
                          onclick={() => (showSasayakiSettings = !showSasayakiSettings)}
                        >
                          <Bolt class="size-4" />
                        </Button>
                      {:else}
                        <Button variant="ghost" class="h-8 w-1/2 px-2" onclick={loadSasayakiAudio}>
                          <Upload class="mr-1 size-4.5" />
                          Load Audio
                        </Button>
                        <Button variant="ghost" class="h-8 w-1/2 px-2" onclick={() => (matchDialogOpen = true)}>
                          <Captions class="mr-1 size-4.5" />
                          Match
                        </Button>
                      {/if}
                    </div>
                    {#if sasayaki.hasAudio}
                      <div
                        class={[
                          'mt-4 flex items-center justify-center gap-3 text-muted-foreground',
                          vertical ? '-scale-x-100' : ''
                        ]}
                      >
                        <div class="flex w-full items-center justify-between">
                          <div>
                            <Button variant="ghost" class="size-6 rounded-full" onclick={() => sasayaki.skip(false)}>
                              <RotateCcw class="size-4" />
                            </Button>
                            <Button variant="ghost" class="size-6 rounded-full" onclick={() => sasayaki.prevCue()}>
                              <Rewind class="size-4" />
                            </Button>
                          </div>
                          <Button
                            class={[
                              'size-8 rounded-full bg-muted-foreground-glass! text-muted-foreground!',
                              vertical ? '-scale-x-100' : ''
                            ]}
                            onclick={() => sasayaki.togglePlayback()}
                          >
                            {#if sasayaki.isPlaying}
                              <Pause class="size-4" fill="currentColor" />
                            {:else}
                              <Play class="size-4" fill="currentColor" />
                            {/if}
                          </Button>
                          <div>
                            <Button variant="ghost" class="size-6 rounded-full" onclick={() => sasayaki.nextCue()}>
                              <FastForward class="size-4" />
                            </Button>
                            <Button variant="ghost" class="size-6 rounded-full" onclick={() => sasayaki.skip(true)}>
                              <RotateCw class="size-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                      <div class="flex flex-col">
                        <Slider
                          label="Playback position"
                          class="pt-2"
                          size="sm"
                          min={0}
                          max={sasayaki.duration}
                          step={0.1}
                          value={sasayaki.currentTime}
                          bind:preview={playbackPreview}
                          disabled={!sasayaki.duration}
                          onValueCommit={value => sasayaki?.scrub(value)}
                        />

                        <div class="flex justify-between text-xs text-muted-foreground tabular-nums">
                          <span>{formatTime(playbackPreview ?? sasayaki.currentTime)}</span>
                          <span>
                            −{formatTime(Math.max(sasayaki.duration - (playbackPreview ?? sasayaki.currentTime), 0))}
                          </span>
                        </div>
                      </div>
                    {/if}
                  </div>
                </div>

                {#if sasayaki.errorMessage}
                  <span class="text-error text-sm select-text">{sasayaki.errorMessage}</span>
                {/if}

                <Collapsible.Root open={showSasayakiSettings}>
                  <Collapsible.Content
                    class="grid grid-rows-[1fr] overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down motion-reduce:animate-none"
                  >
                    <div class="min-h-0 overflow-hidden">
                      <SasayakiSettings compact>
                        <SliderInput
                          label="Delay"
                          value={sasayaki.delay}
                          min={-4}
                          max={4}
                          step={0.05}
                          formatValue={value => `${value >= 0 ? '+' : ''}${value.toFixed(2)}s`}
                          onValueChange={value => sasayaki.setDelay(value)}
                        />
                        <SliderInput
                          label="Speed"
                          value={sasayaki.rate}
                          min={0.5}
                          max={3}
                          step={0.05}
                          formatValue={value => `${value.toFixed(2)}x`}
                          onValueChange={value => sasayaki.setRate(value)}
                        />
                        <SliderInput
                          label="Volume"
                          value={sasayaki.volume}
                          min={0}
                          max={1}
                          step={0.05}
                          formatValue={value => `${Math.round(value * 100)}%`}
                          onValueChange={value => sasayaki.setVolume(value)}
                        />
                      </SasayakiSettings>

                      <div class="flex gap-1 border-t border-muted-foreground-glass p-2">
                        <Button variant="ghost" class="h-8 w-1/2 px-2" onclick={loadSasayakiAudio}>
                          <Upload class="mr-1 size-4.5" />
                          Load Audio
                        </Button>

                        <Button variant="ghost" class="h-8 w-1/2 px-2" onclick={() => (matchDialogOpen = true)}>
                          <Captions class="mr-1 size-4.5" />
                          Match
                        </Button>
                      </div>
                    </div>
                  </Collapsible.Content>
                </Collapsible.Root>
              </div>
            {/if}
          </div>
        {/key}
      {/if}
    </div>
  </div>

  <div
    class={[
      'reader-toolbar absolute right-4 z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-xl bg-glass shadow backdrop-blur-md',
      fullscreen ? 'top-4' : 'top-8'
    ]}
    inert={!menuVisible}
  >
    <div class="flex h-11 shrink-0 items-center px-1.5">
      {#if backTarget !== null}
        <Button
          tip={`Back to ${backTarget}`}
          tipSide="bottom"
          variant="glass"
          class="size-8"
          onclick={navigateBackwards}
        >
          <Undo2 class="size-4" />
        </Button>
      {/if}

      {#if forwardTarget !== null}
        <Button
          tip={`Forward to ${forwardTarget}`}
          tipSide="bottom"
          variant="glass"
          class="size-8"
          onclick={navigateForwards}
        >
          <Redo2 class="size-4" />
        </Button>
      {/if}

      <Button tip="Gallery" tipSide="bottom" variant="glass" class="size-8" onclick={() => openGalleryImage()}>
        <Images class="size-4" />
      </Button>

      <Button tip="Statistics" tipSide="bottom" variant="glass" class="size-8" onclick={() => (statsDialogOpen = true)}>
        <ChartLine class="size-4" />
      </Button>

      <Button
        tip={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        tipSide="bottom"
        variant="glass"
        class="size-8"
        onclick={toggleFullscreen}
      >
        {#if fullscreen}
          <Minimize class="size-4" />
        {:else}
          <Maximize class="size-4" />
        {/if}
      </Button>
    </div>
  </div>

  {#if spreadCorners}
    {@const size = Math.max(11, Math.round(readerConfig.fontSize * 0.6))}
    <div
      class={[
        'pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center bg-transparent py-2 text-muted-foreground tabular-nums transition-opacity duration-20',
        resizing && 'opacity-0'
      ]}
      style:font-size={`${size}px`}
      style:font-family={`"${readerConfig.selectedFont}", "Hiragino Mincho ProN", "Yu Mincho", serif`}
      style:color={readerInfo || undefined}
    >
      {#if spreadCorners.left}
        <span class="shrink-0">{spreadCorners.left}</span>
      {/if}

      {#if spreadCorners.title}
        <span class="mx-2 truncate text-center">{spreadCorners.title}</span>
      {/if}

      {#if spreadCorners.right}
        <span class="shrink-0">{spreadCorners.right}</span>
      {/if}
    </div>
  {/if}

  {#if readerConfig.showStatisticsToggle || statsString || progressText}
    <div
      class="pointer-events-none fixed inset-x-0 bottom-0 z-20
      flex items-center justify-between gap-3 px-2 py-1
      text-xs text-muted-foreground tabular-nums select-none"
      style:color={readerInfo || undefined}
    >
      <div class="flex shrink-0 items-center gap-1">
        {#if readerConfig.showStatisticsToggle}
          <Button variant="glass" class="pointer-events-auto size-6 text-muted-foreground" onclick={toggleTracking}>
            {#if stats.isTracking}
              <Timer class="size-4" />
            {:else}
              <TimerOff class="size-4" />
            {/if}
          </Button>
        {/if}

        {#if statsString}
          <span class="text-muted-foreground">{statsString}</span>
        {/if}
      </div>

      {#if progressText}
        <span class="min-w-0 text-right text-muted-foreground">
          {progressText}
        </span>
      {/if}
    </div>
  {/if}

  {#if transportVisible && sasayaki}
    <div
      class="reader-toolbar bottom-toolbar fixed inset-x-4 bottom-4 z-40 rounded-xl bg-glass p-2 shadow backdrop-blur-md"
      inert={!menuVisible}
    >
      <div class="flex items-center">
        <Button class="mr-1 size-8 shrink-0 text-muted-foreground" variant="glass" onclick={() => sasayaki.prevCue()}>
          <ChevronLeft class="size-4 stroke-[2.5]" />
        </Button>
        <span class="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatTime(playbackPreview ?? sasayaki.currentTime)}
        </span>
        <Slider
          class="mx-4"
          label="Playback position"
          min={0}
          max={sasayaki.duration}
          step={0.1}
          value={sasayaki.currentTime}
          bind:preview={playbackPreview}
          disabled={!sasayaki.duration}
          onValueCommit={value => sasayaki.scrub(value)}
        />

        <span class="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatTime(sasayaki.duration)}
        </span>
        <Button class="ml-1 size-8 shrink-0 text-muted-foreground" variant="glass" onclick={() => sasayaki.nextCue()}>
          <ChevronRight class="size-4 stroke-[2.5]" />
        </Button>
      </div>
      <div class="mt-px flex">
        <Button
          tip={sasayaki.isPlaying ? 'Pause' : 'Play'}
          variant="ghost"
          class="size-8 hover:text-muted-foreground"
          onclick={() => sasayaki.togglePlayback()}
        >
          {#if sasayaki.isPlaying}
            <Pause class="size-4" fill="currentColor" />
          {:else}
            <Play class="size-4" fill="currentColor" />
          {/if}
        </Button>

        <div class="ml-auto flex gap-px">
          <Popover bind:open={rateOpen}>
            {#snippet trigger({ props })}
              <Button {...props} tip="Playback Speed" variant="ghost" class="px-2 font-mono text-sm">
                {sasayaki.rate.toFixed(2)}x
              </Button>
            {/snippet}
            <div>
              <Slider
                label="Playback speed"
                size="sm"
                min={0.5}
                max={3}
                step={0.05}
                value={sasayaki.rate}
                onValueChange={value => sasayaki.setRate(value)}
              />
              <div class="flex justify-between">
                {#each speedPresets.toReversed() as rate (rate)}
                  <Button
                    variant="ghost"
                    class={['h-7 px-2 font-mono text-xs', sasayaki.rate === rate && 'bg-muted text-foreground']}
                    onclick={() => sasayaki.setRate(rate)}
                  >
                    {rate}x
                  </Button>
                {/each}
              </div>
            </div>
          </Popover>

          <Popover bind:open={volumeOpen}>
            {#snippet trigger({ props })}
              <Button {...props} tip="Volume" variant="ghost" class="size-8 shrink-0">
                {#if sasayaki.volume === 0}
                  <VolumeX class="size-4" />
                {:else if sasayaki.volume < 0.5}
                  <Volume1 class="size-4" />
                {:else}
                  <Volume2 class="size-4" />
                {/if}
              </Button>
            {/snippet}
            <div class="flex h-50 w-9 flex-col items-center gap-2 py-1">
              <span class="shrink-0 text-xs tabular-nums">
                {Math.round(sasayaki.volume * 100)}%
              </span>

              <div class="min-h-0 flex-1">
                <Slider
                  label="Volume"
                  size="sm"
                  orientation="vertical"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sasayaki.volume}
                  onValueChange={value => sasayaki.setVolume(value)}
                />
              </div>

              <Button variant="ghost" class="size-7 shrink-0" onclick={() => sasayaki.toggleMute()}>
                {#if sasayaki.volume === 0}
                  <VolumeX class="size-4" />
                {:else}
                  <Volume2 class="size-4" />
                {/if}
              </Button>
            </div>
          </Popover>
        </div>
      </div>
    </div>
  {/if}

  {#if selectionMenuOpen}
    <div class="fixed inset-0 z-59" aria-hidden="true"></div>
  {/if}

  <ContextMenu
    bind:open={selectionMenuOpen}
    class="z-60 w-44"
    contentProps={{
      collisionPadding: 8
    }}
  >
    {#snippet trigger({ props })}
      <div {...props} bind:this={selectionTrigger} hidden></div>
    {/snippet}

    <ContextMenuItem onSelect={copySelection}>
      <Copy class="mr-2 size-4" />
      Copy
      <span class="ml-auto text-xs text-muted-foreground">
        {isMac ? '⌘C' : 'Ctrl+C'}
      </span>
    </ContextMenuItem>

    <ContextMenuSub class="z-61 w-36">
      {#snippet trigger({ props })}
        <Button {...props} variant="glass" class="h-7 w-full justify-start px-2 text-sm">
          <Highlighter class="mr-2 size-4" />
          Highlight
          <ChevronRight class="ml-auto size-4" />
        </Button>
      {/snippet}

      {#each Object.entries(highlightColors) as [color, rgb] (color)}
        <ContextMenuItem onSelect={() => highlightSelection(color)}>
          <span class="mr-2 size-3 rounded-full" style:background-color={`rgb(${rgb.join(',')})`}></span>

          {color.charAt(0).toUpperCase() + color.slice(1)}
        </ContextMenuItem>
      {/each}
    </ContextMenuSub>
  </ContextMenu>

  <MatchDialog bind:open={matchDialogOpen} {id} {onMatched} />
  <GalleryDialog bind:open={galleryDialogOpen} {id} images={bookInfo.images ?? []} imageUrl={galleryImageUrl} />
  <StatsDialog
    bind:open={statsDialogOpen}
    {stats}
    {timeToFinishChapter}
    {timeToFinishBook}
    onToggleTracking={toggleTracking}
  />
</div>

<style>
  .reader-toolbar {
    opacity: 1;
    transform: translateY(0);

    transition:
      transform 450ms cubic-bezier(0.34, 1.55, 0.65, 1),
      opacity 150ms linear,
      height var(--height-duration, 500ms) cubic-bezier(0.2, 0.8, 0.4, 1.08);
  }

  .reader-toolbar[inert] {
    opacity: 0;
    transform: translateY(var(--toolbar-y, -30px));
  }

  .bottom-toolbar {
    --toolbar-y: 30px;
  }

  @starting-style {
    .bottom-toolbar {
      opacity: 0;
      transform: translateY(30px);
    }
  }

  .panel-content {
    opacity: 1;
    transform: scale(1);

    transition:
      opacity 350ms cubic-bezier(0.34, 1.55, 0.65, 1) 150ms,
      transform 350ms cubic-bezier(0.34, 1.55, 0.65, 1) 150ms;
  }

  @starting-style {
    .panel-content {
      opacity: 0;
      transform: scale(0.97);
    }
  }

  .panel-content[inert] {
    opacity: 0;
    transform: scale(0.97);

    transition:
      opacity 150ms ease-in,
      transform 150ms ease-in;
  }

  @media (prefers-reduced-motion: reduce) {
    .panel-content,
    .panel-content[inert] {
      transition: none;
    }
  }
</style>
