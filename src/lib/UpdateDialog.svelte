<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { globalDialog } from './globalDialog.svelte'

  import Dialog from './components/Dialog.svelte'
  import Button from './components/Button.svelte'
  import Progress from './components/Progress.svelte'
  import ArcLoading from './components/ArcLoading.svelte'

  let availableUpdate = $state(false)
  const isOpen = globalDialog(() => availableUpdate)
  let version = $state('')
  let installing = $state(false)
  let progress = $state<{ downloaded: number; total: number | null } | null>(null)
  let error = $state('')

  const downloaded = $derived(progress !== null && progress.total !== null && progress.downloaded >= progress.total)

  let lastCheck = 0

  function check() {
    if (availableUpdate || Date.now() - lastCheck < 24 * 60 * 60 * 1000) return
    lastCheck = Date.now()
    invoke<string | null>('check_update')
      .then(available => {
        if (!available) return
        version = available
        error = ''
        availableUpdate = true
      })
      .catch(() => {})
  }

  check()

  $effect(() => {
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) check()
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  $effect(() => {
    const unlisten = listen<{ downloaded: number; total: number | null }>('update://progress', ({ payload }) => {
      progress = payload
    })
    return () => {
      unlisten.then(fn => fn())
    }
  })

  function megabytes(bytes: number) {
    return (bytes / 1024 / 1024).toFixed(1)
  }

  async function install() {
    installing = true
    progress = null
    error = ''
    try {
      await invoke('install_update')
    } catch (e) {
      error = String(e)
      installing = false
    }
  }
</script>

<Dialog
  bind:open={isOpen, next => (availableUpdate = next)}
  class="flex max-h-[85dvh] max-w-sm flex-col gap-3 p-4 sm:max-w-sm!"
  showCloseButton={false}
  closeOnOutside={false}
  escapeKeydownBehavior={installing ? 'ignore' : 'close'}
>
  {#snippet title({ props })}
    <h3 {...props} class="text-center text-base font-semibold">Update Available</h3>
  {/snippet}
  <div class="min-h-0 overflow-y-auto">
    <p class="text-center text-sm text-muted-foreground">Hoshi Reader {version} is available.</p>
    {#if installing}
      <div class="mt-4 flex flex-col gap-2">
        {#if progress?.total}
          <Progress
            aria-label="Download progress"
            value={Math.min(100, (progress.downloaded / progress.total) * 100)}
          />
        {/if}
        <div role="status" class="flex items-center justify-center gap-2 text-xs text-muted-foreground tabular-nums">
          {#if downloaded}
            <ArcLoading class="size-3.5" /> Installing…
          {:else if progress?.total}
            Downloading… {megabytes(progress.downloaded)} / {megabytes(progress.total)} MB
          {:else}
            <ArcLoading class="size-3.5" /> Downloading…
          {/if}
        </div>
      </div>
    {/if}
    {#if error}
      <p role="alert" class="mt-3 text-sm wrap-anywhere whitespace-pre-line text-destructive select-text">{error}</p>
    {/if}
  </div>
  <div class="mt-1 flex gap-2">
    <Button variant="outline" class="h-8 flex-1" disabled={installing} onclick={() => (availableUpdate = false)}>
      Later
    </Button>
    <Button class="h-8 flex-1" disabled={installing} onclick={install}>Install &amp; Restart</Button>
  </div>
</Dialog>
