<script lang="ts">
  import { CloudDownload, CloudUpload } from '@lucide/svelte'
  import { invoke } from '@tauri-apps/api/core'
  import { listen } from '@tauri-apps/api/event'
  import { ask } from '@tauri-apps/plugin-dialog'
  import { attachPrompt } from './syncConfig.svelte'
  import type { GoogleDriveSyncStatus } from './types'
  import { globalDialog } from './globalDialog.svelte'

  import Dialog from './components/Dialog.svelte'
  import Button from './components/Button.svelte'
  import ArcLoading from './components/ArcLoading.svelte'

  let pending = $state(false)
  let attaching = $state(false)
  let error = $state('')

  function update(status: GoogleDriveSyncStatus) {
    if (status.attachPending && !pending) attachPrompt.dismissed = false
    pending = status.attachPending
  }

  $effect(() => {
    invoke<GoogleDriveSyncStatus>('gdrive_sync_state').then(update)
    const unlisten = listen<GoogleDriveSyncStatus>('sync://status', ({ payload }) => update(payload))
    return () => {
      unlisten.then(fn => fn())
    }
  })

  const isOpen = globalDialog(() => attaching || (pending && !attachPrompt.dismissed))

  function setOpen(next: boolean) {
    if (!next && !attaching) attachPrompt.dismissed = true
  }

  async function attach(choice: 'merge' | 'device' | 'cloud') {
    if (choice === 'device') {
      const confirmed = await ask(
        'This will permanently delete the library on Google Drive and replace it with the library from this device. Anything not on this device will be lost.',
        { title: 'Upload to Google Drive?', kind: 'warning', okLabel: 'Replace', cancelLabel: 'Cancel' }
      )
      if (!confirmed) return
    } else if (choice === 'cloud') {
      const confirmed = await ask(
        'This will permanently delete the library on this device and replace it with the library from Google Drive. Anything not on Google Drive will be lost.',
        { title: 'Download from Google Drive?', kind: 'warning', okLabel: 'Replace', cancelLabel: 'Cancel' }
      )
      if (!confirmed) return
    }
    attaching = true
    error = ''
    try {
      await invoke('gdrive_attach', { choice })
      attachPrompt.dismissed = true
    } catch (e) {
      error = String(e)
    } finally {
      attaching = false
    }
  }
</script>

<Dialog
  bind:open={isOpen, setOpen}
  class="flex max-h-[85dvh] max-w-sm flex-col gap-3 p-4 sm:max-w-sm!"
  showCloseButton={false}
  closeOnOutside={false}
  escapeKeydownBehavior={attaching ? 'ignore' : 'close'}
>
  {#snippet title({ props })}
    <h3 {...props} class="text-center text-base font-semibold">Merge Libraries?</h3>
  {/snippet}
  <div class="min-h-0 overflow-y-auto text-sm text-muted-foreground">
    <p>Google Drive already has a library. Merging combines changes from both libraries.</p>
    {#if error}
      <p role="alert" class="mt-2 wrap-anywhere whitespace-pre-line text-destructive select-text">{error}</p>
    {/if}
  </div>
  <div class="flex flex-col gap-2">
    {#if attaching}
      <div role="status" class="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <ArcLoading class="size-3.5" /> Syncing…
      </div>
    {/if}
    <Button class="h-8" disabled={attaching} onclick={() => attach('merge')}>Merge</Button>
    <div class="grid grid-cols-2 gap-2">
      <Button
        variant="outline"
        class="h-8 gap-1.5"
        aria-label="Download from Google Drive"
        disabled={attaching}
        onclick={() => attach('cloud')}
      >
        <CloudDownload class="size-4" aria-hidden="true" />
        Download
      </Button>
      <Button
        variant="outline"
        class="h-8 gap-1.5"
        aria-label="Upload to Google Drive"
        disabled={attaching}
        onclick={() => attach('device')}
      >
        <CloudUpload class="size-4" aria-hidden="true" />
        Upload
      </Button>
    </div>
    <Button variant="outline" class="h-8" disabled={attaching} onclick={() => setOpen(false)}>Cancel</Button>
  </div>
</Dialog>
