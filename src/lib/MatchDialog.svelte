<script lang="ts">
  import { Channel, invoke } from '@tauri-apps/api/core'
  import { open as openFile } from '@tauri-apps/plugin-dialog'
  import { isWindows } from './platform'
  import { sasayakiConfig, saveSasayakiConfig } from './sasayakiConfig.svelte'
  import type { BookInfo, SasayakiMatchData, SasayakiPlayback } from './types'

  import { untrack } from 'svelte'
  import { Captions, FileAudio, FolderOpen, LoaderCircle, Pause, Trash2 } from '@lucide/svelte'
  import Dialog from './components/Dialog.svelte'
  import AlertDialog from './components/AlertDialog.svelte'
  import Button from './components/Button.svelte'
  import ToggleInput from './components/ToggleInput.svelte'

  type Progress =
    | { state: 'downloading'; fraction: number }
    | { state: 'transcribing'; through: number; duration: number; remaining: number | null }
    | { state: 'rechecking'; done: number; total: number; remaining: number | null }
    | { state: 'aligning' }
  type Transcript = { through: number; duration: number }

  let {
    open = $bindable(false),
    id,
    onMatched
  }: {
    open?: boolean
    id: string
    onMatched: () => void
  } = $props()

  let loading = $state(false)
  let clearTranscriptOpen = $state(false)
  let transcriberStatus = $state('')
  let useAudio = $state(false)
  let subtitleFile = $state<string | null>(null)
  let audioFile = $state<string | null>(null)
  let isMatching = $state(false)
  let progress = $state<Progress | null>(null)
  let characterCount = $state(0)
  let matchData = $state<SasayakiMatchData | null>(null)
  let transcript = $state<Transcript | null>(null)
  let matchError = $state('')

  const canTranscribe = $derived(transcriberStatus === 'available')
  const file = $derived(useAudio ? audioFile : subtitleFile)
  const resumable = $derived(
    useAudio &&
      transcript !== null &&
      transcript.through > 0 &&
      !(transcript.duration > 0 && transcript.through + 1.5 >= transcript.duration)
  )

  $effect(() => {
    if (!open) return
    const bookId = id
    const controller = new AbortController()
    untrack(() => initialize(bookId, controller.signal))
    return () => {
      controller.abort()
      pause()
    }
  })

  async function initialize(bookId: string, signal: AbortSignal) {
    loading = true
    if (!isMatching) {
      useAudio = false
      subtitleFile = null
      matchError = ''
    }
    try {
      const status = await invoke<string>('sasayaki_transcriber_status')
      if (signal.aborted) return
      transcriberStatus = status
      if (canTranscribe) {
        const playback = await invoke<SasayakiPlayback | null>('sasayaki_load_playback', { id: bookId })
        if (signal.aborted) return
        audioFile = playback?.audioPath ?? null
      }
      await reload(bookId, signal)
    } catch (error) {
      if (!signal.aborted) matchError = String(error)
    } finally {
      if (!signal.aborted) loading = false
    }
  }

  async function reload(bookId: string, signal?: AbortSignal) {
    const [data, savedTranscript, info] = await Promise.all([
      invoke<SasayakiMatchData | null>('sasayaki_load_match', { id: bookId }),
      canTranscribe ? invoke<Transcript | null>('sasayaki_load_transcript', { id: bookId }) : null,
      invoke<BookInfo>('load_book_info', { id: bookId })
    ])
    if (signal?.aborted || bookId !== id) return
    matchData = data
    transcript = savedTranscript
    characterCount = info.characterCount
  }

  async function pickFile() {
    const extensions = useAudio ? ['mp3', 'm4b', 'm4a', 'mp4'] : ['srt', 'txt']
    const result = await openFile({ filters: [{ name: useAudio ? 'Audio' : 'Subtitles', extensions }] })
    if (!result) return
    if (useAudio) audioFile = result
    else subtitleFile = result
  }

  async function start() {
    const bookId = id
    isMatching = true
    matchError = ''
    const onProgress = new Channel<Progress>(message => (progress = message))
    try {
      if (useAudio)
        await invoke('sasayaki_transcribe', {
          id: bookId,
          path: file,
          performance: sasayakiConfig.sasayakiTranscriptionPerformance,
          onProgress
        })
      else await invoke('sasayaki_match', { id: bookId, path: file })
      onMatched()
    } catch (e) {
      matchError = String(e)
    } finally {
      isMatching = false
      progress = null
    }
    await reload(bookId)
  }

  function pause() {
    if (isMatching && useAudio) invoke('sasayaki_pause_transcription')
  }

  async function clearTranscript() {
    clearTranscriptOpen = false
    try {
      await invoke('sasayaki_clear_transcript', { id })
      transcript = null
      matchError = ''
    } catch (error) {
      matchError = String(error)
    }
  }

  function progressLabel(progress: Progress | null): string {
    switch (progress?.state) {
      case 'downloading':
        return `Downloading model… ${Math.floor(progress.fraction * 100)}%`
      case 'transcribing':
        return `Transcribing ${timeString(progress.through)} / ${timeString(progress.duration)}`
      case 'rechecking':
        return `Rechecking gaps ${progress.done} / ${progress.total}`
      case 'aligning':
        return 'Aligning…'
      default:
        return 'Matching…'
    }
  }

  function timeString(seconds: number): string {
    const total = Math.round(seconds)
    const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
    return `${Math.floor(total / 3600)}:${minutes}:${String(total % 60).padStart(2, '0')}`
  }

  function coverage(data: SasayakiMatchData): string {
    const matched = data.matches.reduce((sum, match) => sum + match.length, 0)
    return `${matched}/${characterCount} (${((matched / characterCount) * 100).toFixed(1)}%)`
  }

  function fileName(path: string): string {
    return path.split(/[\\/]/).pop() ?? path
  }
</script>

<Dialog bind:open class="flex max-h-[calc(100dvh-2rem)] max-w-100 flex-col p-4 sm:max-w-100!" showCloseButton={false}>
  {#snippet title({ ...props })}
    <span class="mb-3 block text-center text-base font-medium" {...props}>Match</span>
  {/snippet}

  <div class="-mx-1 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-1 [&>*]:shrink-0">
    {#if loading}
      <div role="status" class="flex items-center justify-center gap-2 py-4 text-muted-foreground">
        <LoaderCircle class="size-4 animate-spin" /> Loading…
      </div>
    {:else}
      <ToggleInput
        aria-label="Match source"
        sliderColor="primary"
        equalWidth
        options={[
          { label: 'Subtitles', value: 'subtitles' },
          { label: 'Transcription', value: 'audio', disabled: !canTranscribe }
        ]}
        value={useAudio ? 'audio' : 'subtitles'}
        disabled={isMatching}
        onValueChange={value => (useAudio = value === 'audio')}
      />

      {#if transcriberStatus === 'unsupportedCpu'}
        <p class="text-xs text-muted-foreground">Transcription requires a CPU with AVX2 and FMA.</p>
      {/if}

      {#if isWindows && useAudio}
        <div class="flex flex-wrap items-center justify-between gap-1">
          <span class="text-muted-foreground">Performance</span>
          <ToggleInput
            sliderColor="primary"
            aria-label="Performance"
            class="w-auto!"
            options={['Low', 'Balanced', 'Maximum'].map((label, index) => ({ label, value: String(index) }))}
            value={String(sasayakiConfig.sasayakiTranscriptionPerformance)}
            disabled={isMatching}
            onValueChange={value => {
              sasayakiConfig.sasayakiTranscriptionPerformance = Number(value)
              saveSasayakiConfig()
            }}
          />
        </div>
      {/if}

      <Button
        variant="outline"
        class="min-h-12 w-full gap-3 px-3 py-2 text-left"
        onclick={pickFile}
        disabled={isMatching}
        title={file ?? undefined}
      >
        {#if useAudio}
          <FileAudio class="size-5 shrink-0 text-muted-foreground" />
        {:else}
          <Captions class="size-5 shrink-0 text-muted-foreground" />
        {/if}
        <span class="min-w-0 flex-1">
          <span class="block truncate">{file ? fileName(file) : useAudio ? 'Choose audio' : 'Choose subtitles'}</span>
          {#if !file}
            <span class="block text-xs text-muted-foreground">{useAudio ? 'MP3, M4B, M4A, MP4' : 'SRT, TXT'}</span>
          {/if}
        </span>
        <FolderOpen class="size-4 shrink-0 text-muted-foreground" />
      </Button>

      {#if isMatching}
        <div role="status" class="flex items-center gap-2 tabular-nums">
          <LoaderCircle class="size-4 shrink-0 animate-spin" />
          <div>
            {progressLabel(progress)}
            {#if (progress?.state === 'transcribing' || progress?.state === 'rechecking') && progress.remaining !== null}
              <p class="text-xs text-muted-foreground">
                {progress.remaining < 60
                  ? 'less than 1 min left'
                  : `about ${Math.ceil(progress.remaining / 60)} min left`}
              </p>
            {/if}
          </div>
        </div>
      {/if}

      {#if (matchData && characterCount > 0) || transcript}
        <div class="flex flex-col gap-1 border-t pt-2 tabular-nums">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs text-muted-foreground">Current Match</span>
            {#if transcript}
              <Button
                variant="ghost"
                class="h-7 gap-1 px-2 text-xs hover:text-destructive!"
                onclick={() => (clearTranscriptOpen = true)}
                disabled={isMatching}
              >
                <Trash2 class="size-3.5" /> Clear Transcription
              </Button>
            {/if}
          </div>
          {#if matchData && characterCount > 0}
            <div class="flex flex-wrap justify-between gap-x-2">
              <span>Coverage</span>
              <span class="font-medium">{coverage(matchData)}</span>
            </div>
          {/if}
          {#if transcript && transcript.duration > 0}
            <div class="flex flex-wrap justify-between gap-x-2">
              <span>Transcribed</span>
              <span class="font-medium">{timeString(transcript.through)} / {timeString(transcript.duration)}</span>
            </div>
          {/if}
        </div>
      {/if}
    {/if}

    {#if matchError}
      <p role="alert" class="wrap-anywhere text-destructive select-text">{matchError}</p>
    {/if}
  </div>

  <div class="mt-3 flex shrink-0 gap-2">
    <Button variant="outline" class="h-8 flex-1" onclick={() => (open = false)}>Done</Button>
    {#if isMatching && useAudio}
      <Button class="h-8 flex-1 gap-1" onclick={pause}><Pause class="size-4" /> Pause</Button>
    {:else}
      <Button class="h-8 flex-1" onclick={start} disabled={loading || isMatching || !file}>
        {resumable ? 'Resume' : 'Match'}
      </Button>
    {/if}
  </div>

  <AlertDialog
    bind:open={clearTranscriptOpen}
    title="Clear Transcription?"
    description="This will clear the transcription data and keep the current match."
    confirmLabel="Clear"
    onConfirm={clearTranscript}
  />
</Dialog>
